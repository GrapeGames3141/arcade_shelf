# Chimera Counter

Source: `chimera-counter.html`. Customers give an order as a list of traits; the player builds a creature from a head,
body, legs and back piece.

- Parts and their trait tags are the `PARTS` table. `t` tags are plainly true, `m` tags are arguable: a "must have"
  line accepts either, a "must not have" line only fails on `t`. Keep that leniency when adding parts.
- Art is packed from the shared asset library at `F:\game assets` by `python tools/pack_art.py`: four 4x4 part
  atlases, the customer portraits, the backdrop, and `art/anchors.js` (where parts join, measured from each
  silhouette). Part sheets come from library jobs `ga-289` to `ga-292`; nudge a bad join in the tool's `TWEAK` table.
- `chimera-counter.html?test` exposes `window.__chimera` (state, `makeOrder`, `allCombos`, `test`, `serve`).
