"""Build the playable dragon's skinned glTF asset with Blender 5.1.

Run from the repository with blender -b --python-exit-code 1 --python art/build_dragon.py.
The input GLB is kept intact. Animation positions are relative to the model;
the game controller owns travel, gravity and contact with world surfaces.
"""

import itertools
import json
import math
import struct
from collections import defaultdict
from pathlib import Path

import bpy
from mathutils import Euler, Matrix, Vector

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "public/models/dragon-pet.glb"
OUTPUT = ROOT / "public/game/dragon.glb"
FPS = 30
# The supplied mesh is authored at roughly 25 of these units from sole to horn.
UNIT = 0.0001
SIDES = (("L", "", 1), ("R", "R_", -1))
CLIP_FRAMES = {
    "idle": 90,
    "walk": 18,
    "takeoff": 4,
    "airborne": 24,
    "land": 6,
    "sleep": 60,
    "wake": 31,
    "nuzzle": 26,
}
LOOPS = {"idle", "walk", "airborne", "sleep"}


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def curve(keys, t):
    for (a, u), (b, v) in itertools.pairwise(keys):
        if t <= b:
            return u + (v - u) * smooth((t - a) / (b - a))
    return keys[-1][1]


def angles(degrees):
    return Euler(tuple(math.radians(a) for a in degrees), "XYZ").to_quaternion()


def wing_vertices(mesh, side):
    """Isolate the membrane by walking the surface outward of its shoulder.

    UV seams split GLB vertices. Weld their coordinates *for this query* so
    both surfaces and every seam twin receive the same skin weights.
    """
    vertices = mesh.data.vertices
    points = [(mesh.matrix_world @ v.co) / UNIT for v in vertices]
    eligible = {i for i, p in enumerate(points) if side * p.x > 2.4}
    adjacent = defaultdict(list)
    same_position = {}
    for i in eligible:
        key = tuple(round(c, 5) for c in points[i])
        previous = same_position.setdefault(key, i)
        adjacent[previous].append(i)
        adjacent[i].append(previous)
    for edge in mesh.data.edges:
        a, b = edge.vertices
        if a in eligible and b in eligible:
            adjacent[a].append(b)
            adjacent[b].append(a)
    pending = [max(eligible, key=lambda i: side * points[i].x)]
    island = set(pending)
    while pending:
        for vertex in adjacent[pending.pop()]:
            if vertex not in island:
                pending.append(vertex)
                island.add(vertex)
    # Refuse an accidental selection of body/legs if the input topology changes.
    if not (450 < len(island) < 680 and min(points[i].z for i in island) > 7):
        raise RuntimeError("The source wing topology has changed; inspect the shoulder cut.")
    return [(i, side * points[i].x) for i in island]


def rig_wings(rig, mesh):
    inv = rig.matrix_world.inverted()
    skin = {side: wing_vertices(mesh, sign) for side, _, sign in SIDES}
    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for side, _, sign in SIDES:
        shoulder = inv @ (Vector((2.1 * sign, -0.5, 9.6)) * UNIT)
        wrist = inv @ (Vector((3.7 * sign, -1.15, 13.85)) * UNIT)
        tip = inv @ (Vector((8.8 * sign, 0.65, 11.5)) * UNIT)
        wing = rig.data.edit_bones.new("wing." + side)
        wing.head, wing.tail = shoulder, wrist
        wing.parent = rig.data.edit_bones["chest"]
        outer = rig.data.edit_bones.new("wing_tip." + side)
        outer.head, outer.tail = wrist, tip
        outer.parent = wing
        outer.use_connect = True
    bpy.ops.object.mode_set(mode="OBJECT")

    for side, _, _ in SIDES:
        inner = mesh.vertex_groups.new(name="wing." + side)
        outer = mesh.vertex_groups.new(name="wing_tip." + side)
        for vertex, lateral in skin[side]:
            influence = smooth((lateral - 2.4) / 0.95)
            tip_influence = smooth((lateral - 3.65) / 1.9)
            old = [(g.group, g.weight * (1 - influence)) for g in mesh.data.vertices[vertex].groups]
            weights = old + [
                (inner.index, influence * (1 - tip_influence)),
                (outer.index, influence * tip_influence),
            ]
            # glTF's standard skin has at most four influences per vertex.
            kept = sorted(((w, g) for g, w in weights if w > 1e-5), reverse=True)[:4]
            total = sum(w for w, _ in kept)
            for group, _ in old:
                mesh.vertex_groups[group].remove([vertex])
            for weight, group in kept:
                mesh.vertex_groups[group].add([vertex], weight / total, "REPLACE")


