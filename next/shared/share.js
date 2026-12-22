import { BEADS_BY_ID, SLOT_COUNT } from './beads.js';

// A bracelet as eighteen characters, one per bead in stringing order, 0 for an empty place.
// Sent links depend on this list: add new beads at the end, and never reorder it.
const LETTERS = {
  a: 'gold', b: 'silver', c: 'copper', d: 'rose-gold', e: 'gunmetal', f: 'bronze',
  g: 'ivory-pearl', h: 'blush-pearl', i: 'mist-pearl', j: 'champagne-pearl', k: 'lilac-pearl', l: 'seafoam-pearl',
  m: 'oil-slick', n: 'aurora', o: 'nebula', p: 'peacock', q: 'magma', r: 'prism',
  s: 'garnet', t: 'ink', u: 'honey', v: 'fern', w: 'cornflower', x: 'chalk',
};
const BY_ID = Object.fromEntries(Object.entries(LETTERS).map(([letter, id]) => [id, letter]));

export const encode = (slots) => slots.map((id) => BY_ID[id] || '0').join('');

// The eighteen bead ids, or null if the code is not a bracelet.
export function decode(code) {
  if (typeof code !== 'string' || code.length !== SLOT_COUNT) return null;
  const slots = [...code].map((letter) => (letter === '0' ? null : LETTERS[letter]));
  return slots.every((id) => id === null || BEADS_BY_ID[id]) && slots.some(Boolean) ? slots : null;
}

// The page the team strings from. Worked out from this file's own address, so it is right
// on the live site, a preview, and localhost alike.
export function sheetLink(slots, quantity = 1) {
  const url = new URL('../../bracelet.html', import.meta.url);
  url.searchParams.set('d', encode(slots));
  if (quantity > 1) url.searchParams.set('q', quantity);
  return url.href;
}
