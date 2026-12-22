import { THREE, ease, clamp01, reducedMotion } from '../shared/kit3d.js';
import { BEADS, SLOT_COUNT } from '../shared/beads.js';
import { subscribe, getState, setSlot, filledCount } from '../shared/store.js';
import { createWorld, createSound } from './world.js';
import { velvet, contactShadows, fineMaterial, inkMaterial, radial } from './fine.js';
import { createWord } from './word.js';
import { createInk } from './ink.js';

const R = 0.42;
const EYE = [0, 19, 6.5];
const SPLIT_TIME = 1.7; // seconds for one bracelet to become two
const rand = (a, b) => a + Math.random() * (b - a);

/**
 * The bead table. Loose beads roll on velvet around a gold cord; string eighteen and the
 * bracelet parts into two while the word in the cloth melts from ONE into TWO.
 * The store owns the design: this scene acts on it, and follows it when it changes elsewhere.
 */
export async function initTable({ canvas, soundButton, keepClear, topClear, onWhole, onInk, theme, next }) {
  await document.fonts.load("900 200px 'Sofia Sans Extra Condensed'").catch(() => {});
  const still = reducedMotion();
  const phone = window.matchMedia('(max-width: 820px)').matches;
  const click = createSound(soundButton);
  const w = createWorld(canvas, { r: R, eye: EYE, look: [0, 0, 0], click, light: phone });
  const { stage, scene } = w;
  Object.assign(w.light, { intensity: 2.3 });
  w.light.shadow.radius = 7; w.light.shadow.normalBias = 0.05; w.light.color.set(0xfff1e0);
  const kept = w.ring(); const twin = w.ring(); twin.group.visible = false;

  const cloth = velvet(); scene.add(cloth);
  const ink = createInk();
  ink.dye(cloth.material, theme, (t) => ({ colour: t.cloth, sheen: t.clothSheen }));
  const word = createWord(scene, 'ONE', 'TWO', (material) => ink.dye(material, theme, (t) => ({ colour: t.word, sheen: t.wordSheen })));
  const metal = new THREE.Color(theme.cord); const dusk = new THREE.Color(theme.shadow);
  [kept, twin].forEach((ring) => ring.metal.color.copy(metal));
  const shade = contactShadows(scene, 260);

  const centre = new THREE.Vector3(); let apart = 3; let down = 0; let small = 1; let upright = false; let whole = false;
  function layout(width = stage.width, height = stage.height) {
    const aspect = width / height; upright = aspect < 1;
    const back = Math.max(1, (upright ? 0.82 : 1.3) / aspect);
    stage.camera.position.set(EYE[0], EYE[1] * back, EYE[2] * back); stage.camera.lookAt(0, 0, 0); stage.camera.updateMatrixWorld();
    const g = (x, y) => stage.screenToGround(x, y, new THREE.Vector3());
    const head = Math.max(80, stage.rectOf(topClear).top + topClear.offsetHeight + 6);
    const a = g(width, head); const b = g(width, height - 8);
    w.limits = { far: a.z + R, near: b.z, side: (z) => a.x + ((b.x - a.x) * (z - a.z)) / (b.z - a.z) };
    // What sits over the bottom of the table: always clear of beads, as one block.
    const foot = keepClear(whole).map((el) => stage.rectOf(el)).filter((q) => q.width);
    const left = Math.min(...foot.map((q) => q.left)) - 8; const right = Math.max(...foot.map((q) => q.left + q.width)) + 8;
    const over = Math.min(...foot.map((q) => q.top)) - 6; const p = g(left, over); const s = g(right, height + 40);
    w.boxes = [{ x0: Math.min(p.x, g(left, height).x), x1: s.x, z0: p.z, z1: s.z }];
    const finalTop = Math.min(...keepClear(true).map((el) => stage.rectOf(el)).filter((q) => q.width).map((q) => q.top)) - 6;
    const cy = upright ? (head + finalTop) / 2 : (head + Math.min(finalTop, height * 0.86)) / 2;
    centre.copy(g(width / 2, cy));
    const wide = (g(width, cy).x - centre.x) * 2; const tall = g(0, cy + height * 0.32).z - g(0, cy - height * 0.32).z;
    const h = Math.min(tall, (wide * (upright ? 0.9 : 0.84)) / word.ratio);
    word.place(centre.x, centre.z, h);
    const full = h * word.ratio;
    // The cloth falls away very slightly around the word, so loose beads drift off it and it stays readable.
    w.boxes.push({ soft: 5, x0: centre.x - full * 0.47, x1: centre.x + full * 0.47, z0: centre.z - h / 2 + 0.2, z1: centre.z + h / 2 - 0.2 });
    const span = kept.R + R;
    const room = Math.min(centre.z - w.limits.far, g(0, finalTop).z - centre.z) - h / 2;
    small = upright ? Math.min(0.86, room / (span * 2.05)) : 0.94;
    apart = upright ? 0 : Math.max(span * small * 1.04, full * 0.31); down = upright ? h / 2 + span * small * 1.02 : 0;
    Object.assign(w.light.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 });
    w.light.position.set(-7, 16, -4); w.light.target.position.set(0, 0, 0); w.light.shadow.camera.updateProjectionMatrix();
  }
  stage.onLayout(layout);
  stage.resize();

  // ── Supply: the table never runs out of a bead, and never overflows ──────
  const stock = phone ? 2 : 4;
  const count = (id) => w.beads.reduce((n, b) => n + (b.id === id && (b.mode === 'loose' || b.mode === 'held')), 0);
  function pour(id, high = rand(8, 13)) {
    const s = Math.random() < 0.5 ? 1 : -1; const { side, near, far } = w.limits;
    const x = upright ? rand(-0.8, 0.8) * side(0) : s * rand(0.6, 0.95) * side(0);
    const z = upright ? (s > 0 ? rand(near * 0.45, near * 0.8) : rand(far * 0.85, far * 0.5)) : rand(far * 0.8, near * 0.8);
    return w.add(id, x, still ? R : high, z);
  }
  function balance(id) {
    for (let n = count(id); n < stock; n++) pour(id);
    const spare = w.beads.filter((b) => b.id === id && b.mode === 'loose').sort((a, b) => b.p.distanceTo(centre) - a.p.distanceTo(centre));
    for (let n = count(id); n > stock && spare.length; n--) w.retire(spare.shift());
  }
  BEADS.forEach(({ id }) => { for (let i = 0; i < stock; i++) pour(id, rand(3, 16)); });
  if (still) w.settle(3);

  // One bead is full of ink, in the next theme's colour, and leaves a little on the cloth.
  // Put it on a bracelet and it bursts: `onInk(slot)` says where.
  const glass = inkMaterial();
  const stain = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: radial('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 0.1), transparent: true, opacity: 0.55, depthWrite: false }));
  stain.renderOrder = 2; scene.add(stain);
  let blot = null; let due = 0; let used = false; let hop = 6; let landed = null;
  function fill(theme, after) { due = after; glass.next = theme; }
  function bringInk() {
    glass.uniforms.inkTint.value.set(glass.next.drop); stain.material.color.set(glass.next.drop);
    // Clear of the bracelets: beside one, between two.
    let x = centre.x + kept.R + R * 5; let z = centre.z + kept.R * 0.7;
    if (upright) { z = centre.z + (whole ? 0 : kept.R + R * 4); x = (whole ? 0.84 : 0.55) * w.limits.side(z); } else if (whole) { x = centre.x; z = centre.z + kept.R * 0.8; }
    blot = w.add('blot', x, still ? R * 1.5 : 9, z, { size: 1.5, material: glass.material });
  }
  fill(next, still ? 0 : 1.2);
  function burst(bead, { ring, slot }) {
    landed = ring.at(slot, new THREE.Vector3()); used = true; blot = null;
    w.retire(bead); click(1); onInk(slot);
  }
  function dive(bead) {
    const near = (split > 0.5 ? [kept, twin] : [kept]).flatMap((ring) => ring.places.map((_, slot) => ({ ring, slot, d: ring.at(slot, spot).distanceTo(bead.p) }))).sort((a, b) => a.d - b.d)[0];
    Object.assign(bead, { mode: 'dive', to: near, t: 0, from: bead.p.clone() });
  }
  function moveInk(dt) {
    glass.uniforms.inkClock.value += still ? 0 : dt * 0.9;
    if (!blot && due >= 0 && (due -= dt) < 0) bringInk();
    stain.visible = Boolean(blot);
    if (!blot) return;
    if (blot.mode === 'dive') {
      blot.t = still ? 1 : Math.min(1, blot.t + dt / 0.55);
      blot.p.lerpVectors(blot.from, blot.to.ring.at(blot.to.slot, spot), ease.inOutQuad(blot.t)); blot.p.y += Math.sin(Math.PI * blot.t) * 2.4;
      if (blot.t >= 1) { burst(blot, blot.to); stain.visible = false; return; }
    }
    // Until someone tries it, it hops now and then.
    if (!used && !still && blot.mode === 'loose' && (hop -= dt) < 0) { hop = 5; if (!held) blot.v.y = 5.5; }
    // It swells over a bracelet, where letting go would burst it.
    const size = blot.size * (blot.mode === 'held' && inkSpot(held.at) ? 1.22 : 1);
    blot.mesh.scale.setScalar(blot.mesh.scale.x + (size - blot.mesh.scale.x) * (1 - Math.exp(-dt * 14)));
    const wide = R * 6.4 * Math.max(0, 1 - (blot.p.y - blot.r) / 5);
    stain.position.set(blot.p.x, 0.015, blot.p.z); stain.scale.set(Math.max(0.001, wide), 1, Math.max(0.001, wide));
  }
  // The nearest place on a bracelet, from anywhere over it.
  function inkSpot(at) {
    let best = null;
    (split > 0.5 ? [kept, twin] : [kept]).forEach((ring) => {
      const g = ring.group.position;
      if (Math.hypot(at.x - g.x, at.z - g.z) > kept.R * ring.group.scale.x + R * 2.4) return;
      ring.places.forEach((_, slot) => { ring.at(slot, spot); const d = Math.hypot(spot.x - at.x, spot.z - at.z); if (!best || d < best.d) best = { ring, slot, d }; });
    });
    return best;
  }
  // Dye the page's new theme in from a place on the bracelet. `change` updates the design; the
  // beads then take their new finish where they sit, one after another around the cord.
  function dye(theme, following, change, slot = 0) {
    own = true; change(); own = false;
    getState().slots.forEach((id, i) => {
      const bead = kept.slots[i]; if (!bead || !id) return;
      const away = Math.abs(i - slot); bead.id = id;
      bead.dip = { t: still ? 1 : -0.16 * Math.min(away, SLOT_COUNT - away), material: fineMaterial(id) };
    });
    follow();
    metal.set(theme.cord); dusk.set(theme.shadow);
    const at = stage.worldToScreen(landed || kept.at(slot, spot)); const c = canvas.getBoundingClientRect(); landed = null;
    ink.from(stage, canvas, theme, at.x + c.left, at.y + c.top, still);
    if (blot) { w.retire(blot); blot = null; }
    fill(following, still ? 0 : 1.6);
  }
  function dips(dt) {
    w.beads.forEach((b) => {
      b.pulse = 1;
      if (!b.dip) return;
      b.dip.t += dt / 0.5; const t = clamp01(b.dip.t);
      if (t >= 0.5) b.mesh.material = b.dip.material;
      if (t >= 1) { b.dip = null; return; }
      b.pulse = 1 - 0.5 * Math.sin(Math.PI * t);
      if (b.mode === 'strung') b.mesh.scale.multiplyScalar(b.pulse);
    });
  }

  // The second bracelet mirrors the first. `grow` runs 0 to 1 as a bead arrives on it, either
  // swelling in place or, if it was dropped there, sliding in from the hand.
  const arriving = kept.places.map(() => ({ grow: 1, from: null }));
  const twins = kept.places.map(() => { const m = new THREE.Mesh(w.beads[0].mesh.geometry, w.beads[0].mesh.material); m.castShadow = m.receiveShadow = true; m.visible = false; scene.add(m); return m; });

  // ── Following the design ─────────────────────────────────────────────────
  let started = false;
  let own = false; // true while a hand is making the change itself
  const outward = (bead, speed, up) => { const g = kept.group.position; const a = Math.atan2(bead.p.z - g.z, bead.p.x - g.x); w.release(bead, Math.cos(a) * speed, up, Math.sin(a) * speed); };
  function follow() {
    if (!started || own) return;
    let n = 0; let removed = 0; const touched = new Set();
    getState().slots.forEach((id, slot) => {
      const now = kept.slots[slot];
      if ((now?.id ?? null) === id) return;
      if (now) { removed++; touched.add(now.id); if (split > 0.5 && twins[slot].visible) { fade(twins[slot].position, now.id, twins[slot].scale.x); twins[slot].visible = false; } outward(now, rand(6, 9), rand(3, 6)); }
      if (!id) return;
      const bead = w.beads.filter((b) => b.id === id && b.mode === 'loose').sort((a, b) => a.p.distanceTo(centre) - b.p.distanceTo(centre))[0] || pour(id, 6);
      w.string(bead, kept, slot, { delay: still ? 0 : n * 0.075, duration: 0.8, lift: 2 });
      touched.add(id); n++;
    });
    touched.forEach(balance);
    // Start over, or undoing the finish, takes many beads at once and closes the pair again.
    check(removed - n > 2);
  }
  // Two bracelets appear when the last bead lands, and stay two while single beads are changed.
  function check(apartNoMore = false) {
    const now = kept.slots.every((b) => b?.mode === 'strung') || (whole && !apartNoMore && filledCount() > 0);
    if (now === whole) return;
    whole = now; onWhole(whole); layout();
  }
  w.onStrung = () => check();
  subscribe(follow);

  // ── Every frame ──────────────────────────────────────────────────────────
  const q = new THREE.Quaternion(); const v = new THREE.Vector3(); let held = null; let split = 0; let clock = 0; let frozen = null; let turning = 0;
  stage.onFrame((t, dt) => {
    clock += dt;
    if (!started && clock > (still ? 0 : 1.7)) { started = true; follow(); }
    split = still ? Number(whole) : clamp01(split + ((whole ? 1 : -1) * dt) / SPLIT_TIME);
    const k = ease.inOutCubic(split); const s = 1 + (small - 1) * k; const lift = R + Math.sin(Math.PI * k) * 0.9 + k * 0.1;
    kept.group.position.set(centre.x - apart * k, lift, centre.z - down * k); twin.group.position.set(centre.x + apart * k, lift, centre.z + down * k);
    word.morph = frozen ?? split;
    // The bracelets turn slowly, and hold still for a hand.
    turning += ((still || held ? 0 : 0.22) - turning) * (1 - Math.exp(-dt * 6));
    [kept, twin].forEach((ring) => { ring.group.scale.setScalar(s); ring.group.rotation.y += dt * turning * k; ring.group.updateMatrixWorld(true); });
    twin.group.visible = k > 0.002;
    w.disks = [kept, ...(k > 0.05 ? [twin] : [])].map((ring) => ({ x: ring.group.position.x, z: ring.group.position.z, r: (kept.R + R * 1.3) * s }));
    if (held && held.bead.mode === 'held') {
      const { bead, goal } = held; seat(goal, held.sx, held.sy); const before = v.copy(bead.p).clone();
      bead.p.lerp(goal, 1 - Math.exp(-dt * 26)); bead.v.subVectors(bead.p, before).divideScalar(Math.max(dt, 0.004)).clampLength(0, 22); bead.v.y = 0;
    }
    w.step(dt); dips(dt); moveInk(dt); ink.step(dt);
    const ease1 = 1 - Math.exp(-dt * 2.2); [kept, twin].forEach((ring) => ring.metal.color.lerp(metal, ease1));
    twins.forEach((m, i) => {
      const b = kept.slots[i]; const a = arriving[i]; const was = m.visible;
      m.visible = twin.group.visible && Boolean(b) && (b.mode === 'strung' || Boolean(a.from));
      if (!m.visible) { a.grow = split > 0.5 ? 0 : 1; return; }
      if (!was && split > 0.5) a.grow = 0;
      a.grow = still ? 1 : Math.min(1, a.grow + dt / 0.28);
      const e = ease.outExpo(a.grow);
      m.material = b.mesh.material; twin.at(i, m.position); m.quaternion.copy(q.copy(twin.group.quaternion).multiply(twin.places[i].q));
      if (a.from) { m.position.lerpVectors(a.from, v.copy(m.position), e); m.scale.setScalar(1 + (s - 1) * e); } else m.scale.setScalar(Math.max(0.001, s * e * b.pulse));
      if (a.grow >= 1) a.from = null;
    });
    aim();
    shade([...w.beads.map((b) => b.mesh), ...twins], R).color.lerp(dusk, ease1);
  });

  // ── Hands ────────────────────────────────────────────────────────────────
  // Where a carried bead belongs for a pointer at (x, y): above the loose beads, so it nudges
  // them instead of ploughing through, and corrected for the camera's tilt so it stays under the hand.
  const HIGH = R * 2.7;
  function seat(out, x, y) {
    const c = canvas.getBoundingClientRect();
    stage.screenToGround(x - c.left, y - c.top, out);
    held.at.copy(out).lerp(stage.camera.position, (R * 1.2) / stage.camera.position.y); // where it would land
    return out.lerp(stage.camera.position, HIGH / stage.camera.position.y);
  }
  // What is under a pointer: a loose bead, or a place on either bracelet.
  function under(x, y) {
    if (!started) return null;
    const c = canvas.getBoundingClientRect(); let best = null; let near = Infinity;
    const consider = (position, size, hit) => {
      const at = stage.worldToScreen(position); const edge = stage.worldToScreen(v.copy(position).setX(position.x + R * size));
      const reach = Math.max(22, Math.abs(edge.x - at.x) * 1.15); const d = Math.hypot(at.x - (x - c.left), at.y - (y - c.top));
      if (d < reach && d < near) { near = d; best = hit; }
    };
    w.beads.forEach((b) => { if (b.mode === 'loose' || b.mode === 'strung') consider(b.p, b.mesh.scale.x, { bead: b, ring: kept }); });
    if (split > 0.5) twins.forEach((m, i) => { if (m.visible && kept.slots[i]?.mode === 'strung') consider(m.position, m.scale.x, { bead: kept.slots[i], ring: twin }); });
    return best;
  }
  // The place a carried bead would go if let go now: the bead right under it, or else the nearest gap.
  const spot = new THREE.Vector3();
  function target(position) {
    let best = null;
    (split > 0.5 ? [kept, twin] : [kept]).forEach((ring) => {
      const g = ring.group.position; const size = ring.group.scale.x;
      const from = Math.hypot(position.x - g.x, position.z - g.z) - kept.R * size; const off = Math.abs(from);
      // Anywhere inside an unfinished bracelet counts; a finished one only takes beads on the cord.
      if (off > R * 2.4 && !(from < 0 && kept.slots.includes(null))) return;
      const by = kept.places.map((_, slot) => { ring.at(slot, spot); return { ring, slot, d: Math.hypot(spot.x - position.x, spot.z - position.z) }; }).sort((a, b) => a.d - b.d);
      const gap = by.find(({ slot }) => !kept.slots[slot]);
      const pick = by[0].d < R * 0.9 || !gap ? by[0] : gap;
      if (!best || off < best.off) best = { ...pick, off };
    });
    return best;
  }
  // A lavender ring marks that place, on both bracelets.
  const marks = [kept, twin].map((ring) => {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(R * 1.28, R * 0.09, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe6dcff }));
    mesh.visible = false; scene.add(mesh); return { ring, mesh };
  });
  function aim() {
    const to = held?.bead.mode === 'held' && held.bead !== blot ? target(held.at) : null;
    marks.forEach(({ ring, mesh }) => {
      mesh.visible = Boolean(to) && (ring === kept || split > 0.5);
      if (mesh.visible) { ring.at(to.slot, mesh.position); mesh.scale.setScalar(ring.group.scale.x); }
    });
  }
  // A bead leaving one bracelet leaves its copy on the other; the copy shrinks away.
  function fade(position, id, scale) { const g = w.add(id, position.x, position.y, position.z); g.mesh.scale.setScalar(scale); w.retire(g); }
  function lift({ bead, ring }) {
    const { slot, id } = bead; const size = bead.mesh.scale.x; const other = twins[slot].position.clone(); const mine = bead.p.clone();
    w.release(bead, 0, 0, 0);
    if (ring === twin) bead.p.copy(other);
    if (split > 0.5) fade(ring === twin ? mine : other, id, size);
    setSlot(slot, null); check();
    return slot;
  }
  // Put a bead on a place. Whatever was there goes to `home` if there is one, or rolls away.
  function seatBead(bead, { ring, slot }, home = -1, join = false) {
    const old = kept.slots[slot];
    if (old) {
      if (home >= 0) { w.string(old, kept, home, { duration: 0.45, lift: 0.9 }); kept.slots[slot] = null; } else {
        const g = ring.group.position; const at = ring === twin ? twins[slot].position : old.p; const a = Math.atan2(at.z - g.z, at.x - g.x);
        if (ring === twin) { fade(old.p.clone(), old.id, old.mesh.scale.x); w.release(old, 0, 0, 0); old.p.copy(at); } else { w.release(old, 0, 0, 0); if (split > 0.5) fade(twins[slot].position, old.id, twins[slot].scale.x); }
        old.v.set(Math.cos(a) * 5, 4, Math.sin(a) * 5);
      }
      twins[slot].visible = false;
    }
    if (ring === twin) {
      arriving[slot].from = bead.p.clone();
      twin.at(slot, spot); kept.at(slot, bead.p); bead.mesh.scale.setScalar(0.001);
      w.string(bead, kept, slot, { duration: 0.28, lift: 0 });
    } else w.string(bead, kept, slot, { duration: 0.25, lift: 0.2 });
    own = true;
    if (home >= 0 && old) setSlot(home, old.id, { join });
    setSlot(slot, bead.id, { join });
    own = false;
    balance(bead.id); if (old) balance(old.id);
    check();
  }

  // A finger on a bead moves the bead; a finger on the cloth scrolls the page.
  canvas.addEventListener('touchstart', (e) => { const f = e.changedTouches[0]; if (e.touches.length === 1 && under(f.clientX, f.clientY)) e.preventDefault(); }, { passive: false });
  canvas.addEventListener('pointerdown', (e) => {
    if (held || e.button) return;
    const hit = under(e.clientX, e.clientY); if (!hit) return;
    canvas.setPointerCapture(e.pointerId);
    held = { ...hit, pointer: e.pointerId, goal: new THREE.Vector3(), at: new THREE.Vector3(), x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0, home: -1 };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!held) { if (e.pointerType === 'mouse') canvas.style.cursor = under(e.clientX, e.clientY) ? 'grab' : ''; return; }
    if (e.pointerId !== held.pointer) return;
    held.sx = e.clientX; held.sy = e.clientY;
    held.moved = Math.max(held.moved, Math.hypot(e.clientX - held.x, e.clientY - held.y));
    const { bead } = held;
    if (held.moved < 7 || bead.mode === 'held') return;
    if (bead.mode === 'strung') held.home = lift(held);
    if (bead.mode === 'loose') { bead.mode = 'held'; bead.v.set(0, 0, 0); canvas.style.cursor = 'grabbing'; }
  });
  const drop = (e) => {
    if (!held || e.pointerId !== held.pointer) return;
    const { bead, moved, home, ring } = held; const hit = held; held = null; canvas.style.cursor = '';
    if (moved < 7) {
      if (e.type === 'pointercancel') return;
      if (bead === blot) { if (bead.mode === 'loose') dive(bead); return; }
      const gap = kept.slots.indexOf(null);
      if (bead.mode === 'strung') {
        const { id } = bead; lift(hit);
        const g = ring.group.position; const a = Math.atan2(bead.p.z - g.z, bead.p.x - g.x); bead.v.set(Math.cos(a) * 5, 5, Math.sin(a) * 5); balance(id);
      } else if (bead.mode === 'loose' && gap >= 0) { w.string(bead, kept, gap, { duration: 0.6, lift: 1.6 }); setSlot(gap, bead.id); balance(bead.id); } else if (bead.mode === 'loose') bead.v.y = 5; // no room: a small hop
      return;
    }
    if (bead.mode !== 'held') return;
    if (bead === blot) {
      const over = e.type === 'pointerup' && inkSpot(hit.at); bead.mode = 'loose';
      if (over) burst(bead, over); else bead.v.clampLength(0, 11);
      return;
    }
    // Let go over a bracelet and it goes on, trading places if a bead is there; let go anywhere else and it rolls away.
    const to = target(hit.at);
    bead.mode = 'loose';
    if (to) { seatBead(bead, to, kept.slots[home] ? -1 : home, home >= 0); return; }
    bead.v.clampLength(0, 11); balance(bead.id);
  };
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
  return { dye, get blot() { return blot; }, world: w, kept, twin, twins, filled: filledCount, slots: SLOT_COUNT, get split() { return split; }, freeze(k) { frozen = k; } };
}
