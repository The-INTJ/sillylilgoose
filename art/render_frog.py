"""Render the shop swatches and fallback portrait directly from the frog source."""

from pathlib import Path
import bpy
from mathutils import Vector

out = Path(bpy.data.filepath).resolve().parents[1] / "public/game"
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.samples = 24
sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = 480
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = "WEBP"
sc.render.image_settings.quality = 95
sc.view_settings.view_transform = "AgX"
sc.world = bpy.data.worlds.new("Studio")
sc.world.use_nodes = True
sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.8, 0.79, 0.76, 1)
sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.58


def aim(o, at):
    o.rotation_euler = (Vector(at) - o.location).to_track_quat("-Z", "Y").to_euler()


for p, energy, size in [
    ((-3, -4, 5), 330, 3),
    ((3, -2, 3), 170, 3),
    ((1, 3, 4), 250, 2),
]:
    bpy.ops.object.light_add(type="AREA", location=p)
    lamp = bpy.context.object
    lamp.data.energy = energy
    lamp.data.shape = "DISK"
    lamp.data.size = size
    aim(lamp, (0, 0, 0.75))
bpy.ops.object.camera_add(location=(1.5, -4, 2.2))
cam = bpy.context.object
sc.camera = cam
cam.data.type = "ORTHO"
body = bpy.data.objects["Frog"]
for name, center, width in [
    ("frog-portrait", (0, 0, 0.71), 2.28),
    ("kerchief", (0, 0, 0.56), 1.64),
    ("beret", (0, 0.02, 1.37), 1.18),
    ("outfit", (0, 0, 0.71), 2.28),
]:
    body.hide_render = name not in ("frog-portrait", "outfit")
    for item in ("kerchief", "beret"):
        obj = bpy.data.objects["Wear_" + item]
        obj.hide_render = item != name and name != "outfit"
        obj.hide_set(False)
    cam.location = Vector(center) + Vector((1.45, -4, 2.9 if name == "beret" else 1.66))
    aim(cam, center)
    cam.data.ortho_scale = width
    sc.render.filepath = (
        str(out / (name + ".webp"))
        if name != "outfit"
        else str(out.parents[1] / "art/Pond Frog.webp")
    )
    bpy.ops.render.render(write_still=True)
