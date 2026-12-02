"""Author the playable frog at game scale. Run in Blender 5 with --background --python."""

import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public/game"
TAU = math.tau
SIDES = [("L", 1), ("R", -1)]
COLORS = {
    "Spearmint": "9FF0C1",
    "Buttercream": "FFF0CF",
    "Watercress": "66B99B",
    "Rose": "F39D9E",
    "Toe pads": "F6B3AB",
    "Ink": "533746",
    "Chocolate": "382635",
    "Amber": "E5AF72",
    "Milk": "FFF9E8",
    "Persimmon": "DF797E",
    "Lilypad": "648E77",
    "Leaf edge": "A5CE94",
    "Pollen": "E5AF52",
    "Chestnut": "754C39",
    "Warm iris": "98603C",
    "Denim": "586E78",
    "Denim hem": "85969A",
    "Oat linen": "F5DEB3",
    "Saddle": "A77149",
    "Maple": "CB9665",
    "Sprout": "96BA75",
}
MATERIALS = {}
BONES = {}
PARTS = {}
POINTS = {}


def srgb(c):
    return c / 12.92 if c < 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def surface(name, verts, faces, color, weights, part="Frog"):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(MATERIALS[color])
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    PARTS.setdefault(part, []).append(obj)
    if part == "Wear_kerchief":
        weights = []
        for _, y, _ in verts:
            throat = max(0, min(1, (-y - 0.10) / 0.29))
            weights.append({"Body": 1 - throat, "Throat": throat})
    groups = {}
    for i, co in enumerate(verts):
        influence = {weights: 1} if isinstance(weights, str) else weights[i]
        for bone, weight in influence.items():
            if weight <= 0:
                continue
            if bone not in groups:
                groups[bone] = obj.vertex_groups.new(name=bone)
            groups[bone].add([i], weight, "REPLACE")
        dominant = max(influence, key=influence.get)
        POINTS.setdefault((part, dominant), []).append(tuple(co))
    for poly in mesh.polygons:
        poly.use_smooth = True
    return obj


def ball(name, loc, radii, color, bone, part="Frog", orient=None, seg=24, rings=14):
    center = Vector(loc)
    transform = orient or Matrix.Identity(3)

    def point(x, y, z):
        return center + transform @ Vector((x * radii[0], y * radii[1], z * radii[2]))

    verts = [point(0, 0, -1)]
    faces = []
    for j in range(1, rings):
        lat = math.pi * (j / rings - 0.5)
        for i in range(seg):
            t = TAU * i / seg
            verts.append(
                point(
                    math.cos(lat) * math.cos(t),
                    math.cos(lat) * math.sin(t),
                    math.sin(lat),
                )
            )
    top = len(verts)
    verts.append(point(0, 0, 1))
    for i in range(seg):
        a, b = 1 + i, 1 + (i + 1) % seg
        faces.append((0, b, a))
        for _ in range(rings - 2):
            faces.append((a, b, b + seg, a + seg))
            a, b = a + seg, b + seg
        faces.append((a, b, top))
    return surface(name, verts, faces, color, bone, part)


def tube(name, centers, widths, color, weights, part="Frog", sides=12):
    """Parallel sections along a limb or seam. Interpolate the skin through each bend."""
    centers = list(map(Vector, centers))
    verts, faces, influences = [], [], []
    previous = None
    for i, (p, radius) in enumerate(zip(centers, widths)):
        axis = (
            centers[min(i + 1, len(centers) - 1)] - centers[max(0, i - 1)]
        ).normalized()
        across = (
            axis.orthogonal().normalized()
            if previous is None
            else (previous - axis * previous.dot(axis)).normalized()
        )
        previous = across
        up = axis.cross(across)
        for j in range(sides):
            angle = TAU * j / sides
            verts.append(p + radius * (math.cos(angle) * across + math.sin(angle) * up))
            influences.append({weights: 1} if isinstance(weights, str) else weights[i])
            a, b = i * sides + j, i * sides + (j + 1) % sides
            if i < len(centers) - 1:
                faces.append((a, b, b + sides, a + sides))
    faces += [
        tuple(reversed(range(sides))),
        tuple(range(len(verts) - sides, len(verts))),
    ]
    return surface(name, verts, faces, color, influences, part)


