# Little Lantern Pond · visual system v1

Use the [original dragon render](dragon-reference.png) for the character and the [painted journal cover](../public/game/journal.webp) for the cottage’s mood. The four gameplay clips use the same 27-bone rig as the original GLB. Preserve its mint skin, pink horns and wings, cream belly, head-to-body ratio, and small feet.

| Role | Swatch | Use |
| --- | --- | --- |
| Dragon mint | `#9ff0c1` | Hero, leaves catching the light |
| Coral | `#f39d9e` | Horns, curtains, roof trim, flowers |
| Buttercream | `#fff0cf` | Bedding stitches, paper, plaster |
| Honey | `#efb877` | Timber, furniture, path lighting |
| Pond | `#7fd9d4` | Water and window glass |
| Plum | `#704456` | Action buttons, outlines, shadow accents |
| Lavender | `#c3aade` | Starter quilt, rare flowers and frogs |

**World.** Use a fixed orthographic three-quarter view. Positive X is right and positive Z faces the player. Navigation cells are half a world unit. The standing dragon is 1.55 units tall. Build an object and a reachable approach tile together. Keep the roof and near walls cut away, and test silhouettes at 390 pixels wide. Use broad matte surfaces, rounded timber edges, one handmade pattern per focal prop, and a warm directional key from the upper left.

**Interface.** DM Serif Text for place and journal titles, Nunito for controls and quantities. Use a short verb for the closest action. Use the location pin and its icon consistently in the world and places list. Pair icon-only controls with accessible names. Keep the existing [dragon voice](../src/features/pet/VOICE.md) affectionate, first-person, and lowercase.

**Asset pipeline.** Run Blender 5 in background mode with `blender -b -noaudio --python-exit-code 1 --python art/build_world.py`. It imports the original model, authors sleep, wake and nuzzle clips, preserves the walk, renders the reference and exports the cottage and pond. Scenery is batched by material. Use the journal cover as the image-generation style reference for new regions. Compare the finished map with the character render under the in-game lights.

