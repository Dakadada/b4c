# Brace4Change — main site

`/index.html` at the repository root is the main page. Its code is here:

- `one-pull/` — the page's stylesheet, page script, and scroll moments. `scene.js` here is the earlier pull-the-cord hero; nothing loads it now.
- `table/` — the hero: `scene.js` (the bead table, dragging, one bracelet becoming two), `world.js` (bead physics, the ring, sound), `word.js` (ONE melting into TWO), `fine.js` (materials, light, cloth). Add `?debug` to the address to reach the scene as `window.table`.
- `shared/` — bead catalog, the design store (undo, and the design saved in the visitor's browser), order summary, the 650-ring ledger, the team roster, and the small 3D kit both variants use.
- `bead-box/` — an alternate design, kept ready to swap in. Open `next/bead-box/index.html` to see it; it is not linked from the site.
  To make it the main page, copy that file to the root `index.html` and prefix its `style.css`, `page.js`, `team.html` and `legal.html` paths the way the current root page does.
- `/404.html` is served by Vercel at any missing address. `/assets/share.jpg` is the link-preview picture, a 1200×630 capture of this page's own hero with the bracelet finished.
- `tests/` — `npm test --prefix next` (store, order summary, and source contracts for the three root pages).

No build step. three.js loads from jsDelivr through the import map in `index.html`. Without WebGL the page falls back to CSS bracelets and still takes orders.

## Ink, design links, and the other pages

- `shared/themes.js` holds the five themes' beads and 3D colours; `one-pull/themes.css` holds their page colours under the same ids. One bead on the table is full of ink (`table/scene.js`); on the bracelet it changes every bead and the page to the next theme. `table/ink.js` is the dye that spreads through the cloth.
- `shared/share.js` turns a bracelet into an 18-letter code. The order DM links to `bracelet.html?d=CODE&q=QUANTITY`, the sheet the team strings from (`shared/sheet.js`). `index.html?d=CODE` opens the same bracelet on the bead table. Never reorder the letters: links already sent depend on them.
- `team.html` puts the nine team beads on the velvet (`table/team-scene.js`). `table/stills.js` makes still pictures of beads for the roster and the stringing sheet.
- `deliveries.html` pairs each delivery with its Instagram post. To add one, copy a `gave` section and change the number, words, date, and post code.