def bone(name, head, tail, parent=None):
    BONES[name] = (Vector(head), Vector(tail), parent)


def limbs(side, sign, hind):
    if hind:
        prefix = "Hind"
        path = [
            (0.27, 0.08, 0.67),
            (0.44, -0.105, 0.4),
            (0.46, 0.19, 0.13),
            (0.48, -0.13, 0.073),
        ]
        sizes = [0.146, 0.118, 0.080, 0.060]
    else:
        prefix = "Front"
        path = [
            (0.315, 0.01, 1.07),
            (0.49, 0.015, 0.77),
            (0.386, -0.23, 0.85) if sign > 0 else (0.55, -0.12, 0.66),
            (0.304, -0.31, 0.90) if sign > 0 else (0.54, -0.19, 0.61),
        ]
        sizes = [0.105, 0.098, 0.068, 0.048]
    path = [Vector((x * sign, y, z)) for x, y, z in path]
    names = [f"{prefix}{section}.{side}" for section in ("Upper", "Lower", "Foot")]
    centers, widths, weights = [], [], []
    for j, name in enumerate(names):
        bone(name, path[j], path[j + 1], names[j - 1] if j else "Body")
        for t in (0, 0.18, 0.44, 0.72, 0.90):
            centers.append(path[j].lerp(path[j + 1], t))
            swell = 1.20 if hind and j == 0 else 1.11
            widths.append(
                (sizes[j] * (1 - t) + sizes[j + 1] * t)
                * (1 + (swell - 1) * math.sin(t * math.pi))
            )
            influence = {name: 1}
            if t < 0.2 and j:
                blend = 0.5 * (1 - t / 0.2)
                influence = {name: 1 - blend, names[j - 1]: blend}
            if t > 0.8 and j < 2:
                blend = 0.5 * (t - 0.8) / 0.2
                influence = {name: 1 - blend, names[j + 1]: blend}
            weights.append(influence)
    centers.append(path[-1])
    widths.append(sizes[-1])
    weights.append({names[-1]: 1})
    tube(prefix + " limb", centers, widths, "Spearmint", weights, sides=18)
    if not hind:
        ball("Elbow", path[1], (0.10, 0.10, 0.10), "Spearmint", names[1])
    # Rolled linen sleeves and short cuffs follow the upper limb's rotation.
    segment = path[1] - path[0]
    cuff = path[0].lerp(path[1], 0.85 if hind else 0.69)
    tube(
        "Short leg" if hind else "Linen sleeve",
        [path[0], path[0].lerp(cuff, 0.45), cuff],
        [0.165, 0.182, 0.16] if hind else [0.135, 0.148, 0.119],
        "Denim" if hind else "Oat linen",
        names[0],
        sides=28,
    )
    tube(
        "Folded cuff",
        [cuff - 0.09 * segment, cuff, cuff + 0.06 * segment],
        [0.163, 0.168, 0.155] if hind else [0.12, 0.126, 0.119],
        "Denim hem" if hind else "Buttercream",
        names[0],
        sides=28,
    )
    palm = path[-1]
    ball(
        "Palm",
        palm,
        (0.12, 0.145, 0.06) if hind else (0.082, 0.080, 0.075),
        "Spearmint",
        names[-1],
    )
    for i in range(4 if hind else 3):
        spread = i - (1.5 if hind else 1)
        offset = (
            (sign * (0.035 + 0.084 * spread), -0.21 + 0.035 * abs(spread), -0.033)
            if hind
            else (
                sign * (-0.034 + 0.040 * spread),
                -0.055 - 0.012 * (1 - abs(spread)),
                (0.080 - 0.018 * abs(spread))
                if sign > 0
                else (-0.105 + 0.023 * abs(spread)),
            )
        )
        end = palm + Vector(offset)
        mid = palm.lerp(end, 0.54) + Vector((0, 0, 0.004))
        tube(
            "Digit",
            [palm, mid, end],
            [0.041, 0.032, 0.026],
            "Spearmint",
            names[-1],
            sides=9,
        )
        ball(
            "Sticky pad",
            end,
            (0.050, 0.063, 0.028) if hind else (0.028, 0.031, 0.032),
            "Toe pads",
            names[-1],
            seg=14,
            rings=8,
        )


