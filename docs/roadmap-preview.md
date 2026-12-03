# Roadmap for task-earned rewards

Little Lantern Pond gives her a place to enjoy what she earned in her task tracker. A task can open a place while the game is closed. Her agent can tell her what arrived, and the reward will be there whenever she feels like visiting. Opening a gate, watching a scene, or trying a design is always optional.

## What each milestone gives her

The First Lily is already playable and she has finished it. Keep its quest, resident frog, and saved progress. The three planned entries in `src/game/world.mjs` follow a different pattern. Each milestone grants its area and its whole design set together.

| Region | What she can see | What she can make her own |
| --- | --- | --- |
| Lantern Meadow | At dusk the lanterns are already glowing. Moths gather in the light as Eddy wanders past. | Try the mothwing wallpaper in the cottage studio, even before visiting the meadow. |
| Pebblebrook | Lily pads bob beside a working pottery kiln. She can walk along the bank or stop to watch the potter unload it. | Place a ceramic vase and switch its glaze as often as she likes. |
| Cinder Hollow | An emberling has settled beside a warm hearth. She can meet it in the hollow whenever she visits. | Try an ember-colored skin on Eddy or pick a tile finish for the cottage hearth. |

Use cumulative completions reported by her tracker, including previous receipts and valid zero-point tasks. Skipped days cost nothing. Later milestones count even if she has never visited an earlier region or equipped a reward. Leave the three thresholds open until the preview can be tuned to her ordinary task cadence. Keep the tracker's point scale and existing shop prices independent of these milestones.

## Receiving and using a reward

1. Extend the existing earnings transaction. Use the stable completion ID and cumulative receipt count to grant each milestone once. Preserve the current furnishing IDs in `newlyUnlocked` and the existing receipt response on retries. Expose the new region and design names together so her agent can say, for example, “Your task opened Pebblebrook. There's a vase for your cottage whenever you want it.”
2. Make everything available immediately. Opening the game later should show all earned areas and designs, including several milestones earned between visits. Avoid a queue of reveals to click through. A visit, animation, or decorating session never unlocks the next milestone.
3. Let her preview, swap, remove, and reapply designs in the existing studio or wardrobe. Earning a design leaves her current choices intact. Keep scenes available for repeat visits, with an immediate way home and reduced-motion support. The emberling encounter is a quiet optional moment, with no combat or timed challenge.

## Developer preview and verification

Use a server-only `GOOSE_ROADMAP_PREVIEW=1` flag, off by default, combined with verified sandbox access. Share that decision across world actions, travel, catalog availability, workbench scripts, and scene loading. The roadmap may describe planned regions while their gates remain closed. Give the workbench a way to simulate task receipts in the sandbox through the same milestone rules as real earnings. Production player receipts and unlocks stay independent of that simulation.

Verify an existing First Lily save and a new sandbox. Simulate enough completions to cross multiple milestones while the game is closed, retry the last receipt, then open the studio directly and use the latest design. Check that ownership is permanent, settings and decor survive reload, and greeting the original frog preserves later progress. Try the same flow on desktop and touch. Switch the flag off inside a preview region, return the tester to a reachable pond entrance, and restore access with their choices intact when it is enabled again.
