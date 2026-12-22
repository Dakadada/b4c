import { BEADS_BY_ID } from './beads.js';
import { decode, encode } from './share.js';
import { webglAvailable } from './page.js';

// The stringing sheet: opened from the link in an order DM, it shows the team exactly which
// bead goes where, and how many of each to pull for the whole order.
const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const slots = decode(query.get('d'));
const quantity = Math.max(1, Math.min(10, parseInt(query.get('q'), 10) || 1));

const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
function bead(id) {
  const node = el('span', 'mb');
  node.dataset.id = id || '';
  node.dataset.cat = BEADS_BY_ID[id]?.category || 'empty';
  node.style.setProperty('--c', BEADS_BY_ID[id]?.color || 'transparent');
  return node;
}

if (slots) {
  const total = quantity * 2;
  $('sheet').hidden = false;
  $('lost').hidden = true;
  $('make').textContent = total;
  $('make-note').textContent = `${quantity} to keep, ${quantity} to give.`;
  slots.forEach((id, i) => {
    const place = el('li');
    place.style.setProperty('--i', i);
    place.append(bead(id), el('b', '', i + 1));
    $('ring').append(place);
    $('order-list').append(el('li', '', BEADS_BY_ID[id]?.name || 'Your pick'));
  });
  const counts = new Map();
  slots.forEach((id) => counts.set(id, (counts.get(id) || 0) + total));
  [...counts].sort((a, b) => b[1] - a[1]).forEach(([id, n]) => {
    const row = el('li');
    row.append(bead(id), el('strong', '', n), BEADS_BY_ID[id]?.name || 'Your pick');
    $('pull').append(row);
  });
  $('remix').href = `index.html?d=${encode(slots)}`;
  if (webglAvailable()) {
    import('../table/stills.js').then(({ beadStills }) => {
      const pictures = beadStills(slots.filter(Boolean));
      document.querySelectorAll('.mb[data-id]').forEach((node) => { if (pictures[node.dataset.id]) { node.style.backgroundImage = `url(${pictures[node.dataset.id]})`; node.classList.add('still'); } });
    }).catch(console.error);
  }
}