HEAD = Vector((0, -0.10, 1.46))
HR = (0.735, 0.54, 0.405)


def face_y(x, z):
    return HEAD.y - HR[1] * math.sqrt(
        max(0.001, 1 - (x / HR[0]) ** 2 - ((z - HEAD.z) / HR[2]) ** 2)
    )


def face_skin():
    # A material boundary follows the muzzle around the continuous head surface.
    verts, faces = [], []
    segments, bands = 72, 28
    for j in range(bands + 1):
        for i in range(segments):
            a = TAU * i / segments
            front = max(0, math.cos(a))
            boundary = -0.71 + 0.71 * front**1.7 + 0.12 * math.sin(a) ** 2 * front
            lower = j / (bands / 2)
            lat = (
                -math.pi / 2 + lower * (boundary + math.pi / 2)
                if lower <= 1
                else boundary + (lower - 1) * (math.pi / 2 - boundary)
            )
            verts.append(
                HEAD
                + Vector(
                    (
                        HR[0] * math.cos(lat) * math.sin(a),
                        -HR[1] * math.cos(lat) * math.cos(a),
                        HR[2] * math.sin(lat),
                    )
                )
            )
            if j < bands:
                v = j * segments + i
                w = j * segments + (i + 1) % segments
                faces.append((v, w, w + segments, v + segments))
    obj = surface("Cream muzzle and mint crown", verts, faces, "Spearmint", "Head")
    obj.data.materials.append(MATERIALS["Buttercream"])
    for poly in obj.data.polygons:
        if poly.index < segments * bands // 2:
            poly.material_index = 1


def sprout():
    root = Vector((0.035, 0.038, 1.82))
    fork = root + Vector((0.045, -0.012, 0.20))
    bone("Sprig", root, fork, "Head")
    tube(
        "Sprout stem",
        [root, root.lerp(fork, 0.58) - Vector((0.017, 0, 0)), fork],
        [0.020, 0.016, 0.012],
        "Lilypad",
        "Sprig",
    )
    for side, length, lift in [(1, 0.24, 0.14), (-1, 0.18, 0.105)]:
        verts, faces, midrib = [], [], []
        for i in range(13):
            t = i / 12
            mid = fork + Vector(
                (side * length * t, 0.013 * t, lift * t + 0.037 * math.sin(math.pi * t))
            )
            width = 0.058 * math.sin(math.pi * t) ** 0.8
            midrib.append(mid)
            verts.extend(
                [
                    mid + Vector((0, width, -width * 0.65)),
                    mid,
                    mid + Vector((0, -width * 0.85, -width * 0.85)),
                ]
            )
            if i < 12:
                k = i * 3
                for j in (0, 1):
                    face = (k + j, k + j + 3, k + j + 4, k + j + 1)
                    faces.append(face if side == -1 else face[::-1])
        surface("Seedling leaf", verts, faces, "Sprout", "Sprig")
        tube(
            "Leaf midrib",
            midrib,
            [0.006 * (1 - t / 13) for t in range(13)],
            "Leaf edge",
            "Sprig",
            sides=7,
        )


def cloth_rings(name, rings, color, weight):
    verts, faces = [], []
    for j, (z, rx, ry, cy) in enumerate(rings):
        for i in range(48):
            a = TAU * i / 48
            verts.append((rx * math.sin(a), cy - ry * math.cos(a), z))
            if j < len(rings) - 1:
                v = j * 48 + i
                w = j * 48 + (i + 1) % 48
                faces.append((v, w, w + 48, v + 48))
    faces += [tuple(reversed(range(48))), tuple(range(len(verts) - 48, len(verts)))]
    return surface(name, verts, faces, color, weight)


