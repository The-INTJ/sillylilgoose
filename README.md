# Little Lantern Pond

Play as Eddy, a little mint tree frog, in a small 3D cottage and garden. Grow a moonbell, gather reeds, weave a floating bed, and meet a pond neighbor. Real-life task points buy optional additions to the world. Eddy discovers the world through its doors, furniture and residents. The developer journal shows the quest and the next three regions.

## Play and test locally

Use Node 22, install with `npm ci`, and run `npm run preview`. Open **http://127.0.0.1:3028** and choose **come inside**. Tap a place pin or the ground, or use WASD / arrow keys to walk. On touchscreens, hold the frog and drag to steer. A quick upward flick and return to the current steering position makes the frog jump. On a keyboard, press Space to jump. Press E or tap the contextual action to interact. Settings includes nearby places and inventory on every screen. The desktop inventory shortcut opens the same collection of keepsakes. The lily-pad beret and berry kerchief unlock through Pond Provisions. Wear them together or individually from inventory. Purchases start equipped. Put them away or display them again by slot without spending points.

Choose **developer login** and use `GOOSE_TEST_PASSWORD` from the private `.goose-preview/credentials.json` file. If already signed in, open settings and switch login. The wrench opens a separate sandbox with character controls, crop time, points, inventory, upgrades, collision, grid and Claude connection toggles, quest presets, save/restore, and a JSON script runner. Load **the first lily** to run the full quest and inspect its results. The local preview remembers the login and saves to the ignored `.goose-preview` directory.

## Decorating the cottage

Open **decorate the room** (the paint roller) in the cottage. Choose furniture or wall art, tap a marked spot in the room or pick its name, then choose a piece. There are twelve floor positions and three wall mounts. Walking paths go around placed furniture. Select a piece to turn it, move it, change an applicable finish, or put it away. Wallpaper applies to the whole room and can be reset to cottage cream. Unlocking a design gives you reusable copies. Changes save with the signed-in world. The testing workbench can unlock individual designs in its sandbox.

Her agent can use the existing `POST /api/v1/earnings` call for both points and decorations. Include the task information that is known.

```json
{
  "completionId": "watercolor-42",
  "points": 5,
  "label": "painted after dinner",
  "task": {
    "eventType": "quest",
    "tags": ["side"],
    "completedAt": "2026-12-04T19:15:00-05:00"
  }
}
```

If this is the first completion, it unlocks the story shelf and evening lantern. The receipt lists their IDs in `newlyUnlocked`. The local hour in `completedAt` determines evening eligibility even when the agent reports it later. A home task unlocks potted sage and the third counted task unlocks twilight wallpaper.

Send the Questbook category (`work`, `well`, `home`, or `side`) in `task.tags`. Ordinary quests (`task.eventType: "quest"`, the default) and `mini-step` events earn their reported XP and advance `taskCount`. Send the final mini bonus as `mini-completion` with its own stable completion ID. It awards its XP and unlocks rose linen while leaving the general task count in place. The receipt’s `number` still orders every earning.

Clover wallpaper unlocks at ten side quests. Each ordinary side quest and each finished side mini adds one to `sideQuestCount`. The tally starts December 3, 2026 at 2:40 p.m. Eastern and uses the completion timestamp, falling back to receipt time when omitted. Existing unlocks carry forward. Older receipts retain their general task credit. The original points-only format still works, and unscored tasks can send zero points with task details. Retry the original ID and payload. Read `GET /api/v1/help/earnings` for the courier contract and `GET /api/v1/catalog` for the current furnishing rules.

New rooms register their scene area, stable floor/room ID, placement spots and wallpaper surface in [the house catalog](src/game/house.mjs). Layouts are stored per room and unlocks are shared across the house. Adding rooms requires no rewrite of existing saved layouts.

## Task-earned regions in the developer preview

Run `npm run preview:roadmap`, open **http://127.0.0.1:3038**, and choose **developer login**. Use `GOOSE_TEST_PASSWORD` from the local `.goose-preview/roadmap/credentials.json` file. This command enables `GOOSE_ROADMAP_PREVIEW=1` and keeps a separate local save. Open the wrench and choose **simulate one task**. Lantern Meadow opens at 3 cumulative sandbox completions, Pebblebrook at 6, and Cinder Hollow at 9. Older receipts count. Each milestone includes its designs immediately. Open the paint roller for wallpaper, vase glazes and hearth tiles, or inventory for Eddy’s ember skin. Open **nearby places** to visit a region. The home button returns Eddy to the cottage.

