import { BEADS_BY_ID } from './beads.js';
import { currentTheme } from './themes.js';
import { webglAvailable } from './page.js';

// The team. Edit this array only; the page renders itself.
// `beadId` picks the member's avatar bead (any id from beads.js).
const TEAM = [
  { name: 'Srihari Kumaresan', role: 'Founder', line: 'Started Brace4Change from his kitchen table with a bag of beads.', beadId: 'garnet' },
  { name: 'Savi Reddy', role: 'Co-founder', line: 'Keeps the twin of every bracelet honest.', beadId: 'gold' },
  { name: 'Quinnlyn Schulte', role: 'Management', line: 'Knows the kaleidoscopics by heart.', beadId: 'oil-slick' },
  { name: 'Chloe Kiekhafer', role: 'Bead lead', line: 'Strings the fastest.', beadId: 'copper' },
  { name: 'Linda Lu', role: 'Headbeader', line: 'Sorts, counts, and restocks every finish.', beadId: 'ivory-pearl' },
  { name: 'Zoe Studer', role: 'Note boss', line: 'Has written more encouragement than anyone we know.', beadId: 'blush-pearl' },
  { name: 'Elle Behn', role: 'Notetaker', line: 'Walks the twins and their notes to ChildServe.', beadId: 'cornflower' },
  { name: 'Brianna Launderville', role: 'Notary', line: 'Coordinates with ChildServe so every bracelet lands on the right wrist.', beadId: 'seafoam-pearl' },
  { name: 'Adino Dyett', role: 'Outreach', line: 'the goat?', beadId: 'peacock' },
];

const grid = document.getElementById('team-grid');
const avatars = TEAM.map((member) => {
  const card = document.createElement('article');
  const avatar = document.createElement('span');
  avatar.className = 'team-avatar mb';
  avatar.style.setProperty('--c', BEADS_BY_ID[member.beadId].color);
  avatar.setAttribute('aria-hidden', 'true');
  const name = document.createElement('h3');
  name.textContent = member.name;
  const role = document.createElement('p');
  role.className = 'team-role';
  role.textContent = member.role;
  const line = document.createElement('p');
  line.textContent = member.line;
  card.append(avatar, name, role, line);
  grid.appendChild(card);
  return avatar;
});

// Nine beads on the velvet, one each. Touch one and it says whose it is.
const who = document.getElementById('who');
let shown = -1;
function meet(i) {
  if (i === shown) return;
  shown = i;
  const name = document.createElement('b');
  name.textContent = TEAM[i].name;
  who.replaceChildren(name, `, ${TEAM[i].role}`);
}
let table = null;
const flat = () => document.documentElement.classList.add('no-webgl');
if (webglAvailable()) {
  Promise.all([import('../table/team-scene.js'), import('../table/stills.js')]).then(async ([scene, { beadStills }]) => {
    const ids = TEAM.map((member) => member.beadId);
    table = await scene.initTeamTable({ canvas: document.getElementById('stage'), beads: ids, theme: currentTheme(), onPick: meet });
    if (new URLSearchParams(location.search).has('debug')) window.table = table;
    const pictures = beadStills(ids);
    avatars.forEach((avatar, i) => { avatar.style.backgroundImage = `url(${pictures[ids[i]]})`; avatar.classList.add('still'); });
  }).catch((error) => { console.error(error); if (!table) flat(); });
} else flat();