def starter_clothes():
    cloth_rings(
        "Oat linen shirt",
        [
            (0.64, 0.31, 0.26, 0),
            (0.73, 0.39, 0.32, 0),
            (0.89, 0.39, 0.31, 0),
            (1.02, 0.36, 0.27, 0.015),
            (1.085, 0.32, 0.23, 0.02),
            (1.12, 0.22, 0.18, 0.017),
        ],
        "Oat linen",
        "Body",
    )
    cloth_rings(
        "Pond blue shorts",
        [
            (0.48, 0.27, 0.22, 0.045),
            (0.535, 0.355, 0.27, 0.035),
            (0.62, 0.392, 0.31, 0.014),
            (0.74, 0.385, 0.32, 0),
            (0.765, 0.372, 0.304, 0),
        ],
        "Denim",
        "Body",
    )
    cloth_rings(
        "Waistband",
        [(0.713, 0.388, 0.326, 0), (0.76, 0.383, 0.317, 0)],
        "Denim hem",
        "Body",
    )
    # A stitched bib and two brass buttons remain visible beneath the kerchief.
    verts, faces = [], []
    for j in range(5):
        t = j / 4
        z = 0.72 + 0.21 * t
        for i in range(13):
            u = i / 6 - 1
            x = (0.255 - 0.045 * t) * u
            y = -0.322 * math.sqrt(1 - (x / 0.40) ** 2) - 0.009
            verts.append((x, y, z - 0.018 * t * u * u))
            if i < 12 and j < 4:
                v = j * 13 + i
                faces.append((v, v + 1, v + 14, v + 13))
    surface("Overall bib", verts, faces, "Denim", "Body")
    for side in (-1, 1):
        pts = [
            (side * x, y, z)
            for x, y, z in [
                (0.17, -0.305, 0.9),
                (0.21, -0.26, 0.99),
                (0.236, -0.19, 1.055),
                (0.24, -0.09, 1.095),
                (0.235, 0.025, 1.11),
                (0.235, 0.16, 1.065),
                (0.19, 0.245, 0.98),
                (0.16, 0.30, 0.78),
            ]
        ]
        ribbon = []
        for x, y, z in pts:
            ribbon.extend([(x - 0.036, y - 0.004, z), (x + 0.036, y - 0.004, z)])
        surface(
            "Overall brace",
            ribbon,
            [(i, i + 1, i + 3, i + 2) for i in range(0, len(ribbon) - 2, 2)],
            "Denim hem",
            "Body",
        )
        ball("Honey button", pts[0], (0.031, 0.016, 0.031), "Pollen", "Body")
    # The small pocket sits proud of the curved bib, with topstitching along its edge.
    pocket = [
        (-0.105, 0.851),
        (-0.105, 0.794),
        (0, 0.756),
        (0.105, 0.794),
        (0.105, 0.851),
    ]
    outline = [
        (x, -0.322 * math.sqrt(1 - (x / 0.40) ** 2) - 0.019, z) for x, z in pocket
    ]
    surface(
        "Map pocket",
        outline + [(0, -0.345, 0.818)],
        [(i, (i + 1) % 5, 5) for i in range(5)],
        "Denim hem",
        "Body",
    )
    tube("Pocket topstitch", outline, [0.004] * 5, "Oat linen", "Body", sides=7)
    # A small canvas rucksack gives Eddy a recognizable silhouette from behind.
    ball("Day pack", (0, 0.32, 0.84), (0.284, 0.184, 0.29), "Saddle", "Body")
    ball("Pack flap", (0, 0.418, 0.94), (0.277, 0.114, 0.163), "Maple", "Body")
    ball("Toggle", (0, 0.526, 0.905), (0.055, 0.016, 0.026), "Pollen", "Body")


