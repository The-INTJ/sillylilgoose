"""Run in Blender with --background --python-exit-code 1 --python tests/scene_depth.py."""

import sys
from pathlib import Path
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "art"))
from build_world import part, reset
from scene_depth import audit

reset()
post = part("timber", 0, -3.42, 1.2, 0.18, 0.18, 2.6, "honey")
trim = part("skirting", 0, -3.4, 0.18, 10.48, 0.14, 0.32, "wood")
bpy.context.view_layer.update()
audit([post, trim], "cottage")

# Recreate the reported joint: both forward faces end at game Z -3.33.
post.location.y = 3.42
trim.location.y = 3.4
bpy.context.view_layer.update()
try:
    audit([post, trim], "cottage")
except ValueError as exc:
    assert "timber" in str(exc) and "skirting" in str(exc), str(exc)
else:
    raise AssertionError("The original coplanar joint should fail the depth audit")
print("Verified the old wall joint fails and the classified version passes.")
