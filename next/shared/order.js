import { BEADS_BY_ID, CATEGORIES, SLOT_COUNT, UNIT_PRICE } from './beads.js';
import { subscribe, getState } from './store.js';

export const INSTAGRAM_HANDLE = 'brace4change.official';

const money = (n) => `$${n.toFixed(2)}`;
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

function designLines(slots) {
  const filled = slots.filter(Boolean);
  if (filled.length === 0) return ['  (no beads yet, surprise us!)'];
  const lines = [];
  CATEGORIES.forEach((cat) => {
    const counts = {};
    filled.forEach((id) => {
      const bead = BEADS_BY_ID[id];
      if (bead.category === cat.id) counts[bead.name] = (counts[bead.name] || 0) + 1;
    });
    const entries = Object.entries(counts);
    if (entries.length) {
      lines.push(`  ${cat.label}: ${entries.map(([name, n]) => `${n}× ${name}`).join(', ')}`);
    }
  });
  return lines;
}

function copyNow(text) {
  const focused = document.activeElement;
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.readOnly = true; // no keyboard on phones
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* unsupported */ }
  ta.remove();
  focused?.focus?.({ preventScroll: true });
  return ok;
}

// What has been typed survives a reload, but only until the tab is closed.
const FORM_KEY = 'b4c-order';
function readForm() {
  try { return JSON.parse(sessionStorage.getItem(FORM_KEY)) || {}; } catch { return {}; }
}
function saveForm(values) {
  try { sessionStorage.setItem(FORM_KEY, JSON.stringify(values)); } catch { /* not saved */ }
}

export function initOrder() {
  const $ = (id) => document.getElementById(id);
  const qtyEl = $('order-qty');
  const nameEl = $('order-name');
  const noteToggle = $('order-note-toggle');
  const noteEl = $('order-note');
  const copyLabel = $('btn-copy-label');
  const status = $('copy-status');
  const quantity = () => Math.max(1, Math.min(10, parseInt(qtyEl.value, 10) || 1));

  function buildSummary() {
    const { slots } = getState();
    const qty = quantity();
    const name = nameEl.value.trim();
    const noteText = noteEl.value.trim();
    const filled = slots.filter(Boolean).length;
    const lines = [
      'BRACE4CHANGE ORDER',
      '——————————————————',
      `Design (${filled} of ${SLOT_COUNT} beads):`,
      ...designLines(slots),
      '',
      `Quantity: ${plural(qty, 'bracelet')}`,
      `Unit price: ${money(UNIT_PRICE)}`,
      `Total: ${money(UNIT_PRICE * qty)}`,
      '',
      `Gives: ${plural(qty, 'matching bracelet')} + ${plural(qty, 'handwritten note')}`,
      '  to Des Moines nursing homes & shelters',
    ];
    if (name) lines.push('', `Name: ${name}`);
    if (noteToggle.checked && noteText) lines.push('', `Words for the note: “${noteText}”`);
    lines.push('', 'Payment & pickup arranged over DM.');
    lines.push('', 'Slot order: ' + slots.map((id, i) => `${i + 1}: ${BEADS_BY_ID[id]?.name || 'empty'}`).join(', '));
    return lines.join('\n');
  }

  function render() {
    const qty = quantity();
    $('order-summary').textContent = buildSummary();
    $('order-total').textContent = money(UNIT_PRICE * qty);
    $('order-note-field').hidden = !noteToggle.checked;
    saveForm({ name: nameEl.value, qty, addNote: noteToggle.checked, note: noteEl.value });
    openAnyway = false; // a changed order needs copying again
    document.dispatchEvent(new CustomEvent('order-note', { detail: noteToggle.checked ? noteEl.value.trim() : '' }));
  }

  const saved = readForm();
  if (saved.name) nameEl.value = saved.name;
  if (saved.qty) qtyEl.value = saved.qty;
  if (saved.note) noteEl.value = saved.note;
  if (saved.addNote) noteToggle.checked = true;

  $('btn-dm').href = `https://ig.me/m/${INSTAGRAM_HANDLE}`;
  [nameEl, noteEl].forEach((el) => el.addEventListener('input', render));
  qtyEl.addEventListener('change', () => { qtyEl.value = quantity(); render(); });
  noteToggle.addEventListener('change', render);
  $('qty-minus').addEventListener('click', () => { qtyEl.value = Math.max(1, quantity() - 1); render(); });
  $('qty-plus').addEventListener('click', () => { qtyEl.value = Math.min(10, quantity() + 1); render(); });

  // The main button copies the order and, in the same tap, follows its own link to the DM.
  // The copy has to be synchronous: once Instagram opens, this page has lost focus and the
  // async clipboard would refuse. Only if that fails does the link wait.
  let resetTimer;
  let openAnyway = false;
  function copied() {
    copyLabel.textContent = 'Copied';
    status.textContent = 'Order copied. Paste it into the chat and send.';
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => { copyLabel.textContent = 'Copy order only'; }, 2400);
  }
  async function copyLater(text) {
    try {
      await navigator.clipboard.writeText(text);
      copied();
      return true;
    } catch {
      $('order-details').open = true;
      status.textContent = 'Copy is blocked in this browser. Select the order text above and copy it by hand.';
      return false;
    }
  }
  $('btn-copy').addEventListener('click', async () => {
    const text = buildSummary();
    if (copyNow(text)) copied(); else await copyLater(text);
  });
  $('btn-dm').addEventListener('click', async (event) => {
    if (openAnyway) { openAnyway = false; return; }
    const text = buildSummary();
    if (copyNow(text)) { copied(); return; }
    event.preventDefault();
    const ok = await copyLater(text);
    openAnyway = true;
    status.textContent = ok
      ? 'Order copied. Tap the gold button again to open Instagram.'
      : `${status.textContent} Then tap the gold button again to open Instagram.`;
  });

  subscribe(render);
}
