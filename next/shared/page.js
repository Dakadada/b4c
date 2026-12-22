import { initOrder } from './order.js';
import { bindMinis } from './mini.js';
import { restoreDesign } from './store.js';

const SAMPLE_NOTE = 'Someone across town picked these beads and is wearing the same bracelet right now. We hope it makes today a little lighter.';

export function webglAvailable() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch {
    return false;
  }
}

// Everything on the page that is not 3D: the DOM previews of the design, the note card that mirrors the order form, and the order itself.
export function initPage() {
  const $ = (id) => document.getElementById(id);
  restoreDesign();

  const words = $('note-words');
  document.addEventListener('order-note', (event) => {
    words.textContent = event.detail || SAMPLE_NOTE;
  });

  bindMinis();
  initOrder();
}
