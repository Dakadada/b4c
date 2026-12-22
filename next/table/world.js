// Loose beads with simple physics, and beads strung on a ring.
import { THREE, createStage, keyLight, clamp01, ease, reducedMotion } from '../shared/kit3d.js';
import { SLOT_COUNT as SLOTS } from '../shared/beads.js';
import { fineEnvironment, fineGeometry, fineMaterial, twistedCord } from './fine.js';

const UP = new THREE.Vector3(0, 1, 0);

// Soft glassy clicks, quieter for gentler knocks. Silent until the visitor turns sound on.
export function createSound(button) {
  let ctx = null; let on = false; let last = 0;
  button.addEventListener('click', () => {
    on = !on;
    ctx ||= new AudioContext();
    ctx.resume();
    button.setAttribute('aria-pressed', String(on));
    if (on) click(1);
  });
  function click(force = 0.5) {
    if (!on || ctx.currentTime - last < 0.012) return;
    last = ctx.currentTime;
    [1, 2.7].forEach((ratio, i) => {
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.frequency.value = (1500 + Math.random() * 900) * ratio;
      gain.gain.setValueAtTime(0.07 * Math.min(1, force) / (i + 1), last);
      gain.gain.exponentialRampToValueAtTime(0.0001, last + 0.06);
      osc.connect(gain).connect(ctx.destination);
      osc.start(last); osc.stop(last + 0.07);
    });
  }
  return click;
}

