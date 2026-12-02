# Scene placement and depth

The cottage and pond use opaque, depth-tested 3D meshes and an orthographic camera. Two visible faces occupying the same plane can compete for a depth sample as the camera follows the dragon. The original wall post and skirting both ended at game Z −3.33. Their dimensions gave the renderer no consistent front face at the junction.

## Authoring roles

Every static primitive passes through `part()` in the Blender builder. Before it creates the mesh, `placement()` looks up the part's name, assigns its role, and computes its position. An unclassified part stops the build. A role is attached to each source object for diagnostics. The exporter checks the separate objects, then batches the validated meshes by material for the browser.

| Role | Examples | Placement rule |
| --- | --- | --- |
| Wall-mounted | Print, skirting, post, window, shelf | Specify horizontal position, height and thickness. The builder derives depth from the wall face and the named layer. |
| Supported surface | Boards, rug, stitched motif, water, quilt | Specify footprint and thickness. The builder derives elevation from the named top surface. |
| Architecture and furniture | Wall body, hearth, staircase, workbench | Author a freestanding volume with a real footprint. Preserve clearance to paths and adjacent assemblies. |
| Prop and landscape | Books, spool, leaves, reeds, trees | Place with respect to the supporting assembly. Outdoor canopies are excluded from the cottage. |
| Actor and moving objects | Dragon, frogs | Use a physical transform, an appropriate walkable footprint and a height above the support. The dragon's leap adds a separate vertical offset. |
| Screen-space interface | Interaction pin, menu, speech | Use the overlay UI layer. Menu stacking controls the interface only. |

## Wall and floor coordinates

Game X increases to the right, Y upward, and Z toward the player. Blender authoring converts game `(x, y, z)` to Blender `(x, −z, y)`. The shared [surface manifest](../src/game/scene-surfaces.json) supplies game-space units to Blender and React Three Fiber.

For a wall-mounted box, **center Z = wall face + layer offset − half the depth**. Skirting and timber have front offsets of 0.145 and 0.188. Their visible faces stay 0.043 units apart even if a post becomes thicker. Glass, window crossbars, curtains and shelves each have named offsets. For a floor covering, **center Y = assigned top height − half the thickness**. The optional berry quilt uses the same manifest as the baked quilt and patchwork. A raised lip, post or shelf can still cast shadows and occlude the dragon correctly.

## Adding art

1. Choose a role in [the placement registry](scene_depth.py). For a mounted piece, reuse the layer matching its function. Introduce a named layer when two pieces must cross and one must consistently appear in front.
2. Build solid objects against their supporting surface. Check all three dimensions. A window mullion may pass behind a crossbar, while a tree crown needs room for its full silhouette. For an interactable prop, put its approach point in the walkable space in front of it.
3. Keep gameplay collision and the visual footprint together when moving furniture. Continuous steering, click routing and saved movement checks all use the same [navigation rules](../src/game/navigation.mjs).
4. For a runtime upgrade, check both the unlocked and starter appearances. Reserve a top surface or replace the starter geometry where an item covers an underlying surface.
5. Rebuild using `blender -b --python-exit-code 1 --python art/build_world.py -- --scenery-only`. For a character-only change, use the [rig rebuild](DRAGON_ANIMATION.md).

## What the audit checks

Before each export, the audit transforms the mesh faces into world space, groups parallel same-facing planes, and projects potential pairs into two dimensions. A separating-axis test detects positive-area overlap within 0.00025 world units of depth. Shared edges and contact points are allowed. Failures name both objects and their assigned roles. The cottage export also rejects outdoor tree trunks and crowns. Both maps retain ordinary depth testing, with the main camera's clip range confined to the playable diorama.

The coplanar check detects surfaces competing for visibility. It cannot judge whether a tree blocks a doorway in projection, or whether furniture has enough walking room. For those cases, inspect the room and garden at phone and desktop sizes, walk to each interaction from its doorway, and check the flower, frog-bed and quilt upgrades. Keep intended contacts such as books on shelves and dragon feet on the quilt.


The camera and material settings follow the [Three.js camera guide](https://threejs.org/manual/en/cameras.html) and [material depth settings](https://threejs.org/docs/pages/Material.html). The regression fixture in [scene_depth.py](../tests/scene_depth.py) rebuilds the reported post and skirting junction and checks that the audit rejects it.
