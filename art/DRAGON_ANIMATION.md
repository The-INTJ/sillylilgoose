# Dragon rig and playback

The playable model retains the original mesh, texture and 27 skinned joints. Two additional joints in each wing control the shoulder and outer membrane. The Blender authoring script finds the connected wing surface on each side, blends its weights across the shoulder and wrist, and limits each vertex to four influences. GlTF exports a 31-joint skin. The snout faces **+Z** in the game and **−Y** in Blender.

## Clips

| Name | Duration | Playback | Motion |
| --- | --- | --- | --- |
| `idle` | 3.000 s | Loop | Slow breath, small head turn, relaxed wing tips and tail |
| `walk` | 0.600 s | Loop | Alternating planted hind paws, opposing forepaw swing and a hip sway |
| `takeoff` | 0.133 s | Once | Short crouch, leg extension and opening wings |
| `airborne` | 0.800 s | Loop | Tucked hind paws and raised, gently flexing wings |
| `land` | 0.200 s | Once | Paw contact, compression and return to standing |
| `sleep` | 2.000 s | Loop | Curled tail and neck, folded wings and breathing |
| `wake` | 1.033 s | Once | Uncurl, stretch, settle |
| `nuzzle` | 0.867 s | Once | Head dip and tail swish |

The controller moves the character's parent transform and supplies jump height. The clip rotates the joints and moves the hips a short distance within the silhouette. Scale the walk's playback rate using **horizontal speed / 1.28** for the current 1.55-unit character height. Each cycle advances about 0.77 game unit across its two support phases. A controller that increases model height by a factor of two should also double the reference stride speed.

Start actions on transitions, keep loops running between frames, and blend with the previous action for roughly 60–100 ms. A short takeoff blend keeps the wind-up visible. The transition from takeoff to airborne belongs to the jump controller. Contact with a landing surface starts the landing clip. A future glide can add a distinct flight pose on the same wing controls and use the same controller-owned world transform.

## Authoring and verification

Run `blender -b -noaudio --python-exit-code 1 --python art/build_dragon.py` in the repository root. The output is `public/game/dragon.glb`. Rebuild the scenery independently when only the environment changes.

Walking uses a two-segment inverse-kinematics solve in Blender. During stance, the ankle moves back at constant speed and stays at contact height. During swing, the ankle rises and returns to the next contact. The authoring script checks loop closure before export. Its final check reads the GLB to verify clip durations, required joints and the absence of animated scene-root channels.

To review a changed rig, re-import the **exported** GLB, inspect both gait contacts and both passing poses, and compare takeoff, jump and compressed landing from the gameplay view. In the web viewer, play all clips through a Three.js AnimationMixer, check for unresolved tracks, and check the contact foot against the ground while traveling.