class Pose:
    def __init__(self, rig):
        self.rig = rig
        self.bones = rig.pose.bones
        self.rest = {b.name: rig.matrix_world @ b.matrix_local for b in rig.data.bones}
        self.axes = {k: m.to_quaternion() for k, m in self.rest.items()}

    def reset(self):
        for bone in self.bones:
            bone.matrix_basis = Matrix.Identity(4)
            bone.rotation_mode = "QUATERNION"

    def rotate(self, name, x=0, y=0, z=0):
        # Specify art direction in rest-world axes despite imported joint rolls.
        axis = self.axes[name]
        self.bones[name].rotation_quaternion = axis.inverted() @ angles((x, y, z)) @ axis

    def hips(self, sway=0, rise=0, back=0):
        delta = Vector((sway, back, rise)) * UNIT
        self.bones["Hips"].location = self.rest["Hips"].to_3x3().inverted() @ delta

    def wings(self, lift, sweep, fan):
        for side, _, sign in SIDES:
            self.rotate("wing." + side, y=-sign * lift, z=sign * sweep)
            self.rotate("wing_tip." + side, y=-sign * fan, z=sign * sweep * 0.25)

    def tail(self, sway, pitch, phase=0):
        for i, name in enumerate(("tail", "tailstart", "tail1", "tail2", "tail3")):
            self.rotate(name, x=pitch * (1 - i * 0.12), z=sway * math.sin(phase - i * 0.36))

    def head(self, name):
        return self.rig.matrix_world @ self.bones[name].head

    def reorient(self, name, delta):
        bone = self.bones[name]
        basis = (self.rig.matrix_world @ bone.matrix).to_quaternion()
        bone.rotation_quaternion = bone.rotation_quaternion @ basis.inverted() @ delta @ basis
        bpy.context.view_layer.update()

    def plant(self, prefix, ankle_y, lift=0, roll=0):
        """Solve the hip–hock–ankle chain and level the paw at contact."""
        thigh, shin, paw = [prefix + "backleg" + suffix for suffix in ("", "0", "1")]
        bpy.context.view_layer.update()
        a, b, c = (self.head(k) for k in (thigh, shin, paw))
        rest = self.rest[paw].translation
        target = Vector((rest.x, ankle_y * UNIT, rest.z + lift * UNIT))
        axis = (target - a).normalized()
        upper, lower = (b - a).length, (c - b).length
        distance = min(max((target - a).length, abs(upper - lower) + 1e-7), upper + lower - 1e-7)
        target = a + axis * distance
        pole = Vector((-0.18 if prefix else 0.18, 1, 0.36))
        normal = (pole - axis * pole.dot(axis)).normalized()
        along = (upper * upper - lower * lower + distance * distance) / (2 * distance)
        knee = a + axis * along + normal * math.sqrt(max(0, upper * upper - along * along))
        self.reorient(thigh, (b - a).rotation_difference(knee - a))
        b, c = self.head(shin), self.head(paw)
        self.reorient(shin, (c - b).rotation_difference(target - b))
        actual = (self.rig.matrix_world @ self.bones[paw].matrix).to_quaternion()
        self.reorient(paw, angles((roll, 0, 0)) @ self.axes[paw] @ actual.inverted())

    def sample(self):
        return (
            self.bones["Hips"].location.copy(),
            {b.name: b.rotation_quaternion.copy() for b in self.bones},
        )


def idle(p, t):
    breath = (1 - math.cos(t * math.tau)) * 0.5
    gaze = math.sin(t * math.tau)
    p.rotate("chest", x=-2.4 * breath)
    p.rotate("head", x=0.8 * breath, y=1.9 * gaze, z=3.2 * gaze)
    p.wings(2.8 * breath, 1.5 * breath, 1.5 * breath)
    p.tail(3.4, 0.8 * breath, t * math.tau)


