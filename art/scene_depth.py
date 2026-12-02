"""Authoring roles and validation in game coordinates, before static meshes are batched."""

import json
import math
from collections import defaultdict
from pathlib import Path

SURFACES = json.loads(
    (Path(__file__).resolve().parents[1] / "src/game/scene-surfaces.json").read_text()
)
WALL = {
    "wallpaper sprig": "print",
    "skirting": "skirting",
    "timber": "post",
    "window frame": "frame",
    "window glass": "glass",
    "mullion": "mullion",
    "crossbar": "crossbar",
    "windowsill": "sill",
    "bookshelf": "shelf",
    "gingham curtain": "curtain",
    "curtain tie": "tie",
    "curtain rod": "curtain",
    "rod finial": "tie",
}
TOP = {
    "floating floor": "subfloor",
    "floorboard": "boards",
    "woven rug": "rugBase",
    "rug border": "rugBorder",
    "rug heart": "rugField",
    "rug stitching": "stitch",
    "woven petal": "motif",
    "woven flower center": "flowerCenter",
    "quilt": "quilt",
    "quilt patches": "patch",
    "pond rim": "shore",
    "water": "water",
    "lily": "lily",
}
SOLIDS = {
    "architecture": "mossy foundation|wallpaper|crown rail|side rail|chimney|meadow|stair block|stair tread|stair upright|fence post|post cap|fence rail|gate picket|picket crown|gate strap|gate brace|gate latch|gate hinge",
    "furniture": "mantel|stove|firebox|hearth slab|workbench|stool seat|stool foot|bed foot|bedstead|bench foot|garden bed",
    "prop": "door mat|little storybook|book|book pages|twine spool|terracotta|pillow|chimney brick|hearth log|stair blueprint",
    "landscape": "border stone|stepping stone|soil|furrow|leaf|trunk|crown|petal|pollen|reed|reed tip",
}
CLASS = {name: role for role, names in SOLIDS.items() for name in names.split("|")}


def placement(name, z, h, depth, thickness):
    if name in WALL:
        layer = WALL[name]
        return (
            SURFACES["wallFace"] + SURFACES["wallLayers"][layer] - depth / 2,
            h,
            "wall." + layer,
        )
    if name in TOP:
        layer = TOP[name]
        return z, SURFACES["topSurfaces"][layer] - thickness / 2, "surface." + layer
    if name not in CLASS:
        raise ValueError(
            f"Classify scenery part {name!r} in scene_depth.py before export"
        )
    return z, h, CLASS[name]


# SAT for convex Blender faces. Contact along an edge, or at one point, is intentional.
def overlap(a, b, epsilon):
    for poly in (a, b):
        for i, p in enumerate(poly):
            q = poly[i - 1]
            dx, dy = q[0] - p[0], q[1] - p[1]
            length = math.hypot(dx, dy)
            if length < epsilon:
                continue
            axis = (-dy / length, dx / length)
            av = [x * axis[0] + y * axis[1] for x, y in a]
            bv = [x * axis[0] + y * axis[1] for x, y in b]
            if min(max(av), max(bv)) - max(min(av), min(bv)) <= epsilon:
                return False
    return True


def audit(objects, area):
    planes = defaultdict(list)
    issues = set()
    epsilon = 0.00025
    for obj in objects:
        if area == "cottage" and obj.name.split(".")[0] in {"trunk", "crown"}:
            raise ValueError(f"{obj.name}: outdoor canopy in the cottage cutaway")
        role = obj["surface_role"]
        mat = obj.matrix_world
        verts = [mat @ v.co for v in obj.data.vertices]
        for f in obj.data.polygons:
            xyz = [verts[i] for i in f.vertices]
            n = (xyz[1] - xyz[0]).cross(xyz[2] - xyz[0])
            if n.length < 1e-8:
                continue
            n.normalize()
            # Parallel, same-facing surfaces can compete in the depth buffer.
            normal = tuple(round(v, 4) for v in n)
            bucket = round(n.dot(xyz[0]) / epsilon)
            dim = max(range(3), key=lambda i: abs(n[i]))
            points = [(v[(dim + 1) % 3], v[(dim + 2) % 3]) for v in xyz]
            x, y = zip(*points)
            box = (min(x), min(y), max(x), max(y))
            for cell in (bucket - 1, bucket, bucket + 1):
                for other, other_role, b, p, plane in planes[(normal, cell)]:
                    if obj.name == other or abs(plane - n.dot(xyz[0])) > epsilon:
                        continue
                    if (
                        min(box[2], b[2]) - max(box[0], b[0]) <= epsilon
                        or min(box[3], b[3]) - max(box[1], b[1]) <= epsilon
                    ):
                        continue
                    if overlap(points, p, epsilon):
                        issues.add(
                            tuple(
                                sorted(
                                    (f"{obj.name} ({role})", f"{other} ({other_role})")
                                )
                            )
                        )
            planes[(normal, bucket)].append(
                (obj.name, role, box, points, n.dot(xyz[0]))
            )
    if issues:
        raise ValueError(
            "Competing coplanar faces:\n"
            + "\n".join(" / ".join(pair) for pair in sorted(issues))
        )
    print(f"Depth audit passed for {len(objects)} classified scenery objects.")
