// Five looks. The page's own colours for each live in one-pull/themes.css under the same id;
// these are the beads, the ink bead, and the colours the 3D cloth, word, and cord take.
// `beads` repeats around the bracelet's eighteen places.
export const THEMES = [
  { id: 'plum', drop: '#a78fe0', name: 'Plum', beads: ['garnet', 'ivory-pearl', 'peacock', 'ivory-pearl', 'cornflower', 'ivory-pearl'], cloth: 0x3b3157, clothSheen: 0x8a79b8, word: 0x9383c4, wordSheen: 0xcdbcff, cord: 0xe0b24a, shadow: 0x0b0615, accent: 0xb9a7e8 },
  { id: 'midnight', drop: '#5f86e0', name: 'Midnight', beads: ['silver', 'ink', 'mist-pearl', 'oil-slick', 'mist-pearl', 'ink'], cloth: 0x1b2a50, clothSheen: 0x5f80c4, word: 0x6f8fd6, wordSheen: 0xb4ccff, cord: 0xd5dbe6, shadow: 0x03060f, accent: 0x9db8ee },
  { id: 'garden', drop: '#2f8a5b', name: 'Garden', beads: ['blush-pearl', 'fern', 'seafoam-pearl', 'aurora', 'seafoam-pearl', 'fern'], cloth: 0x1f4233, clothSheen: 0x5fa07c, word: 0xc58593, wordSheen: 0xffd2dc, cord: 0xe0b24a, shadow: 0x04100a, accent: 0xf0b6c2 },
  { id: 'ember', drop: '#d9603f', name: 'Ember', beads: ['copper', 'champagne-pearl', 'garnet', 'honey', 'magma', 'champagne-pearl'], cloth: 0x4a161f, clothSheen: 0xb0525a, word: 0xc46f4a, wordSheen: 0xffc79a, cord: 0xe6a04a, shadow: 0x120306, accent: 0xf3a877 },
  { id: 'snow', drop: '#dbe8fb', name: 'Snow', beads: ['chalk', 'silver', 'mist-pearl', 'cornflower', 'mist-pearl', 'silver'], cloth: 0xb4c3d8, clothSheen: 0xe8f1ff, word: 0x5f8fd0, wordSheen: 0xbcd6ff, cord: 0xb9c4d6, shadow: 0x2b3f5e, accent: 0x2f5fa6 },
];
export const themeById = (id) => THEMES.find((theme) => theme.id === id) || THEMES[0];

const KEY = 'b4c-theme';
export const nextTheme = () => THEMES[(THEMES.indexOf(currentTheme()) + 1) % THEMES.length];
export const currentTheme = () => themeById(document.documentElement.dataset.theme);
export function setTheme(id) {
  document.documentElement.dataset.theme = id;
  try { localStorage.setItem(KEY, id); } catch { /* lasts for this visit */ }
}