def walk(p, t):
    phase = t * math.tau
    # A hind paw stays on the ground for half a cycle. During that half its
    # position moves linearly backwards while its partner lifts and swings.
    p.hips(sway=0.24 * math.sin(phase), rise=-0.30 + 0.46 * math.sin(phase) ** 2, back=-0.25)
    p.rotate("Hips", x=-3, y=2.2 * math.sin(phase), z=3.2 * math.cos(phase))
    p.rotate("chest", x=-3.5, z=-5.8 * math.cos(phase))
    p.rotate("head", x=2.8 * math.cos(2 * phase), y=-2.3 * math.sin(phase))
    p.tail(6.8, 1.2, phase + 0.9)
    p.wings(4 * math.cos(2 * phase), 11, 3 * math.cos(2 * phase - 0.4))
    for _, prefix, sign in SIDES:
        local = (t + (0 if sign == 1 else 0.5)) % 1
        swing = max(0, 2 * local - 1)
        ankle_y = -3.9 + 12.4 * local if local < 0.5 else 2.3 - 6.2 * smooth(swing)
        lift = 2.2 * math.sin(math.pi * swing) ** 1.35
        p.rotate(prefix + "frontleg", x=sign * 18 * math.cos(phase) - 5)
        p.rotate(prefix + "frontleg0", x=-8 - sign * 6 * math.cos(phase))
        p.plant(prefix, ankle_y, lift, -12 * math.sin(math.tau * swing))


def jump_pose(p, crouch, tuck, lift, sweep):
    p.hips(rise=-1.7 * crouch + 0.12 * tuck)
    p.rotate("Hips", x=-5 * crouch + 5 * tuck)
    p.rotate("chest", x=-6 * crouch - 4 * tuck)
    p.rotate("head", x=4 * crouch - 6 * tuck)
    p.wings(lift, sweep, lift * 0.34)
    p.tail(4 * tuck, 3.5 * tuck - 2 * crouch, 1.1)
    for _, prefix, sign in SIDES:
        p.rotate(prefix + "frontleg", x=-22 * tuck - 4 * crouch, y=-sign * 6 * tuck)
        p.rotate(prefix + "frontleg0", x=-18 * tuck)
        p.plant(prefix, 0.84 - 1.35 * tuck, 2.4 * tuck, 12 * tuck)


def takeoff(p, t):
    windup = curve([(0, 0), (0.25, 0.85), (0.5, 0.3), (1, 0)], t)
    lift = smooth((t - 0.25) / 0.75)
    jump_pose(p, windup, 0.90 * lift, -6 * windup + 23 * lift, -4 * lift)


def airborne(p, t):
    breath = (1 - math.cos(t * math.tau)) * 0.5
    jump_pose(p, 0, 0.90 + 0.10 * breath, 23 + 9 * breath, -4 - 3 * breath)


def land(p, t):
    squash = curve([(0, 0), (0.34, 1), (0.67, 0.42), (1, 0)], t)
    tuck = 0.90 * (1 - smooth(t / 0.36))
    lift = curve([(0, 23), (0.34, 12), (0.67, -5), (1, 0)], t)
    jump_pose(p, squash, tuck, lift, -4 * tuck + 9 * squash)


SLEEP = {
    "tail": (5, 0, 40),
    "tailstart": (0, 0, 48),
    "tail1": (0, 0, 45),
    "tail2": (0, 0, 32),
    "head": (38, 8, -33),
    "chest": (25, 0, -19),
    "frontleg0": (-24, 0, 0),
    "R_frontleg0": (-24, 0, 0),
    "backleg0": (-19, 0, 0),
    "R_backleg0": (-19, 0, 0),
}


def curled(p, amount, breath=0):
    # Preserve the cottage's original local-joint curl and fold the new wings.
    for name, xyz in SLEEP.items():
        xyz = (xyz[0] + 3 * breath, *xyz[1:]) if name == "chest" else xyz
        p.bones[name].rotation_quaternion = angles([amount * v for v in xyz])
    p.wings(-17 * amount, 26 * amount, -18 * amount)


def sleep(p, t):
    curled(p, 1, (1 - math.cos(t * math.tau)) * 0.5)


