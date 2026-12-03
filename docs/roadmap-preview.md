# Task-earned places and designs

Little Lantern Pond keeps track of what she earned while she was away. Each milestone opens a place and adds its designs to the studio or wardrobe immediately. She can decorate, wander, or come back another day. The next milestone depends only on reported tasks.

| Sandbox tasks | Place | What she can enjoy |
| --- | --- | --- |
| 3 | Lantern Meadow | Lanterns glow among the flowers while moths circle. Mothwing wallpaper is available in the cottage studio. |
| 6 | Pebblebrook | Lily pads bob beside a working kiln. A potter lifts a fresh vase. The studio gains a reusable brookside vase with porcelain, celadon and blueberry finishes. |
| 9 | Cinder Hollow | An emberling warms itself by the hearth. Inventory gains an ember skin for Eddy, and the studio offers apricot and juniper hearth tiles. |

These are preview thresholds for tuning. Each distinct completion counts once, including earlier receipts and valid zero-point tasks. The First Lily keeps its quest and resident frog. Its completion is independent of the region milestones. Choosing a design, greeting a resident, or visiting a place never spends points or advances the next milestone.

## Try the preview

Start the server with `GOOSE_ROADMAP_PREVIEW=1` and use developer login. In the testing workbench, choose **simulate one task** to record a sandbox receipt. The journal lists each milestone, and **nearby places** offers immediate travel to every earned region. In the pond, the meadow and brook gates also lead to their regions. Use the home button in any region to return directly to the cottage.

The paint roller opens the studio. Try wallpaper or choose a floor spot and place a vase, then select its glaze. Choose a hearth tile finish at the top of the studio. In inventory, switch Eddy between mint and ember. Designs can be changed, removed and reapplied. A new receipt preserves current choices.

Sandbox access requires both the server flag and a verified developer or tester credential. The sandbox uses its own earnings ledger. The workbench and the developer API use the same completion transaction and stable-ID retry behavior. A milestone receipt includes the region and its designs together. Disabling the flag closes travel, hides the designs and returns a tester in a preview region to the pond. Re-enabling it restores their choices and earned access.
