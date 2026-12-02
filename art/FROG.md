# Eddy the pond frog

Open [Pond Frog.blend](<Pond Frog.blend>) to pose Eddy. He is the mint tree frog who lives in the cottage. He starts in rolled linen sleeves, pond-blue short overalls and a small day pack. A two-leaf sprout sways when he hops. His berry kerchief carries his embroidered initial. The [game model](../public/game/frog.glb) uses the same skeleton and materials. The [dressed render](<Pond Frog.webp>) shows both unlockables.

## Rig and playback

Select PondFrogRig, enable viewport overlays and enter Pose Mode. Mute the idle track in the NLA Editor for free posing. Each of the four limbs has an upper, lower and foot bone with blended weights at the bends. Head, throat and eye controls handle nods, calls and blinks. The character faces −Y in Blender and +Z in the game.

| Clip | Motion |
| --- | --- |
| idle | Blink, breathe and look around |
| walk | Repeat a short two-footed hop with toe contact at the loop boundary |
| takeoff | Gather the limbs, then push off |
| airborne | Extend, draw the legs in and reach for the ground |
| land | Compress into the hind legs and settle |
| sleep | Fold the limbs, close the eyes and breathe |
| wake | Open the eyes and rise |
| nuzzle | Dip and turn the head |

The eight actions are available in the NLA Editor. Enable one track at a time. The game controller supplies horizontal travel and jump height. The baked walk cycle supplies its own low hop. Ground steering sweeps the turning radius of his standing silhouette. Mobile touch steering projects the per-bone convex hulls around the current pose, including equipped garments. The Pose colliders collection is hidden in the authoring viewport.

## Clothes and sound

Unhide Wear_beret and Wear_kerchief in the Outliner to fit either garment. The hat follows the head and the kerchief follows the torso and expanding throat. The shop uses the same point pricing and ownership rules as the other keepsakes. The head and neck slots can be worn together. In the testing workbench, each item has an unlock button.

[Frog sounds.zip](<Frog sounds.zip>) contains 13 mono 32 kHz PCM WAVs for use in an audio editor or another engine. The game plays the same samples from its effects atlas. The six wood and grass contacts vary by landing surface. Jump, land, sleep, wake, peep, trill and sleepyRibbit cover movement and vocal reactions.

## Rebuild

From the repository root, use Blender 5 and Python with NumPy and ffmpeg.

```sh
blender -b --python-exit-code 1 --python art/build_frog.py
blender -b "art/Pond Frog.blend" --python-exit-code 1 --python art/render_frog.py
python art/build_audio.py
npm test
npm run test:browser
```

Two model references informed the scope. Tomato Owl's tree frog demonstrates distinct idle and jump states. The Fab base mesh lists a broader facial animation set. The shipped frog, both garments, rig and sounds were authored for this game. [The Tree frog](https://sketchfab.com/3d-models/the-tree-frog-82486c9485c94dd2ae48b31936d62272) · [Cartoon Frog Base Mesh](https://www.fab.com/listings/f201ac7c-d131-46a0-8be0-0e8c43ca1699)
