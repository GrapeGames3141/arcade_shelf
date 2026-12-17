# Class Act (`classact`)

Classroom simulation. One self-contained file: Canvas 2D drawn in a 1280x720 view (scaled to fit, sides crop on narrow screens), DOM overlays for the HUD, planner and reports, and synthesized WebAudio with stereo panning. No external files. Edit `classact.html` directly.

## How it plays
- A year is `WEEKS` (5) weeks of `DAYS` (3) days. A day has four periods of `PERIOD` (45) seconds, with recess after period 2 (+34 focus, +15 with beanbags).
- Kids learn only while the teacher faces the board (`S.T.facing === 'board'`), scaled by focus (`k.eng`), smarts, a liked subject, the method, supplies and diminishing returns. A kid with a tell (`daydream`, `sleep`, `doodle`, below 42 focus) learns at 20%.
- Facing the board, the class is hidden under a haze and drawn from each kid's last-seen pose (`k.seen`). Mischief acts (`ACTS`) play a panned sound and draw a jittered ripple. They distract neighbours (`k.dis`) and can only start often while the teacher's back is turned.
- Turning takes 0.24 s. Once turned, each acting kid gets a reaction time (`react()`, shorter each week) before they hide. Clicking them before that catches them: a warning, less mischief and +5 focus for everyone. Three warnings sends them to the office for the day. Clicking an innocent kid within 3.5 s of turning is a false accusation. Clicking a kid with a tell calls on them (+38 focus).
- Methods: Lecture, Hands-on (focus rises, more mischief), Review (kids behind the class average learn 2.4x). Supplies in `ITEMS`. Seats near the board misbehave less, and adjacent friends whisper more.
- The weekly test grades each subject: class average against `target(week)` (scaled for more than four subjects), with one letter off when more than two kids are under half the target. A GPA under 0.75 is a strike, and two strikes ends the year.
- Balance check: a headless bot with human-like delays scores mostly B grades, and one that never turns around fails by week 2. Re-run something similar after changing rates or targets.

## Test hooks
- `window.CA` exposes `S`, `newGame`, `startDay`, `update(dt)`, `draw`, `turn`, `clickKid`, `catchKid`, `callOn`, `poseOf`, `seatXY`, `kidAt`, `target`, `avgKnow`, `weeklyTest`, `endDay`, `showPlanner`, `stageShot`. `?seed=N` fixes the class.
- `?shot` stages the lobby card frame (HUD hidden, time frozen: the teacher points at a kid caught with a paper plane, while others whisper, daydream, sleep, doodle and pull faces) and sets `window.PC_READY`. Capture at 800x560 with device scale 1, save as `assets/arcade/classact.webp`, and update the card's `?v=` hash.
- Saves: `classact-save` (start of each day), `classact-best`, `classact-mute` in localStorage.
