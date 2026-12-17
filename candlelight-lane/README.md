# Candlelight Lane

Open a little door, make a village and take a choir down the lane. This is a static game made with HTML, CSS, native JavaScript modules, original SVG and canvas artwork, and synthesized Web Audio. It uses no dependencies, external assets, analytics, ads or accounts.

## Play locally

- On this desktop, open `dist/Candlelight-Lane.html` in a current browser for the self-contained preview. It embeds the same modules using an import map. No installation or server is needed.
- For the modular source, serve this directory over localhost. For example, with Python 3 installed, run `python -m http.server 8124 --bind 127.0.0.1` and visit [the named source page](http://127.0.0.1:8124/candlelight-lane.html). Use Ctrl+C to stop that server. Browsers often block module imports from a double-clicked source page.
- The standalone hosting folder is `dist/site/`. Its `index.html` is byte-identical to `candlelight-lane.html` in this arcade repository. It uses only the sibling `css/` and `js/` directories. To make a fresh upload folder by hand, copy those two directories and the named HTML file, renaming that one file to `index.html`. No build step is required.
- Optionally run `node tests/preview.mjs` with Node 24 from the game directory to refresh both local exports after changing source. This helper is for convenience and is never loaded by the game.

## Save a family village

Progress stays in the current browser and origin under `candlelight-lane-v1`. Preview files, different local ports, devices and deployed sites can have separate storage. File URL storage varies by browser. In private browsing, saves can disappear when the session ends. Use **Parent corner → Export save** to keep a copy and **Import save** to transfer it. **Start over** asks for confirmation. The little sum encourages an adult to help. Anyone who can answer it can open the panel.

The card signature stays in the current page until you leave the finale. It appears in the downloaded picture and is excluded from saves. The game sends no data. The hosted version loads only its own static files. There are no background connections or remote audio files.

## Controls and test dates

- Open **Settings → Test dates**, choose a date and press **Done**. Try December 1, 7, 13, 19 and 24, then a day in July. The override persists until switched off. Date changes preserve what you earned, so export progress before testing with a fresh save.
- December uses the local day, capped at 24. A missed door is always available once its date has passed. Outside December, continue with the first unopened door. Progress carries across seasons until reset.
- Six doors form a district. The four Sunday candles follow the four Sundays directly before Christmas in December, including late November Sundays. The decorations arrive automatically, including any you missed. In practice, candles and carols follow the latest door opened.
- Tap a tray item or drag it upward to the tabletop. Drag a placed miniature, or focus it and press arrow keys. Snap changes the movement step. Each rotation turns 15 degrees. **Put back** returns a piece to the tray. With the town tree in place, add the star to set it above the tree. **Zoom in** helps on phones. Use **Neighbors** for full-size portraits and stories.
- **Decorating** — Tap a garland, wreath, bunting, string of lights or ornament, then tap a highlighted building or tree. You can also drag the decoration onto it. For keyboard play press Enter on the tray item, Tab to a highlighted piece and press Enter. Escape cancels. Choose a decoration again to move it or use **Put back**. Cocoa and cookies share a little table at a building. The star fits a tree.
- Decorations travel with their building or tree and return to the tray when it is put back. Older villages keep all earned decorations. Loose ones return to the tray, and a star already snapped to the town tree stays there.
- Tap a house, then **Sing here**, or choose a destination in **Carols**. A starter chapel is available before your first building. Change the mode, melody and choir before singing. Additional singers provide harmonies and extra lanes. Use D, F, J, K or Space, or tap the matching shapes. Space also hits the nearest note when the play area has focus. The song always finishes. Scores keep the best star count per house.
- Four familiar tunes start in the songbook. Each district adds a featured song, and December 24 adds “We Wish You a Merry Christmas”. The nine short arrangements use traditional public-domain melodies and opening lyrics. Every note is synthesized. **Just listen** and **Sing along** complete automatically and still earn a star and gifts.
- Open door 24 for the finale, or replay it from the calendar. **Photo mode** saves the current village. **Save keepsake** saves the whole Christmas Eve gathering as a signed card.

## Hosting after approval

For a standalone GitHub Pages site, put the contents of the upload folder in the root of a dedicated Pages repository or its configured publishing folder, then select that branch and folder in Pages settings. For Netlify, drop the folder containing `index.html` into the manual deploy area. With a repository deployment, use that folder as the publish directory and leave the build command empty. Keep paths and filename case intact. Check relative assets at the published path. The shared arcade has its own release process. Publishing is a separate action after local testing and approval.

## Extend the game

- **Pieces** live in `js/pieces.js`. Each catalog row has a stable ID, display name, width, description, story, painter, resident ID and placement coordinates. The array index plus one is the door. Keep existing IDs for old saves. A painter returns SVG markup in a 200 × 180 coordinate space, with the base near y=165. Use `ink.js` primitives and draw extra window details for higher star levels. Set the house list for destinations. For additions beyond 24, prefer the extras collection and grant its ID as a reward. The calendar is intentionally 24 days.
- **Characters** live in `js/characters.js`. Add a named neighbor or creature row, supply alt text and a short bio, and follow [CHARACTERS.md](CHARACTERS.md). Draw at the shared foot origin. Assign a resident to a piece or add singers to the unlocked set in `choir.js` and rewards in `caroling.js`. Update `audio.js` for an animal voice.
- **Carols** live in `js/carols.js`. Use your own melody or public-domain source material. A row contains title, unlock tier, beats per minute and phrase pairs. Tier zero means a starter. Tiers 1–4 are districts and 5 is Christmas Eve. Each token is a natural pitch A–G, octave 3–6, and optional dashes. Each dash adds one beat. Match each pitch to one space-separated lyric token. A middle dot joins adjacent syllables and a tilde extends a syllable.

```js
['Winter Bells', 1, 110, [
  ['C4 D4 E4- G4---', 'Win· ter bells ring!'],
  ['G4 E4 D4 C4--', 'Soft and low ~']
]]
```

Update the song index limit in `save.js` for a longer book and keep the finale song reference in `finale.js` accurate. Run `node tests/calendar.mjs`, `node tests/content.mjs` and `node tests/decorations.mjs`, then follow [TESTING.md](TESTING.md).
