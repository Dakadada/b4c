import { THREE, reducedMotion } from '../shared/kit3d.js';
import { createWorld } from './world.js';
import { velvet, contactShadows } from './fine.js';
import { createWord } from './word.js';
import { createInk } from './ink.js';

const R = 0.86;
const EYE = [0, 19, 6.5];
// Where each bead likes to sit, as shares of the canvas.
const WIDE = [[0.09, 0.3], [0.29, 0.2], [0.5, 0.27], [0.72, 0.2], [0.91, 0.34], [0.12, 0.7], [0.37, 0.77], [0.62, 0.7], [0.87, 0.74]];
const TALL = [[0.18, 0.19], [0.52, 0.17], [0.84, 0.21], [0.14, 0.42], [0.86, 0.46], [0.48, 0.55], [0.17, 0.71], [0.5, 0.78], [0.84, 0.72]];

// Nine beads on the same velvet, one for each person. They can be picked up and thrown, and
// drift back to their places. `onPick(index)` says whose bead was touched.
export async function initTeamTable({ canvas, beads: ids, theme, onPick }) {
  await document.fonts.load("900 200px 'Sofia Sans Extra Condensed'").catch(() => {});
  const still = reducedMotion();
  const phone = window.matchMedia('(max-width: 820px)').matches;
  const w = createWorld(canvas, { r: R, eye: EYE, look: [0, 0, 0], light: phone });
  const { stage, scene } = w;
  w.light.intensity = 2.3; w.light.shadow.radius = 7; w.light.shadow.normalBias = 0.05; w.light.color.set(0xfff1e0);
  const ink = createInk();
  const cloth = velvet(); scene.add(cloth);
  ink.dye(cloth.material, theme, (t) => ({ colour: t.cloth, sheen: t.clothSheen }));
  const word = createWord(scene, 'NINE', 'NINE', (material) => ink.dye(material, theme, (t) => ({ colour: t.word, sheen: t.wordSheen })));
  const shade = contactShadows(scene, 20); const dusk = new THREE.Color(theme.shadow);

  const homes = ids.map(() => new THREE.Vector3());
  stage.onLayout((width, height) => {
    const aspect = width / height; const upright = aspect < 1; const back = Math.max(1, (upright ? 0.95 : 1.3) / aspect);
    stage.camera.position.set(EYE[0], EYE[1] * back, EYE[2] * back); stage.camera.lookAt(0, 0, 0); stage.camera.updateMatrixWorld();
    const g = (x, y) => stage.screenToGround(x, y, new THREE.Vector3());
    const a = g(width, 60); const b = g(width, height - 76);
    w.limits = { far: a.z, near: b.z, side: (z) => a.x + ((b.x - a.x) * (z - a.z)) / (b.z - a.z) };
    homes.forEach((home, i) => { const [x, y] = (upright ? TALL : WIDE)[i]; home.copy(g(width * x, height * y)).setY(R); });
    const c = g(width / 2, height * 0.49); const wide = (g(width, height * 0.49).x - c.x) * 2; const tall = b.z - a.z;
    word.place(c.x, c.z, Math.min(tall * 0.86, (wide * 0.88) / word.ratio));
    Object.assign(w.light.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 50 });
    w.light.position.set(-7, 16, -4); w.light.target.position.set(0, 0, 0); w.light.shadow.camera.updateProjectionMatrix();
  });
  stage.resize();
  const beads = ids.map((id, i) => w.add(id, homes[i].x, still ? R : 7 + i * 1.6, homes[i].z));

  let held = null; const goal = new THREE.Vector3(); const pull = new THREE.Vector3(); const before = new THREE.Vector3();
  const seat = () => { const c = canvas.getBoundingClientRect(); return stage.screenToGround(held.sx - c.left, held.sy - c.top, goal).lerp(stage.camera.position, (R * 1.8) / stage.camera.position.y); };
  stage.onFrame((t, dt) => {
    beads.forEach((b, i) => {
      if (b.mode !== 'loose' || b.p.y > R * 1.2) return;
      pull.subVectors(homes[i], b.p).setY(0);
      if (pull.length() > 0.25) b.v.addScaledVector(pull.clampLength(0, 3), dt * 1.6);
    });
    if (held?.bead.mode === 'held') { const { bead } = held; before.copy(bead.p); bead.p.lerp(seat(), 1 - Math.exp(-dt * 26)); bead.v.subVectors(bead.p, before).divideScalar(Math.max(dt, 0.004)).clampLength(0, 18); bead.v.y = 0; }
    w.step(dt);
    shade(beads.map((b) => b.mesh), R).color.copy(dusk);
  });

  function under(x, y) {
    const c = canvas.getBoundingClientRect(); let best = null; let near = Infinity; const edge = new THREE.Vector3();
    beads.forEach((bead, i) => {
      const at = stage.worldToScreen(bead.p); const rim = stage.worldToScreen(edge.copy(bead.p).setX(bead.p.x + R)); const far = Math.hypot(at.x - x + c.left, at.y - y + c.top);
      if (far < Math.max(24, (rim.x - at.x) * 1.1) && far < near) { near = far; best = { bead, i }; }
    });
    return best;
  }
  canvas.addEventListener('touchstart', (e) => { const f = e.changedTouches[0]; if (e.touches.length === 1 && under(f.clientX, f.clientY)) e.preventDefault(); }, { passive: false });
  canvas.addEventListener('pointerdown', (e) => {
    const hit = !held && !e.button && under(e.clientX, e.clientY); if (!hit) return;
    canvas.setPointerCapture(e.pointerId);
    held = { ...hit, id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY };
    onPick(hit.i);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!held) { if (e.pointerType === 'mouse') { const hit = under(e.clientX, e.clientY); canvas.style.cursor = hit ? 'grab' : ''; if (hit) onPick(hit.i); } return; }
    if (e.pointerId !== held.id) return;
    held.sx = e.clientX; held.sy = e.clientY;
    if (held.bead.mode === 'loose' && Math.hypot(held.sx - held.x, held.sy - held.y) > 6) { held.bead.mode = 'held'; canvas.style.cursor = 'grabbing'; }
  });
  const drop = (e) => {
    if (!held || e.pointerId !== held.id) return;
    const { bead } = held; held = null; canvas.style.cursor = '';
    if (bead.mode === 'held') { bead.mode = 'loose'; bead.v.clampLength(0, 14); } else if (e.type === 'pointerup' && !still) bead.v.y = 6; // a tap: a small hop
  };
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
  return { world: w };
}