def character():
    bone("Body", (0, 0.08, 0.55), (0, 0.08, 0.99))
    bone("Head", (0, -0.015, 1.17), (0, -0.015, 1.59), "Body")
    bone("Throat", (0, -0.09, 1.04), (0, -0.09, 1.18), "Body")
    ball("Chest", (0, 0.015, 0.88), (0.335, 0.256, 0.36), "Spearmint", "Body")
    ball(
        "Cream throat", (0, -0.055, 1.14), (0.287, 0.253, 0.20), "Buttercream", "Throat"
    )
    face_skin()
    starter_clothes()
    sprout()
    for side, s in SIDES:
        limbs(side, s, False)
        limbs(side, s, True)
        eye = HEAD + Vector((0.415 * s, -0.054, 0.278))
        ball("Eye ridge", eye, (0.242, 0.226, 0.263), "Spearmint", "Head")
        # The eyes look toward the high game camera; scale the eye assembly to blink.
        rotation = Euler((math.radians(-22), 0, math.radians(s * 14))).to_matrix()
        center = eye + rotation @ Vector((0, -0.177, 0.045))
        name = "Eye." + side
        bone(name, center, center + Vector((0, 0, 0.12)), "Head")
        for label, offset, radii, mat in [
            ("Cream eye", (0, 0, 0), (0.178, 0.080, 0.187), "Milk"),
            (
                "Hazel iris",
                (-0.017 * s, -0.055, 0.022),
                (0.117, 0.054, 0.147),
                "Warm iris",
            ),
            (
                "Soft pupil",
                (-0.021 * s, -0.082, 0.034),
                (0.089, 0.043, 0.119),
                "Chocolate",
            ),
            (
                "Catchlight",
                (-0.021 * s - 0.032, -0.118, 0.089),
                (0.029, 0.011, 0.031),
                "Milk",
            ),
            (
                "Lower glint",
                (-0.021 * s + 0.034, -0.117, 0.003),
                (0.011, 0.006, 0.012),
                "Buttercream",
            ),
        ]:
            ball(
                label,
                center + rotation @ Vector(offset),
                radii,
                mat,
                name,
                orient=rotation,
            )
        # Decals curve around the cheek so they read at either three-quarter angle.
        x, z = s * 0.509, HEAD.z + 0.040
        yaw = math.radians(s * 36)
        rot = Euler((0, 0, yaw)).to_matrix()
        ball(
            "Blush",
            (x, face_y(x, z), z),
            (0.119, 0.023, 0.064),
            "Rose",
            "Head",
            orient=rot,
        )
        for u, v in [(-0.046, 0.009), (0, 0.025), (0.040, -0.005)]:
            loc = Vector((x, face_y(x, z), z)) + rot @ Vector((u, -0.025, v))
            ball(
                "Freckle",
                loc,
                (0.011, 0.006, 0.01),
                "Buttercream",
                "Head",
                orient=rot,
                seg=12,
                rings=8,
            )
        x, z = s * 0.105, HEAD.z + 0.102
        ball(
            "Nostril",
            (x, face_y(x, z) - 0.003, z),
            (0.021, 0.013, 0.012),
            "Watercress",
            "Head",
        )
    smile = []
    for i in range(29):
        t = i / 14 - 1
        x, z = (
            0.36 * t,
            HEAD.z
            - 0.004
            + 0.026 * t**3
            + 0.052 * abs(t) ** 2.4
            + 0.010 * math.cos(t * math.pi * 1.6),
        )
        smile.append((x, face_y(x, z) - 0.009, z))
    tube(
        "Smile",
        smile,
        [0.003 + 0.012 * math.sin(math.pi * i / 28) ** 0.45 for i in range(29)],
        "Ink",
        "Head",
    )


