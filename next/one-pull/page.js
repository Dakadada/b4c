import { initPage, webglAvailable } from '../shared/page.js';
import { BEADS, BEADS_BY_ID, SLOT_COUNT } from '../shared/beads.js';
import { setDesign, setSlot, fillEmpty, replaceAll, clear, undo, canUndo, lastNote, filledCount, getState, subscribe } from '../shared/store.js';
import { currentTheme, nextTheme, setTheme, themeById } from '../shared/themes.js';
import { decode } from '../shared/share.js';
import { initScroll } from './scroll.js';

// The page opens with the first six beads strung; the visitor takes it from there.
const all = (theme) => Array.from({ length: SLOT_COUNT }, (_, i) => theme.beads[i % theme.beads.length]);
setDesign(all(currentTheme()).map((id, i) => (i < 6 ? id : null)));

initPage();

// A shared link opens on its own bracelet. The code then leaves the address, so a reload
// keeps whatever the visitor does with it.
const query = new URLSearchParams(location.search);
const shared = decode(query.get('d'));
if (shared) {
  replaceAll(shared);
  query.delete('d');
  history.replaceState(null, '', `${location.pathname}${query.size ? `?${query}` : ''}${location.hash}`);
}
initScroll();

const $ = (id) => document.getElementById(id);
const hero = $('top');
const go = $('go');
const back = $('back');
const finish = () => fillEmpty(currentTheme().beads);
const whole = () => filledCount() === SLOT_COUNT;

// One gold button does the next useful thing; the quiet one takes the last thing back.
go.addEventListener('click', () => { if (whole()) $('order').scrollIntoView(); else finish(); });
back.addEventListener('click', () => { if (whole() && !lastNote()) clear(); else takeBack(); });
$('order-finish').addEventListener('click', finish);

// ── Ink ──────────────────────────────────────────────────────────────────────
// One bead on the table is full of ink. On the bracelet it changes every bead, and the page,
// to the next theme. Undo brings back both the beads and the colours.
let table = null;
let tally = null;
function dye(theme, change, slot) {
  setTheme(theme.id);
  if (table) table.dye(theme, nextTheme(), change, slot); else change();
  tally?.setAccent(theme.accent);
  showInk();
}
function pourInk(slot) {
  const from = currentTheme().id;
  const to = nextTheme();
  dye(to, () => replaceAll(getState().slots.map((id, i) => id && all(to)[i]), { theme: from }), slot);
}
function takeBack() {
  const note = lastNote();
  if (note) dye(themeById(note.theme), undo); else undo();
}

// The same beads as buttons, for the keyboard, screen readers, and browsers without 3D.
BEADS.forEach((bead) => {
  const button = document.createElement('button');
  button.type = 'button';
  const swatch = document.createElement('span');
  swatch.className = 'mb';
  swatch.style.setProperty('--c', bead.color);
  swatch.dataset.cat = bead.category;
  button.append(swatch, bead.name);
  button.addEventListener('click', () => {
    const slot = getState().slots.indexOf(null);
    if (slot === -1) { $('say').textContent = 'All eighteen beads are on. Start over to change them.'; return; }
    setSlot(slot, bead.id);
    $('say').textContent = `${bead.name} added. ${filledCount()} of ${SLOT_COUNT}.`;
  });
  $('tray').append(button);
});

const inkButton = document.createElement('button');
inkButton.type = 'button';
inkButton.className = 'ink';
inkButton.addEventListener('click', () => { pourInk(0); $('say').textContent = `Every bead changed to ${currentTheme().name}.`; });
$('tray').append(inkButton);
function showInk() {
  const swatch = document.createElement('span');
  swatch.className = 'mb';
  swatch.style.setProperty('--c', nextTheme().drop);
  inkButton.replaceChildren(swatch, `${nextTheme().name} ink`);
  inkButton.setAttribute('aria-label', `${nextTheme().name} ink. Changes every bead and the page's colors.`);
}
showInk();

subscribe(() => {
  const left = SLOT_COUNT - filledCount();
  go.textContent = left ? 'Finish it for me' : 'Order both for $4.99';
  back.textContent = left || lastNote() ? 'Undo' : 'Start over';
  back.classList.toggle('on', !left || canUndo());
  $('order-left').hidden = !left;
  $('order-left-count').textContent = `${left} ${left === 1 ? 'bead' : 'beads'} to go.`;
});

function onWhole(on) {
  hero.classList.toggle('whole', on);
  $('say').textContent = on ? $('pair-line').textContent : '';
}

// No WebGL, or the 3D library failed to load: two CSS bracelets and the bead buttons.
function flat() {
  document.documentElement.classList.add('no-webgl');
  subscribe(() => onWhole(whole()));
}

if (webglAvailable()) {
  Promise.all([import('../table/scene.js'), import('../shared/ledger.js')]).then(async ([scene, ledger]) => {
    table = await scene.initTable({
      theme: currentTheme(),
      next: nextTheme(),
      onInk: pourInk,
      topClear: hero.querySelector('.bar'),
      canvas: $('stage'),
      soundButton: $('sound'),
      keepClear: (on) => (on ? [$('pair-line'), go, back] : [go, back]),
      onWhole,
    });
    if (query.has('debug')) window.table = table;
    // The tally ends with one more bracelet: the visitor's own design, as number 651.
    tally = ledger.initLedger($('ledger'), { motion: 'draw', envFloor: 0x1c1d21, floorOpacity: 0.6, yours: { label: $('ledger-yours') } });
    tally.setAccent(currentTheme().accent);
    subscribe((state) => tally.setYours(state.slots.map((id) => BEADS_BY_ID[id]?.color)));
  }).catch((error) => { console.error(error); flat(); });
} else {
  flat();
}