def wake(p, t):
    if t < 0.60:
        curled(p, 1 - smooth(t / 0.60))
    else:
        stretch = math.sin(math.pi * (t - 0.60) / 0.40) ** 2
        p.rotate("head", x=-14 * stretch)
        p.rotate("chest", x=-6 * stretch)
        p.wings(11 * stretch, -4 * stretch, 3 * stretch)


def nuzzle(p, t):
    weight = math.sin(t * math.pi) ** 2
    p.bones["head"].rotation_quaternion = angles((20 * weight, 0, 9 * weight))
    p.bones["tail"].rotation_quaternion = angles((0, 0, -19 * weight))
    p.wings(4 * weight, 0, weight)


POSES = {
    "idle": idle,
    "walk": walk,
    "takeoff": takeoff,
    "airborne": airborne,
    "land": land,
    "sleep": sleep,
    "wake": wake,
    "nuzzle": nuzzle,
}


def author_actions(rig):
    p = Pose(rig)
    anim = rig.animation_data_create()
    for name, duration in CLIP_FRAMES.items():
        # Solve poses without an active action so animation evaluation cannot
        # overwrite the IK targets while the dependency graph is updating.
        frames = []
        for f in range(duration + 1):
            p.reset()
            POSES[name](p, f / duration)
            frames.append(p.sample())
        if name in LOOPS:
            start, end = frames[0], frames[-1]
            if (start[0] - end[0]).length > 1e-6 or any(
                abs(q.dot(end[1][b])) < 0.99998 for b, q in start[1].items()
            ):
                raise ValueError("Clip does not close: " + name)
        action = bpy.data.actions.new(name)
        anim.action = action
        previous = {}
        for f, (translation, rotations) in enumerate(frames):
            p.bones["Hips"].location = translation
            p.bones["Hips"].keyframe_insert("location", frame=f)
            for bone_name, q in rotations.items():
                if bone_name in previous:
                    q.make_compatible(previous[bone_name])
                previous[bone_name] = q.copy()
                bone = p.bones[bone_name]
                bone.rotation_quaternion = q
                bone.keyframe_insert("rotation_quaternion", frame=f)
        anim.action = None
        track = anim.nla_tracks.new()
        track.name = name
        track.strips.new(name, 0, action)
        track.mute = True
    p.reset()
    for track in anim.nla_tracks:
        track.mute = False


def verify_export(path):
    # Check the actual file given to THREE.AnimationMixer, including clip
    # lengths and the new wing skin, so a Blender exporter change fails here.
    with path.open("rb") as f:
        f.seek(12)
        length, kind = struct.unpack("<II", f.read(8))
        assert kind == 0x4E4F534A
        gltf = json.loads(f.read(length))
    animations = {a["name"]: a for a in gltf["animations"]}
    assert animations.keys() == CLIP_FRAMES.keys(), animations.keys()
    joints = {gltf["nodes"][i]["name"] for i in gltf["skins"][0]["joints"]}
    assert {"wing.L", "wing.R", "wing_tip.L", "wing_tip.R"} <= joints
    for name, clip in animations.items():
        times = [gltf["accessors"][s["input"]] for s in clip["samplers"]]
        duration = max(a["max"][0] for a in times) - min(a["min"][0] for a in times)
        assert abs(duration - CLIP_FRAMES[name] / FPS) < 0.002, (name, duration)
        assert all(gltf["nodes"][c["target"]["node"]]["name"] in joints for c in clip["channels"])


def build_dragon():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS
    bpy.context.scene.frame_start = 0
    bpy.ops.import_scene.gltf(filepath=str(SOURCE))
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    mesh = next(o for o in bpy.data.objects if o.type == "MESH")
    rig.animation_data_clear()
    for action in list(bpy.data.actions):
        bpy.data.actions.remove(action)
    for bone in rig.pose.bones:
        bone.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()
    rig_wings(rig, mesh)
    author_actions(rig)
    OUTPUT.parent.mkdir(exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUTPUT),
        export_format="GLB",
        export_animation_mode="NLA_TRACKS",
        export_yup=True,
    )
    verify_export(OUTPUT)


if __name__ == "__main__":
    build_dragon()
