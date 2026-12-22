import { initOrder } from './order.js';
import { bindMinis } from './mini.js';
import { subscribe, stepCursor, shuffle, clear, undo, canUndo, restoreDesign } from './store.js';
import { SLOT_COUNT } from './beads.js';

const SAMPLE_NOTE = 'Someone across town picked these beads and is wearing the same bracelet right now. We hope it makes today a little lighter.';

export function webglAvailable() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch {
    return false;
  }
}

// Everything on the page that is not 3D: the slot stepper, the DOM previews of
// the design, the note card that mirrors the order form, and the order itself.
export function initPage() {
  const $ = (id) => document.getElementById(id);
  restoreDesign();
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

  const words = $('note-words');
  document.addEventListener('order-note', (event) => {
    words.textContent = event.detail || SAMPLE_NOTE;
  });

  bindMinis();
  initOrder();
}
