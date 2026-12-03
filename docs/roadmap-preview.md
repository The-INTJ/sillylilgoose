# Playable roadmap preview

The first lily already takes Eddy to level 2. Build levels 3–5 in order, with each quest playable from the previous level's save. The goals and rewards come from the `roadmap` array in `src/game/world.mjs`.

## Dev flag and saves

Use a server-only `GOOSE_ROADMAP_PREVIEW=1` setting, off by default. In `src/game/server/service.mjs`, enable the preview only when the verified role uses the sandbox and the setting is on. Return that capability with world access. Use the same decision for ordinary play, workbench scripts, roadmap status, and snapshot restoration. The client uses the returned capability for signs, travel, journal entries, and scene loading.

Keep the existing player-facing roadmap and “coming soon” signs when the flag is off. Reject preview-only transitions and actions on the server, including scripted movement. When a saved sandbox is in a preview region and the flag is switched off, resume at a walkable pond entrance. Preserve earned progress so turning the flag on again resumes the quest. Default new quest fields when reading older saves and snapshots.

## Playable sequence

| Level | What Eddy does | How to verify the reward |
| --- | --- | --- |
| 2 · The first lily | Grow a moonbell, weave and float a bed, and greet the resident frog. Use this existing quest as the starting point. | An existing level-2 save can enter Lantern Meadow. Greeting the frog again after later quests preserves the highest level reached. |
| 3 · Lantern Meadow | Enter through the pond's meadow gate, light three distinct lanterns, then guide the moth home. Save which lanterns are lit. | Eddy can use glow to reveal a hidden seed and a path. Revisiting a lit lantern cannot count it twice. |
| 4 · Pebblebrook | Enter through the brook gate, cross the springy lily pads, and repair the kiln. Provide a reachable restart point after a missed pad. | The new short hop traverses a gap with keyboard and touch controls. A ceramic upgrade from the kiln can be placed in the cottage studio and survives reload. |
| 5 · Cinder Hollow | Follow the newly reachable path, time movement past soot sprites, and rescue the emberling. Give the player a safe retry after contact. | The rescued emberling accompanies Eddy and the upgraded hearth works on returning home. Returning to the rescue site cannot grant duplicate rewards. |

## Implementation order

1. Add the capability and save handling first. Cover player, agent, tester and developer access with the flag on and off. Exercise disabling it inside a region and restoring an older snapshot.
2. Extend the existing world actions, objectives, area spots and navigation rules one region at a time. Use the same rules for direct play and the developer workbench. Keep the first-lily completion monotonic. Pin quest milestones and rewards in world tests, including retries and out-of-order actions.
3. Build each region's scene, interaction targets, return route and reduced-motion cues alongside its quest. Wire glow, hop, companion and hearth into normal play. Use the studio's existing placement and ownership rules for ceramics. Verify every required spot is reachable with collision checks enabled.
4. Extend the workbench with region presets and a full quest script. Play through from a fresh sandbox and a pre-preview level-2 save, reload mid-quest, then return to the furnished cottage. Exercise desktop and touch controls in the browser suite and verify the public game still shows both gate signs with the flag off.