export function createWorld(canvas, { r, eye, look, click = () => {}, light: lightModel = false, dprCap = 2 }) {
  const stage = createStage(canvas, { eye, look, dprCap });
  const { scene, renderer } = stage;
  scene.environment = fineEnvironment(renderer);
  renderer.shadowMap.type = THREE.PCFShadowMap; // the soft radius only works with this type
  const light = keyLight(scene, { position: [-6, 13, 5], intensity: 1.9 });
  const geometry = fineGeometry(r, lightModel);
  const beads = [];
  const world = { stage, scene, light, beads, r, limits: { near: 5, far: -5, side: () => 8 }, boxes: [], disks: [] };

  world.add = (id, x, y, z, { size = 1, material = fineMaterial(id) } = {}) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.scale.setScalar(size);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.quaternion.random();
    scene.add(mesh);
    const bead = { id, mesh, size, r: r * size, p: mesh.position.set(x, y, z), v: new THREE.Vector3(), mode: 'loose', slot: -1 };
    beads.push(bead);
    return bead;
  };

  // A ring of eighteen places. Its group can be moved, turned, and scaled freely.
  world.ring = () => {
    const group = new THREE.Group();
    const R = (SLOTS * r * 2.08) / (Math.PI * 2);
    const cord = twistedCord(R, r * 0.09);
    group.add(cord);
    scene.add(group);
    const places = Array.from({ length: SLOTS }, (_, i) => {
      const a = (i / SLOTS) * Math.PI * 2 - Math.PI / 2;
      return { p: new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R), q: new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(-Math.sin(a), 0, Math.cos(a))) };
    });
    return { group, metal: cord.userData.metal, R, places, slots: Array(SLOTS).fill(null), at: (i, out) => group.localToWorld(out.copy(places[i].p)) };
  };

  world.string = (bead, ring, slot, { delay = 0, duration = 0.7, lift = 1.4 } = {}) => {
    ring.slots[slot] = bead;
    Object.assign(bead, { mode: 'fly', ring, slot, t: -delay, duration: reducedMotion() ? 0.01 : duration, lift, from: bead.p.clone(), fromQ: bead.mesh.quaternion.clone(), s0: bead.mesh.scale.x });
  };
  world.release = (bead, vx = 0, vy = 2, vz = 0) => {
    if (bead.ring) bead.ring.slots[bead.slot] = null;
    Object.assign(bead, { mode: 'loose', ring: null, slot: -1 });
    bead.mesh.scale.setScalar(bead.size);
    bead.v.set(vx, vy, vz);
  };

  // A surplus bead shrinks away.
  world.retire = (bead) => { bead.mode = 'gone'; };

  const target = new THREE.Vector3(); const q = new THREE.Quaternion(); const axis = new THREE.Vector3(); const d = new THREE.Vector3();
  function physics(dt) {
    const loose = beads.filter((b) => b.mode === 'loose' || b.mode === 'held');
    for (const b of loose) {
      if (b.mode === 'held') continue;
      const { r } = b;
      b.v.y -= 26 * dt;
      b.p.addScaledVector(b.v, dt);
      if (b.p.y < r) {
        b.p.y = r;
        if (b.v.y < -1.4) { click(-b.v.y / 14); b.v.y *= -0.34; } else b.v.y = 0;
        const drag = Math.exp(-1.5 * dt); b.v.x *= drag; b.v.z *= drag;
        if (Math.hypot(b.v.x, b.v.z) < 0.03) b.v.x = b.v.z = 0;
      }
      const { near, far, side } = world.limits; const w = side(b.p.z) - r;
      if (Math.abs(b.p.x) > w) { b.p.x = Math.sign(b.p.x) * w; b.v.x *= -0.5; }
      if (b.p.z > near - r) { b.p.z = near - r; b.v.z *= -0.5; }
      if (b.p.z < far + r) { b.p.z = far + r; b.v.z *= -0.5; }
      for (const k of world.disks) {
        const dx = b.p.x - k.x; const dz = b.p.z - k.z; const l = Math.hypot(dx, dz) || 0.01; const over = k.r + r - l;
        if (over > 0 && b.p.y < 1.6) { const out = Math.min(over, 6 * dt); b.p.x += (dx / l) * out; b.p.z += (dz / l) * out; const toward = (b.v.x * dx + b.v.z * dz) / l; if (toward < 0) { b.v.x -= (dx / l) * toward; b.v.z -= (dz / l) * toward; } }
      }
      for (const k of world.boxes) {
        const out = [b.p.x - (k.x0 - r), (k.x1 + r) - b.p.x, b.p.z - (k.z0 - r), (k.z1 + r) - b.p.z];
        const m = Math.min(...out);
        if (m <= 0) continue;
        if (k.soft) { const i = out.indexOf(m); const a = k.soft * dt; if (i < 2) b.v.x += i ? a : -a; else b.v.z += i === 3 ? a : -a; continue; }
        // Leave by the nearest edge that is still on the table.
        const i = [0, 1, 2, 3].filter((e) => !(e === 0 && k.x0 - r * 2 < -side(b.p.z)) && !(e === 1 && k.x1 + r * 2 > side(b.p.z)) && !(e === 2 && k.z0 - r * 2 < far) && !(e === 3 && k.z1 + r * 2 > near)).sort((e, f) => out[e] - out[f])[0];
        if (i === undefined) continue;
        const push = Math.min(out[i], 8 * dt);
        if (i === 0) { b.p.x -= push; b.v.x = -Math.abs(b.v.x) * 0.5; } else if (i === 1) { b.p.x += push; b.v.x = Math.abs(b.v.x) * 0.5; } else if (i === 2) { b.p.z -= push; b.v.z = -Math.abs(b.v.z) * 0.5; } else { b.p.z += push; b.v.z = Math.abs(b.v.z) * 0.5; }
      }
    }
    for (let i = 0; i < loose.length; i++) {
      for (let j = i + 1; j < loose.length; j++) {
        const a = loose[i]; const b = loose[j];
        d.subVectors(b.p, a.p);
        const l2 = d.lengthSq();
        const reach = a.r + b.r;
        if (l2 >= reach * reach || l2 < 1e-8) continue;
        const l = Math.sqrt(l2); d.divideScalar(l);
        const over = reach - l; const ha = a.mode === 'held'; const hb = b.mode === 'held';
        if (!ha) a.p.addScaledVector(d, -over * (hb ? 1 : 0.5));
        if (!hb) b.p.addScaledVector(d, over * (ha ? 1 : 0.5));
        const rel = d.x * (b.v.x - a.v.x) + d.y * (b.v.y - a.v.y) + d.z * (b.v.z - a.v.z);
        if (rel < 0) {
          const k = -rel * 0.78;
          if (!ha) a.v.addScaledVector(d, -Math.min(4, k * 0.6));
          if (!hb) b.v.addScaledVector(d, Math.min(4, k * 0.6));
          if (rel < -0.9) click(-rel / 9);
        }
      }
    }
  }

  function place(dt) {
    for (const b of beads) {
      if (b.mode === 'loose' || b.mode === 'held') {
        const speed = Math.hypot(b.v.x, b.v.z);
        if (speed > 0.02) b.mesh.quaternion.premultiply(q.setFromAxisAngle(axis.set(b.v.z / speed, 0, -b.v.x / speed), (speed * dt) / b.r));
        continue;
      }
      if (b.mode === 'dive') continue; // the table moves this one itself
      if (b.mode === 'gone') {
        const s = b.mesh.scale.x - dt * 4;
        if (s > 0.02) b.mesh.scale.setScalar(s); else { b.mode = 'dead'; scene.remove(b.mesh); }
        continue;
      }
      const { ring, slot } = b;
      ring.at(slot, target);
      q.copy(ring.group.quaternion).multiply(ring.places[slot].q);
      const s = ring.group.scale.x;
      if (b.mode === 'fly') {
        b.t += dt;
        const k = clamp01(b.t / b.duration); const e = ease.inOutCubic(k);
        b.p.lerpVectors(b.from, target, e); b.p.y += Math.sin(Math.PI * e) * b.lift;
        b.mesh.quaternion.slerpQuaternions(b.fromQ, q, e);
        b.mesh.scale.setScalar(b.s0 + (s - b.s0) * e);
        if (k >= 1) { b.mode = 'strung'; click(0.8); world.onStrung?.(b); }
      } else { b.p.copy(target); b.mesh.quaternion.copy(q); b.mesh.scale.setScalar(s); }
    }
    for (let i = beads.length - 1; i >= 0; i--) if (beads[i].mode === 'dead') beads.splice(i, 1);
  }
  world.settle = (seconds) => { for (let t = 0; t < seconds; t += 1 / 90) physics(1 / 90); };
  world.step = (dt) => { for (let i = 0; i < 2; i++) physics(dt / 2); scene.updateMatrixWorld(); place(dt); };

  return world;
}