def wardrobe():
    part = "Wear_kerchief"
    # Closed scarf band with a triangular bib cut deeper at the front.
    verts, faces = [], []
    for j in range(7):
        t = j / 6
        for i in range(64):
            a = TAU * i / 64
            bib = max(0, 1 - abs(math.atan2(math.sin(a), math.cos(a))) / 1.05)
            z = 1.17 - 0.054 * t - 0.234 * bib * t
            ry = 0.282 + 0.058 * math.sin(t * math.pi) + 0.096 * t
            verts.append(
                (
                    (0.34 + 0.036 * t + 0.018 * math.sin(t * math.pi)) * math.sin(a),
                    -0.016 - ry * math.cos(a),
                    z,
                )
            )
            b = j * 64 + i
            c = j * 64 + (i + 1) % 64
            if j < 6:
                faces.append((b, b + 64, c + 64, c))
    surface("Folded berry kerchief", verts, faces, "Persimmon", "Body", part)
    # Sew Eddy's initial along the curved front of the bib. Ring indices
    # follow the cloth from neck to hem and columns wrap across its center.
    for stroke in [
        [(2, 1), (2, 0), (2, -1), (3, -1), (4, -1), (4, 0), (4, 1)],
        [(3, -1), (3, 0), (3, 0.75)],
    ]:
        centers = []
        for row, col in stroke:
            i = math.floor(col)
            left = Vector(verts[64 * row + i % 64])
            right = Vector(verts[64 * row + (i + 1) % 64])
            centers.append(left.lerp(right, col - i) + Vector((0, -0.010, 0)))
        tube(
            "Eddy embroidery",
            centers,
            [0.009] * len(centers),
            "Buttercream",
            "Body",
            part,
            8,
        )
    for j in [1, 5]:
        seam = verts[64 * j : 64 * (j + 1)]
        seam = seam + [seam[0]]
        tube("Cream piping", seam, [0.011] * len(seam), "Buttercream", "Body", part, 8)
    ball(
        "Kerchief knot",
        (0.329, 0.02, 1.135),
        (0.11, 0.115, 0.096),
        "Rose",
        "Body",
        part,
    )
    for i in range(2):
        rot = Euler((0, 0.48 if i else -0.50, 0)).to_matrix()
        ball(
            "Tie end",
            (0.36 + i * 0.057, 0.045, 1.04 + i * 0.03),
            (0.057, 0.066, 0.14),
            "Persimmon",
            "Body",
            part,
            rot,
        )
    part = "Wear_beret"
    # A notched lily pad, with radiating veins and a small waterlily.
    rot = Euler((0.04, -0.13, -0.12)).to_matrix()
    center = HEAD + Vector((-0.074, 0.158, 0.394))

    def leaf(r, a):
        notch = max(
            0, 1 - abs(math.atan2(math.sin(a + 0.82), math.cos(a + 0.82))) / 0.24
        )
        k = r * (1 - 0.38 * notch)
        return center + rot @ Vector(
            (
                0.455 * k * math.cos(a),
                0.35 * k * math.sin(a),
                0.082 * (1 - r * r) + 0.012 * math.sin(5 * a) * r**2,
            )
        )

    verts = [leaf(0, 0)]
    faces = []
    for j in range(1, 9):
        for i in range(72):
            verts.append(leaf(j / 8, TAU * i / 72))
            a, b = 1 + (j - 1) * 72 + i, 1 + (j - 1) * 72 + (i + 1) % 72
            faces.append((0, a, b) if j == 1 else (a - 72, a, b, b - 72))
    surface("Lilypad beret", verts, faces, "Lilypad", "Head", part)
    rim = [leaf(1, TAU * i / 72) for i in range(73)]
    tube("Leaf welt", rim, [0.018] * 73, "Leaf edge", "Head", part, 8)
    for a in (0.1, 1.16, 2.31, 3.46, 4.55, 5.67):
        line = [
            leaf(r, a + 0.10 * r) + Vector((0, 0, 0.006))
            for r in (0.04, 0.32, 0.60, 0.88)
        ]
        tube(
            "Leaf vein",
            line,
            [0.010, 0.009, 0.006, 0.002],
            "Leaf edge",
            "Head",
            part,
            7,
        )
    flower = leaf(0.58, 2.78) + Vector((0, 0, 0.042))
    for i in range(7):
        a = TAU * i / 7
        orient = Euler((0, -0.22, a)).to_matrix()
        ball(
            "Lily petal",
            flower + Vector((0.071 * math.cos(a), 0.071 * math.sin(a), 0)),
            (0.09, 0.041, 0.033),
            "Rose" if i % 2 else "Buttercream",
            "Head",
            part,
            orient,
        )
    ball(
        "Pollen",
        flower + Vector((0, 0, 0.021)),
        (0.053, 0.052, 0.042),
        "Pollen",
        "Head",
        part,
    )


def make_rig():
    arm = bpy.data.armatures.new("Pond frog skeleton")
    rig = bpy.data.objects.new("PondFrogRig", arm)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.show_in_front = True
    arm.display_type = "STICK"
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (head, tail, parent) in BONES.items():
        b = arm.edit_bones.new(name)
        b.head, b.tail = head, tail
        if parent:
            b.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for label, objs in PARTS.items():
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        o = objs[0]
        o.name = label
        o.parent = rig
        mod = o.modifiers.new("Frog skin", "ARMATURE")
        mod.object = rig
        if label.startswith("Wear_"):
            o["wearable"] = label.removeprefix("Wear_")
    return rig


