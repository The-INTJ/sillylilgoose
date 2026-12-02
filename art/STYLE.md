# Little Lantern Pond · visual system v1

Use the [original dragon render](dragon-reference.png) for the character and the [painted journal cover](../public/game/journal.webp) for the cottage’s mood. The dragon has eight gameplay clips on its original rig with four added wing joints. Preserve its mint skin, pink horns and wings, cream belly, head-to-body ratio, and small feet.

| Role | Swatch | Use |
| --- | --- | --- |
| Dragon mint | `#9ff0c1` | Hero, leaves catching the light |
| Coral | `#f39d9e` | Horns, curtains, roof trim, flowers |
| Buttercream | `#fff0cf` | Bedding stitches, paper, plaster |
| Honey | `#efb877` | Timber, furniture, path lighting |
| Pond | `#7fd9d4` | Water and window glass |
| Plum | `#704456` | Action buttons, outlines, shadow accents |
| Lavender | `#c3aade` | Starter quilt, rare flowers and frogs |

**World.** Use a fixed orthographic three-quarter view. Positive X is right and positive Z faces the player. Tap routing searches half-unit cells. Direct movement uses continuous world coordinates. The standing dragon is 1.55 units tall. Build an object and a reachable approach tile together. Keep the roof and near walls cut away, and test silhouettes at 390 pixels wide. Use broad matte surfaces, rounded timber edges, one handmade pattern per focal prop, and a warm directional key from the upper left.

**Interface.** DM Serif Text for place and journal titles, Nunito for controls and quantities. Use a short verb for the closest action. Use the location pin and its icon consistently in the world and places list. Pair icon-only controls with accessible names. Keep the existing [dragon voice](../src/features/pet/VOICE.md) affectionate, first-person, and lowercase.

**Asset pipeline.** Run Blender 5 in background mode with `blender -b -noaudio --python-exit-code 1 --python art/build_world.py`. It rebuilds the dragon, validates scenery depth and exports both areas. See [scene placement and depth](SCENE_DEPTH.md) and the [animation contract](DRAGON_ANIMATION.md). Scenery is batched by material. Use the journal cover as the image-generation style reference for new regions. Compare the finished map with the character render under the in-game lights.

## Peach picnic quilt

The keepsake uses [the peach textile](../public/game/peach-quilt.webp) on a curved cloth mesh. Keep the center motif readable from the cottage camera and let the outer binding wrap over the bed. The inventory swatch uses the same texture.

Built-in ImageGen prompt

> Square game fabric albedo texture for a little dragon's treasured peach quilt. Straight overhead orthographic scan, the fabric fills every pixel to all four edges. A single large appliqué of twin ripe coral peaches with sage leaves in the center of warm cream gingham, surrounded by a broad scalloped apricot patchwork border with a wandering vine of embroidered leaves, running stitches and tiny cream blossoms. Handsewn cotton, legible bold shapes seen small in a pastel clay diorama. No surrounding scene, no perspective, no text, no cast shadow, no loose props.
