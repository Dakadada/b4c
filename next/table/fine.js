// Materials, light, and cloth for the bead table.
import { THREE, beadMaterial, seeded } from '../shared/kit3d.js';
import { BEADS_BY_ID } from '../shared/beads.js';

export function radial(inner, outer, stops = 0.0) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const f = g.createRadialGradient(128, 128, 128 * stops, 128, 128, 128); f.addColorStop(0, inner); f.addColorStop(0.55, inner.replace(/[\d.]+\)$/, '0.42)')); f.addColorStop(1, outer);
  g.fillStyle = f; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c);
}
// A dark plum room with large lamps that fade at the edges, so reflections roll off softly.
export function fineEnvironment(renderer) {
  const room = new THREE.Scene(); room.background = new THREE.Color(0x544a70);
  const glow = radial('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 0.25);
  [[[-4, 6.5, -2.5], 9, 0xfff6ec, 8], [[8, 1.5, 3], 13, 0xb9a7e8, 1.5], [[-2, 0.5, 9], 14, 0xffdcc0, 0.7], [[0, -6, 0], 14, 0x6a4fb0, 0.9]].forEach(([p, size, color, power]) => {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: glow, color: new THREE.Color(color).multiplyScalar(power), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    lamp.position.set(...p); lamp.lookAt(0, 0, 0); room.add(lamp);
  });
  const gen = new THREE.PMREMGenerator(renderer); const map = gen.fromScene(room, 0.015).texture; gen.dispose(); return map;
}
// A bead whose hole has a rounded lip, so light turns into it instead of stopping at an edge.
export function fineGeometry(r, light = false) {
  const around = light ? 36 : 56; const down = light ? 24 : 40;
  const hole = r * 0.15; const lip = r * 0.075; const pts = []; const cx = hole + lip;
  const cy = Math.sqrt((r - lip) ** 2 - cx * cx); const join = Math.atan2(cy, cx);
  for (let i = 0; i <= 8; i++) { const a = -Math.PI + (i / 8) * (Math.PI - join); pts.push([cx + Math.cos(a) * lip, -cy + Math.sin(a) * lip]); }
  for (let i = 1; i < down; i++) { const a = -join + (2 * join * i) / down; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  for (let i = 0; i <= 8; i++) { const a = join + (i / 8) * (Math.PI - join); pts.push([cx + Math.cos(a) * lip, cy + Math.sin(a) * lip]); }
  pts.push([hole, -cy]);
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), around);
}
const cache = new Map();
export function fineMaterial(id) {
  if (cache.has(id)) return cache.get(id);
  const m = beadMaterial(id).clone(); const bead = BEADS_BY_ID[id]; const c = new THREE.Color(bead.color);
  if (bead.category === 'metallic') Object.assign(m, { roughness: Math.max(0.2, m.roughness), envMapIntensity: 1.9 });
  if (bead.category === 'pearly') { m.color.copy(c).multiplyScalar(0.8); Object.assign(m, { roughness: 0.36, sheen: 0, clearcoat: 0.9, clearcoatRoughness: 0.14, iridescence: 0.55, iridescenceIOR: 1.45, envMapIntensity: 0.85 }); m.iridescenceThicknessRange = [180, 420]; }
  if (bead.category === 'kaleidoscopic') Object.assign(m, { envMapIntensity: 1.5, clearcoat: 1, clearcoatRoughness: 0.06 });
  if (bead.category === 'solid') Object.assign(m, { roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.22, envMapIntensity: 0.9 });
  cache.set(id, m); return m;
}
// A larger glass bead with the next theme's ink turning inside it.
export function inkMaterial() {
  const uniforms = { inkTint: { value: new THREE.Color() }, inkClock: { value: 0 } };
  const material = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.1 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGlass;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvGlass = position;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vGlass; uniform vec3 inkTint; uniform float inkClock; float inkVein;`)
      .replace('#include <map_fragment>', `
      vec3 s = vGlass * 5.0;
      for (int i = 1; i < 5; i++) { float n = float(i); s += vec3(sin(s.y * n * 0.7 + inkClock), sin(s.z * n * 0.7 + inkClock * 0.8), sin(s.x * n * 0.7 - inkClock * 0.6)) * (0.7 / n); }
      inkVein = smoothstep(-0.9, 0.9, sin(s.x + s.y + s.z));
      diffuseColor.rgb = mix(inkTint * 0.22, mix(inkTint, vec3(1.0), 0.3), inkVein);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += inkTint * inkVein * 0.4;');
  };
  return { material, uniforms };
}
// Three gold strands twisted into one cord.
export function twistedCord(R, r) {
  const gold = new THREE.MeshStandardMaterial({ color: 0xe0b24a, metalness: 0.95, roughness: 0.3, envMapIntensity: 1.7 });
  const group = new THREE.Group();
  for (let s = 0; s < 3; s++) {
    const pts = Array.from({ length: 420 }, (_, i) => { const a = (i / 420) * Math.PI * 2; const t = a * 46 + (s * Math.PI * 2) / 3; const o = R + Math.cos(t) * r * 0.55; return new THREE.Vector3(Math.cos(a) * o, Math.sin(t) * r * 0.55, Math.sin(a) * o); });
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 1100, r * 0.62, 7, true), gold);
    mesh.castShadow = true; group.add(mesh);
  }
  group.userData.metal = gold;
  return group;
}
// The velvet everything lies on.
export function velvet() {
  const nap = napTexture(); nap.repeat.set(34, 34);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: nap, bumpMap: nap, bumpScale: 1.2, roughness: 1, sheen: 0.45, sheenRoughness: 0.5, envMapIntensity: 0.35 }));
  cloth.receiveShadow = true; return cloth;
}
export function napTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); const im = g.createImageData(512, 512); const rnd = seeded(18);
  for (let i = 0; i < im.data.length; i += 4) { const v = 178 + rnd() * 77; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
// Soft darkness where each bead meets the cloth.
export function contactShadows(scene, max) {
  const map = radial('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 0.1);
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0b0615, map, transparent: true, opacity: 0.62, depthWrite: false }), max);
  mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh); const m = new THREE.Matrix4();
  return (list, r) => { let n = 0; for (const o of list) { if (!o.visible) continue; const h = Math.max(0, o.position.y / o.scale.x - r); const s = Math.max(0, 1 - h / 1.8) * r * 2.7 * o.scale.x; if (s <= 0) continue; m.makeScale(s, 1, s).setPosition(o.position.x + 0.05, 0.02, o.position.z + 0.03); mesh.setMatrixAt(n++, m); } mesh.count = n; mesh.instanceMatrix.needsUpdate = true; return mesh.material; };
}
