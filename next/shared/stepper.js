import { subscribe, stepCursor, shuffle, clear, undo, canUndo } from './store.js';
import { SLOT_COUNT } from './beads.js';

// Previous / next slot, undo, shuffle, and clear (the Bead Box design).
export function initStepper() {
  const $ = (id) => document.getElementById(id);
  $('slot-prev').addEventListener('click', () => stepCursor(-1));
  $('slot-next').addEventListener('click', () => stepCursor(1));
  $('btn-shuffle').addEventListener('click', shuffle);
  $('btn-clear').addEventListener('click', clear);
  $('btn-undo').addEventListener('click', undo);
  subscribe((state) => {
    $('slot-label').textContent = `Slot ${String(state.cursor + 1).padStart(2, '0')} of ${SLOT_COUNT}`;
    // aria-disabled, not disabled: the last undo must not drop keyboard focus.
    $('btn-undo').setAttribute('aria-disabled', String(!canUndo()));
  });
}