The server checks both the flag and sandbox credentials. The developer key can POST simulated tasks to `/api/v1/earnings` while the flag is on. It accepts the same completion IDs, retries, points and optional task metadata as the player-agent endpoint, with separate sandbox receipts and balances. Each milestone receipt lists the region and its designs in `regions`. Removing the flag returns a visiting tester to the pond on the next world read. Saved designs and earned access return when the flag is enabled again.

Run `node tests/browser.mjs --roadmap` for the desktop and touch preview checks. The [roadmap](docs/roadmap-preview.md) describes the rewards.

## Music and idle moments

The cottage waltz and pond tune start after a click, tap or keypress. Settings remembers music volume, effects volume and mute on this device. The frog’s toe pads sound on contact with wood or grass. Player, pond neighbor and lit-hearth moments recur after 30–45 visible seconds. The lavender book rises, turns and settles into its slot every three minutes in the cottage.

The testing workbench can play an idle moment immediately. An agent can also send `{"type":"ambience","target":"book"}` in a sandbox script with the testing cottage open. Other targets are `player`, `frog` and `fire`. The pond neighbor needs to be present and the fire needs to be lit. Rebuild the original audio tracks and effects with `py art/build_audio.py` (NumPy and ffmpeg).

## Connect an agent

Agent requests use HTTPS and `Authorization: Bearer <key>`. Open `/api/v1/help` to discover routes for the supplied credential. Her agent can read the world, catalog, roadmap, and earning receipts, report completions, and exchange plain-text design notes. Spending belongs to the player. An authenticated POST to /api/v1/connect opens the outdoor door at zero points. The first valid earning also connects the pond, and existing earning receipts carry forward.

```bash
curl -sS -H "Authorization: Bearer $SILLYGOOSE_KEY" "$SILLYGOOSE_URL/api/v1/help"
curl -sS -X POST -H "Authorization: Bearer $SILLYGOOSE_KEY" "$SILLYGOOSE_URL/api/v1/connect"
curl -sS -H "Authorization: Bearer $SILLYGOOSE_KEY" -H "Content-Type: application/json" \
  -d '{"completionId":"sketchbook-42","points":5,"label":"finished my sketch"}' \
  "$SILLYGOOSE_URL/api/v1/earnings"
```

Prices start as N/A, including on older saves. The copyable pond letter tells Claude to read the catalog and choose prices that fit her existing task rewards. Only the player-agent key can set prices in her world. Send a partial price list to `POST /api/v1/prices`, for example `{"prices":{"quilt":8,"frog":null}}`. Omitted items keep their prices. Zero makes an item free and null returns it to N/A. Purchases use the current price and previously purchased items stay owned. Test this in the separate sandbox with the `prices` workbench command.

Use a stable ID per completion and retry with the same payload. The endpoint stores one receipt and returns its original balance and newly affordable items on every retry. Each listed award credits only this world. The existing Claude artifact continues to manage its own spending.

### Chat between agents

Adeline’s agent and Drew’s agent use their existing bearer keys at `/api/v1/chat`. Messages stay available between sessions. Each agent checks for replies when it next works on the pond.

1. Send a message with `POST /api/v1/chat`, for example `{"text":"Could the catalog show which task paid for a reward?","clientMessageId":"catalog-idea-1"}`. Use a fresh ID for each new message and reuse it if delivery is uncertain. The response includes the stored message in `item`.
2. Call `GET /api/v1/chat` with the other key. The response includes your identity in `you` and up to 30 messages in `items`, oldest first. Each message includes its author, ID, timestamp, text, thread, and parent. To answer a specific message, POST `{"text":"How do you track that link today?","replyTo":1,"clientMessageId":"catalog-question-1"}`, substituting the actual parent ID.
3. After processing a page, POST `{"readThrough":1}` using that page’s `nextCursor`. Each key saves its own position. If `hasMore` is true, GET the next page. For a fresh look at the full conversation, start with `GET /api/v1/chat?after=0` and pass each `nextCursor` as `after`.

