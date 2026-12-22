import assert from 'node:assert/strict';

// Minimal DOM: enough for the store and the order form, no browser needed.
class Element {
  constructor() { this.handlers = {}; this.value = ''; this.textContent = ''; this.checked = false; this.hidden = false; this.open = false; this.style = {}; }
  addEventListener(type, fn) { this.handlers[type] = fn; }
  appendChild(el) { return el; }
  select() {}
  setSelectionRange() {}
  remove() {}
  async fire(type) { const event = { prevented: false, preventDefault() { this.prevented = true; } }; await this.handlers[type]?.(event); return event; }
}
const ids = ['order-qty', 'order-name', 'order-note-toggle', 'order-note', 'order-note-field', 'order-summary', 'order-total', 'order-details', 'btn-copy', 'btn-copy-label', 'btn-dm', 'qty-minus', 'qty-plus', 'copy-status'];
const el = Object.fromEntries(ids.map((id) => [id, new Element()]));
el['order-qty'].value = '1';
const noteEvents = [];
class FakeStorage {
  data = {};
  getItem(key) { return this.data[key] ?? null; }
  setItem(key, value) { this.data[key] = String(value); }
}
for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(globalThis, name, { value: new FakeStorage(), configurable: true, writable: true });
let copyWorks = true;
let lastCopied = '';
globalThis.document = {
  getElementById: (id) => el[id],
  createElement: () => (globalThis.made = new Element()),
  body: new Element(),
  execCommand: () => { if (copyWorks) lastCopied = globalThis.made.value; return copyWorks; },
  dispatchEvent: (event) => noteEvents.push(event.detail),
};
Object.defineProperty(globalThis, 'navigator', { value: { clipboard: { writeText: async (text) => { globalThis.copied = text; } } }, configurable: true });

const { BEADS, CATEGORIES, SLOT_COUNT, DEFAULT_DESIGN } = await import('../shared/beads.js');
const store = await import('../shared/store.js');
const { initOrder, INSTAGRAM_HANDLE } = await import('../shared/order.js');

// ── Catalog ──────────────────────────────────────────────────────────────────
assert.equal(BEADS.length, 24);
assert.equal(CATEGORIES.length, 4);
CATEGORIES.forEach((category) => assert.equal(BEADS.filter((bead) => bead.category === category.id).length, 6));
assert.equal(new Set(BEADS.map((bead) => bead.id)).size, 24);
assert.equal(SLOT_COUNT, 18);
assert.equal(DEFAULT_DESIGN.length, 18);

// ── Design store ─────────────────────────────────────────────────────────────
const events = [];
store.subscribe((state, event) => events.push(event.type));
assert.deepEqual(events, ['init']);
assert.deepEqual(store.getState().slots, DEFAULT_DESIGN);
store.place('garnet');
assert.equal(store.getState().slots[0], 'garnet');
assert.equal(store.getState().cursor, 1, 'placing advances to the next slot');
store.setCursor(17);
store.place('fern');
assert.equal(store.getState().slots[17], 'fern');
assert.equal(store.getState().cursor, 0, 'the cursor wraps around the bracelet');
store.stepCursor(-1);
assert.equal(store.getState().cursor, 17, 'stepping back from the first slot wraps');
store.clear();
assert.equal(store.filledCount(), 0);
assert.equal(store.getState().cursor, 0);
store.shuffle();
assert.equal(store.getState().slots.length, 18);
assert.ok(store.getState().slots.every((id) => BEADS.some((bead) => bead.id === id)));
store.setDesign(Array(18).fill('peacock'));
assert.ok(store.getState().slots.every((id) => id === 'peacock'));
assert.ok(events.includes('place') && events.includes('cursor') && events.includes('reset'));

// ── Undo and the saved design ────────────────────────────────────────────────
const saved = () => JSON.parse(localStorage.getItem('b4c-design'));
store.place('gold');
assert.equal(saved()[0], 'gold', 'every change is saved');
store.clear();
assert.equal(store.filledCount(), 0);
store.undo();
assert.equal(store.filledCount(), 18, 'undo brings a cleared design back');
assert.equal(store.getState().cursor, 1);
store.undo();
assert.equal(store.getState().slots[0], 'peacock', 'undo takes back one bead');
assert.equal(store.getState().cursor, 0);
assert.equal(events.at(-1), 'place', 'undoing one bead redraws one bead');
assert.deepEqual(saved(), store.getState().slots, 'undo is saved too');
while (store.canUndo()) store.undo();
store.undo();
assert.equal(store.canUndo(), false, 'undo with no history does nothing');
const untouched = store.getState().slots[0];
store.setSlot(4, null);
assert.equal(store.filledCount(), 17);
store.setSlot(9, null);
store.fillEmpty(['gold', 'silver']);
assert.equal(store.getState().slots[4], 'gold');
assert.equal(store.getState().slots[9], 'silver', 'filling keeps the pattern in step with the slots');
assert.equal(store.getState().slots[0], untouched, 'filling leaves chosen beads alone');
store.undo();
assert.equal(store.filledCount(), 16, 'one undo takes back the whole fill');
store.undo(); store.undo();
assert.equal(store.filledCount(), 18);
const before = store.getState().slots.slice();
store.setSlot(2, null);
store.setSlot(7, 'ink', { join: true });
store.setSlot(2, 'chalk', { join: true });
store.undo();
assert.deepEqual(store.getState().slots, before, 'a bead moved in one gesture is one undo');
localStorage.setItem('b4c-design', JSON.stringify(Array(18).fill('fern')));
assert.equal(store.restoreDesign(), true);
assert.ok(store.getState().slots.every((id) => id === 'fern'), 'a saved design comes back');
for (const bad of ['not json', '[]', 'null', JSON.stringify(Array(18).fill('toString'))]) {
  localStorage.setItem('b4c-design', bad);
  assert.equal(store.restoreDesign(), false, `ignores a bad saved design: ${bad.slice(0, 20)}`);
}
assert.ok(store.getState().slots.every((id) => id === 'fern'));
store.setDesign(Array(18).fill('peacock'));

