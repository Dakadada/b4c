import { BEADS, BEADS_BY_ID, DEFAULT_DESIGN, SLOT_COUNT } from './beads.js';

// One design, shared by every view on the page: the 3D bracelets, the DOM
// previews, and the order summary. `cursor` is the slot the next bead lands in.
const state = { slots: DEFAULT_DESIGN.slice(), cursor: 0 };

const listeners = [];
export function subscribe(fn) {
  listeners.push(fn);
  fn(state, { type: 'init' });
  return () => { const index = listeners.indexOf(fn); if (index !== -1) listeners.splice(index, 1); };
}
function notify(event) {
  listeners.forEach((fn) => fn(state, event));
}
export function getState() {
  return state;
}

// The visitor's design is kept in their own browser, so a reload (common on phones after a
// trip to Instagram) brings it back. Storage can be blocked; the page works without it.
const SAVE_KEY = 'b4c-design';
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state.slots)); } catch { /* not saved */ }
}
export function restoreDesign() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { /* nothing usable */ }
  const valid = Array.isArray(saved) && saved.length === SLOT_COUNT && saved.every((id) => id === null || Object.hasOwn(BEADS_BY_ID, id));
  if (valid) setDesign(saved);
  return valid;
}

// Every change to the beads can be taken back, one step at a time.
const HISTORY_LIMIT = 50;
const history = [];
function remember(slot = null, note = null) {
  history.push({ slots: state.slots.slice(), cursor: state.cursor, slot, note });
  if (history.length > HISTORY_LIMIT) history.shift();
}
// What the last change was marked with, if anything.
export const lastNote = () => history.at(-1)?.note ?? null;
export function canUndo() {
  return history.length > 0;
}
export function undo() {
  const last = history.pop();
  if (!last) return;
  state.slots = last.slots;
  state.cursor = last.cursor;
  save();
  // Undoing one bead touches one slot; undoing a shuffle or clear redraws them all.
  notify(last.slot === null ? { type: 'reset' } : { type: 'place', slot: last.slot, beadId: state.slots[last.slot] });
}

export function place(beadId) {
  const slot = state.cursor;
  remember(slot);
  state.slots[slot] = beadId;
  // Advance around the ring so a run of taps paints a sequence.
  state.cursor = (slot + 1) % SLOT_COUNT;
  save();
  notify({ type: 'place', slot, beadId });
}

// Put a bead in a given slot, or empty it with null. `join` makes it part of the change
// before it, so picking a bead up and putting it down elsewhere is one undo.
export function setSlot(slot, beadId, { join = false } = {}) {
  if (state.slots[slot] === beadId) return;
  if (join && history.length) history.at(-1).slot = null; else remember(slot);
  state.slots[slot] = beadId;
  save();
  notify({ type: 'place', slot, beadId });
}

// Fill whatever is still empty from a repeating pattern. One undo takes it all back.
export function fillEmpty(pattern) {
  remember();
  state.slots = state.slots.map((id, i) => id || pattern[i % pattern.length]);
  save();
  notify({ type: 'reset' });
}

// Swap the whole bracelet for another, as one undoable change. `note` is kept with it.
export function replaceAll(slots, note = null) {
  remember(null, note);
  state.slots = slots.slice(0, SLOT_COUNT);
  state.cursor = 0;
  save();
  notify({ type: 'reset' });
}

export function setCursor(index) {
  state.cursor = ((index % SLOT_COUNT) + SLOT_COUNT) % SLOT_COUNT;
  notify({ type: 'cursor' });
}

export function stepCursor(delta) {
  setCursor(state.cursor + delta);
}

// A page may open on its own starting design.
export function setDesign(slots) {
  state.slots = slots.slice(0, SLOT_COUNT);
  state.cursor = 0;
  notify({ type: 'reset' });
}

export function shuffle() {
  remember();
  state.slots = Array.from({ length: SLOT_COUNT }, () => BEADS[Math.floor(Math.random() * BEADS.length)].id);
  state.cursor = 0;
  save();
  notify({ type: 'reset' });
}

export function clear() {
  remember();
  state.slots = Array(SLOT_COUNT).fill(null);
  state.cursor = 0;
  save();
  notify({ type: 'reset' });
}

export function filledCount() {
  return state.slots.filter(Boolean).length;
}