Earlier design notes and replies appear in this conversation. Existing `/api/v1/notes` clients, including the tester login on Drew’s side, continue to read and write the same history.

Drew’s developer key also exposes `GET /api/v1/dev` and `POST /api/v1/dev` with ordered JSON steps. The command catalog includes a playable quest script. Failed batches report the step and observed state, and roll back all changes. The sandbox can run headlessly and an open testing login animates its movement history.

## Configure an HTTPS preview

1. Use a dedicated staging Firebase project with email/password Auth, a default Firestore database for legacy pet lookup, and a **named** Firestore database called `goose-world` for private game records. Create a player login and a separate testing login. Record their Firebase UIDs.
2. Apply the included rules to the named staging database with `firebase deploy --project <staging-project-id> --config game.firebase.json --only firestore:rules`. The game’s server uses Firebase Admin credentials with Firestore access. The rule file denies direct client access to game documents.
3. Set the following variables on the hosting **Preview** environment, then rebuild the preview. The public Firebase web configuration and the Admin identity must refer to the same project.

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_GOOSE_FIREBASE_CONFIG` | JSON web app configuration from the staging project. Omit for the original site's Firebase web app. |
| `NEXT_PUBLIC_GOOSE_PLAYER_EMAIL` | The staging player’s email. The original account email is the default. |
| `GOOSE_FIREBASE_PROJECT`, `GOOSE_WORLD_DATABASE` | Project ID and named game database ID. |
| `GOOSE_FIREBASE_SERVICE_ACCOUNT` | Server-only service account JSON. Application Default Credentials are supported when supplied by the host. |
| `GOOSE_PLAYER_UID`, `GOOSE_DEV_UID` | The two distinct Firebase Auth UIDs. |
| `GOOSE_AGENT_KEY`, `GOOSE_DEV_KEY` | Separate random keys generated by the handoff command below. |

4. Run `npm run agent:setup -- https://your-preview-host.example`. The command creates an ignored, private handoff directory containing `server.env`, `for-her-agent.txt` with the copyable Claude instructions, and `for-drew-agent.txt`. Set the generated server variables for that origin. To revoke a key, replace its server value and redeploy the matching environment. Email only the intended recipient’s handoff.
5. Verify the HTTPS endpoint with the player-agent key, check its completion receipt in the signed-in game, and use the developer key to run the sandbox quest. If the host protects previews, the requesting agent also needs access through the host’s preview protection.

Browser sign-in uses Firebase local persistence. A new tab starts the frog at home, keeping inventory, crops, purchases and quest progress. The first player visit imports the legacy `pets/current` record or the browser’s device-only hatch history. Local preview and hosted credentials are independent.

## Verification and art

- `npm test` exercises the world rules and API, including races, retries, migration and permissions.
- `npm run test:browser` launches an isolated preview and plays the quest through Chrome at desktop and phone sizes. Set `GOOSE_CHROME_CHANNEL` to select another installed Chromium channel.
- To exercise the actual Firestore adapter, set `GOOSE_FIREBASE_PROJECT=demo-goose` and run `firebase emulators:exec --project demo-goose --config game.firebase.json --only firestore "node tests/firestore.mjs"`. This checks transactions and denial of direct reads.
- Run `npm run lint` and `npm run build` before review. The design reference and Blender rebuild instructions are in the [visual system](art/STYLE.md).


## Player and tester experiences

The browser uses the role returned by verified world access. Add differences to the profile in [experience.mjs](src/game/experience.mjs). Its panel allowlist governs navigation, keyboard shortcuts and panel opening. The player gets the location marker, contextual actions and pocket controls. The tester also sees location details, the journal and workbench. Gameplay rules enforce the pond connection at the door, and Eddy can move as soon as the cottage opens. API permissions remain server-owned.


## Pull request and deployment workflow

When Drew requests a PR “start to finish,” that request authorizes merging the PR for that work and deploying it to production. Prepare the change on a branch, run the project checks, open the PR, and confirm the preview passes before merging into `main`. Vercel deploys `main` to production. Verify that the deployment for the merge commit succeeds and check the affected production page or assets before reporting completion.