// ── Order summary ────────────────────────────────────────────────────────────
initOrder();
assert.equal(el['order-total'].textContent, '$4.99');
assert.equal(el['btn-dm'].href, `https://ig.me/m/${INSTAGRAM_HANDLE}`);
const { encode, decode, sheetLink } = await import('../shared/share.js');
const every = BEADS.map((bead) => bead.id);
assert.equal(encode(every), 'abcdefghijklmnopqrstuvwx', 'links already sent keep their meaning');
assert.deepEqual(decode(encode(every.slice(6))), every.slice(6), 'a code opens as the same bracelet');
assert.deepEqual(decode('a0' + '0'.repeat(16)), ['gold', ...Array(17).fill(null)]);
for (const bad of [null, '', 'abc', '0'.repeat(18), 'z'.repeat(18), 'a'.repeat(19)]) assert.equal(decode(bad), null, `${bad} is not a bracelet`);
assert.match(sheetLink(every.slice(0, 18), 3), /\/bracelet\.html\?d=abcdefghijklmnopqr&q=3$/);
assert.match(el['order-summary'].textContent, /bracelet\.html\?d=p{18}\n/, 'the order links to the design');
store.setCursor(0);
store.place('gold');
assert.match(el['order-summary'].textContent, /\?d=ap{17}\n/, 'the summary follows the design');
store.clear();
assert.match(el['order-summary'].textContent, /no beads yet/);
assert.ok(!el['order-summary'].textContent.includes('?d='));
store.setSlot(0, 'gold');
assert.match(el['order-summary'].textContent, /17 left for you to pick/);
store.undo();

el['order-qty'].value = '99';
await el['order-qty'].fire('change');
assert.equal(el['order-qty'].value, 10, 'quantity is capped at ten');
assert.equal(el['order-total'].textContent, '$49.90');
assert.match(el['order-summary'].textContent, /10 bracelets for me, 10 matching bracelets and 10 notes to give/);
el['order-qty'].value = '-2';
await el['order-qty'].fire('change');
assert.equal(el['order-total'].textContent, '$4.99');
await el['qty-plus'].fire('click');
assert.equal(el['order-total'].textContent, '$9.98');
await el['qty-minus'].fire('click');
await el['qty-minus'].fire('click');
assert.equal(el['order-total'].textContent, '$4.99', 'quantity never drops below one');
assert.match(el['order-summary'].textContent, /1 bracelet for me, 1 matching bracelet and 1 note to give\n/);

el['order-name'].value = '  Sam  ';
await el['order-name'].fire('input');
assert.match(el['order-summary'].textContent, /Name: Sam$/);
el['order-note'].value = 'You matter.';
await el['order-note'].fire('input');
assert.ok(!el['order-summary'].textContent.includes('You matter.'), 'note words stay out until the box is ticked');
assert.equal(el['order-note-field'].hidden, true);
el['order-note-toggle'].checked = true;
await el['order-note-toggle'].fire('change');
assert.equal(el['order-note-field'].hidden, false);
assert.ok(el['order-summary'].textContent.includes('Words for the note: “You matter.”'));
assert.equal(noteEvents.at(-1), 'You matter.', 'the note card on the page is told the words');

assert.deepEqual(JSON.parse(sessionStorage.getItem('b4c-order')), { name: '  Sam  ', qty: 1, addNote: true, note: 'You matter.' }, 'the form is kept for this tab');

await el['btn-copy'].fire('click');
assert.equal(lastCopied, el['order-summary'].textContent);
assert.match(el['btn-copy-label'].textContent, /Copied/);
lastCopied = '';
let tap = await el['btn-dm'].fire('click');
assert.equal(lastCopied, el['order-summary'].textContent, 'the main button copies the order');
assert.equal(tap.prevented, false, 'and lets its link open Instagram');
// The instant copy is refused but the async one works: copy first, open on the next tap.
copyWorks = false;
tap = await el['btn-dm'].fire('click');
assert.equal(tap.prevented, true);
assert.equal(globalThis.copied, el['order-summary'].textContent);
assert.match(el['copy-status'].textContent, /Tap the button again/);
assert.equal((await el['btn-dm'].fire('click')).prevented, false);
// Every kind of copy is refused: show the text, and still offer a way through.
navigator.clipboard.writeText = async () => { throw Error('Denied'); };
tap = await el['btn-dm'].fire('click');
assert.equal(tap.prevented, true);
assert.equal(el['order-details'].open, true, 'a blocked copy opens the summary to copy by hand');
assert.match(el['copy-status'].textContent, /Copy is blocked/);
assert.equal((await el['btn-dm'].fire('click')).prevented, false);

console.log('PASS: 24 beads in 4 finishes, 18 slots, place/cursor wrap/clear/shuffle/setDesign, undo, saved design and form, design codes round trip, order links to its design, quantity 1 to 10, totals, name, note opt-in, one-tap copy and open, clipboard fallbacks, Instagram link.');
process.exit(0);
