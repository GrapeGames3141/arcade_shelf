# Marrowdeep: where it stands

Originally published on The Arcade Shelf on 2026-12-23. This update follows the owner's playtest feedback.

Changed the same day after the owner's notes:

- The first build crashed the browser's graphics on their Windows PC. Fixed, and it opens there (see Findings in `AGENTS.md`).
- The small creatures were too hard to hit. They are still fast; pistol and shotgun shots now find near misses, and there is an Aim help setting.
- The first boss, the Stitcher: more ammunition, longer openings, more damage per hit on the knot. The guns are unchanged.
- The Gardener's roots now give a longer warning, show their reach with a floor ring, deal less damage, and reward running away.
- Bosses 2 to 5 got the same kinds of help, measured so that the last two stay the hardest (`HELP` in `parts/47-boss.js`). A bug that froze the last boss against the lander is fixed.
- Decided: no new or redesigned guns for now.

| Part | State |
|---|---|
| Five levels, five bosses, five guns, upgrades, ending | done; the test player finishes every level on every difficulty |
| Real page: menus, saving, continue, pause, death, level change | tested with real mouse and keys |
| Six phone and tablet sizes | tested with real multi-touch |
| Sound | every sound recorded and measured; nobody has listened to it yet |
| Speed on a real graphics card | not measured; the pause screen shows the frame rate |