def collision(rig):
    collection = bpy.data.collections.new("Pose colliders")
    bpy.context.scene.collection.children.link(collection)
    material = bpy.data.materials.new("Invisible touch hull")
    material.use_nodes = True
    material.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0
    for (part, bone_name), points in POINTS.items():
        bm = bmesh.new()
        for p in points:
            bm.verts.new(p)
        hull = bmesh.ops.convex_hull(bm, input=list(bm.verts))
        bmesh.ops.delete(
            bm,
            geom=list(set(hull["geom_interior"] + hull["geom_unused"])),
            context="VERTS",
        )
        mesh = bpy.data.meshes.new("Convex hull")
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(material)
        obj = bpy.data.objects.new("Hit_" + part + "_" + bone_name, mesh)
        collection.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        mod = obj.modifiers.new("Simplify hull", "DECIMATE")
        mod.ratio = min(1, 58 / max(1, len(mesh.polygons)))
        bpy.ops.object.modifier_apply(modifier=mod.name)
        for face in obj.data.polygons:
            face.use_smooth = True
        # Geometry is in armature space. Bone parenting uses its tail as origin.
        b = rig.data.bones[bone_name]
        obj.parent = rig
        obj.parent_type = "BONE"
        obj.parent_bone = bone_name
        obj.matrix_parent_inverse = (
            b.matrix_local @ Matrix.Translation((0, b.length, 0))
        ).inverted()
        obj["frogCollider"] = True
        if part.startswith("Wear_"):
            obj["wearable"] = part.removeprefix("Wear_")
        obj.display_type = "WIRE"
        obj.hide_render = True


CLIPS = {
    "idle": 84,
    "walk": 16,
    "takeoff": 4,
    "airborne": 24,
    "land": 6,
    "sleep": 66,
    "wake": 26,
    "nuzzle": 28,
}


def animate(rig):
    anim = rig.animation_data_create()
    pb = rig.pose.bones

    def rotate(name, x=0, y=0, z=0):
        # Pose angles are specified about rest-world axes, independently of bone roll.
        rest = rig.data.bones[name].matrix_local.to_quaternion()
        angles = Euler(tuple(math.radians(a) for a in (x, y, z))).to_quaternion()
        pb[name].rotation_quaternion = rest.inverted() @ angles @ rest

    # Work in rest-bone coordinates so baking never samples an earlier action.
    rest = {b.name: b.bone.matrix_local.copy() for b in pb}
    local = {
        name: (rest[parent].inverted() @ rest[name] if parent else rest[name])
        for name, (_, _, parent) in BONES.items()
    }
    soles = {
        name: [rest[name].inverted() @ Vector(p) for p in set(points) if p[2] < 0.34]
        for (part, name), points in POINTS.items()
        if part == "Frog"
    }
    for clip, frames in CLIPS.items():
        action = bpy.data.actions.new(clip)
        anim.action = action
        for f in range(frames + 1):
            t = f / frames
            pulse = (1 - math.cos(TAU * t)) / 2
            snooze = (
                1 if clip == "sleep" else (max(0, 1 - t * 1.7) if clip == "wake" else 0)
            )
            walk = pulse if clip == "walk" else 0
            compress = (
                math.sin(math.pi * t) ** 1.5 if clip in ("takeoff", "land") else 0
            )
            stretch = 0
            if clip == "takeoff":
                stretch = max(0, (t - 0.4) / 0.6)
            elif clip == "land":
                stretch = max(0, 1 - t * 2)
            elif clip == "airborne":
                stretch = 1 - 0.48 * pulse
            greet = pulse if clip == "nuzzle" else 0
            blink = max(0, 1 - abs(t - 0.73) / 0.055) if clip == "idle" else 0
            breath = 0.024 * pulse if clip in ("idle", "sleep") else 0
            pb["Body"].location = (0, 0, 0)
            rotate(
                "Sprig",
                x=-9 * walk - 8 * stretch + 6 * compress,
                y=5 * pulse + 7 * greet,
            )
            rotate("Body", x=-4 * walk + 4 * compress + 3 * snooze)
            rotate(
                "Head",
                x=-5 * stretch + 12 * snooze + 10 * greet - 2 * pulse,
                z=9 * greet + 3 * pulse,
            )
            pb["Throat"].scale = (1 + breath * 2, 1 + breath * 4, 1 + breath * 3)
            for side, s in SIDES:
                pb["Eye." + side].scale = (
                    1,
                    max(0.065, 1 - 0.94 * max(blink, snooze)),
                    1,
                )
                rotate(
                    "HindUpper." + side,
                    x=42 * stretch + 19 * walk - 17 * compress - 32 * snooze,
                    y=s * 4 * greet,
                )
                rotate(
                    "HindLower." + side,
                    x=-78 * stretch - 39 * walk + 32 * compress + 62 * snooze,
                )
                rotate(
                    "HindFoot." + side,
                    x=41 * stretch + 19 * walk - 17 * compress - 32 * snooze,
                )
                rotate(
                    "FrontUpper." + side,
                    x=-25 * stretch
                    + 13 * walk
                    + 22 * compress
                    + 15 * snooze
                    + s * 4 * greet,
                )
                rotate(
                    "FrontLower." + side,
                    x=40 * stretch - 25 * walk - 32 * compress - 25 * snooze,
                )
                rotate(
                    "FrontFoot." + side,
                    x=-17 * stretch + 12 * walk + 10 * compress + 10 * snooze,
                )
            poses = {}
            for name, (_, _, parent) in BONES.items():
                m = local[name] @ pb[name].matrix_basis
                poses[name] = poses[parent] @ m if parent else m
            sole = min(
                (poses[name] @ v).z for name, verts in soles.items() for v in verts
            )
            pb["Body"].location = rest["Body"].to_quaternion().inverted() @ Vector(
                (0, 0, 0.13 * walk - sole)
            )
            for b in pb:
                if b.name == "Body":
                    b.keyframe_insert("location", frame=f)
                if b.name.startswith("Eye.") or b.name == "Throat":
                    b.keyframe_insert("scale", frame=f)
                else:
                    b.keyframe_insert("rotation_quaternion", frame=f)
        anim.action = None
        track = anim.nla_tracks.new()
        track.name = clip
        track.strips.new(clip, 0, action)
        track.mute = True
    for b in pb:
        b.matrix_basis = Matrix.Identity(4)


def build_frog():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for table in (PARTS, POINTS, MATERIALS, BONES):
        table.clear()
    sc = bpy.context.scene
    sc.render.fps = 30
    sc.frame_start = 0
    for name, hexcolor in COLORS.items():
        mat = bpy.data.materials.new(name)
        rgb = tuple(srgb(int(hexcolor[i : i + 2], 16) / 255) for i in (0, 2, 4))
        mat.diffuse_color = (*rgb, 1)
        mat.use_nodes = True
        shader = mat.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = (*rgb, 1)
        shader.inputs["Roughness"].default_value = 0.26 if name == "Chocolate" else 0.72
        MATERIALS[name] = mat
    character()
    wardrobe()
    rig = make_rig()
    rig["characterName"] = "Eddy"
    rig["pronouns"] = "he/him"
    collision(rig)
    animate(rig)
    for track in rig.animation_data.nla_tracks:
        track.mute = False
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / "frog.glb"),
        export_format="GLB",
        export_animation_mode="NLA_TRACKS",
        export_extras=True,
        export_yup=True,
    )
    for track in rig.animation_data.nla_tracks:
        track.mute = track.name != "idle"
    sc.frame_end = CLIPS["idle"]
    sc.frame_set(0)
    bpy.ops.object.select_all(action="DESELECT")
    for o in bpy.data.objects:
        if o.get("frogCollider") or o.get("wearable"):
            o.hide_set(True)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            space.region_3d.view_rotation = Vector((-0.36, 1, -0.45)).to_track_quat(
                "-Z", "Y"
            )
            space.region_3d.view_location = (0, 0, 1.07)
            space.region_3d.view_distance = 3.7
            space.overlay.show_overlays = False
            space.shading.color_type = "MATERIAL"
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(
        filepath=str(ROOT / "art/Pond Frog.blend"), compress=True
    )


if __name__ == "__main__":
    build_frog()
