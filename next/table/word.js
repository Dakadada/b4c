import { THREE } from '../shared/kit3d.js';
import { napTexture } from './fine.js';

// Two words laid into the velvet as one shape that can melt from the first into the second.
// Each word is stored as distances to its outline rather than as a picture: the edge is
// worked out per screen pixel, so it stays sharp at any size, and blending the two
// distances gives a clean outline at every step of the change.
const FONT = "'Sofia Sans Extra Condensed', 'Arial Narrow', sans-serif";
const SIZE = 620;
const PAD = 40;
const FAR = 1e10;

function edt1d(f, d, v, z, n) {
  v[0] = 0; z[0] = -FAR; z[1] = FAR;
  for (let q = 1, k = 0; q < n; q++) {
    let s;
    do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1);
    k++; v[k] = q; z[k] = s; z[k + 1] = FAR;
  }
  for (let q = 0, k = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = f[r] + (q - r) * (q - r); }
}
function edt(grid, w, h) {
  const n = Math.max(w, h); const f = new Float64Array(n); const d = new Float64Array(n); const z = new Float64Array(n + 1); const v = new Uint16Array(n);
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = grid[y * w + x]; edt1d(f, d, v, z, h); for (let y = 0; y < h; y++) grid[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = grid[y * w + x]; edt1d(f, d, v, z, w); for (let x = 0; x < w; x++) grid[y * w + x] = d[x]; }
}
function distances(text, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.font = `900 ${SIZE}px ${FONT}`;
  const m = g.measureText(text);
  g.fillText(text, (w - m.actualBoundingBoxRight + m.actualBoundingBoxLeft) / 2, (h + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  const px = g.getImageData(0, 0, w, h).data;
  const outside = new Float64Array(w * h); const inside = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = px[i * 4 + 3] / 255; const d = 0.5 - a;
    outside[i] = a === 1 ? 0 : a === 0 ? FAR : Math.max(0, d) ** 2;
    inside[i] = a === 1 ? FAR : a === 0 ? 0 : Math.max(0, -d) ** 2;
  }
  edt(outside, w, h); edt(inside, w, h);
  return outside.map((v, i) => Math.sqrt(inside[i]) - Math.sqrt(v));
}

// Three box blurs, close to a gaussian. A softened outline has no creases, so while one
// word is turning into the other the letters flow like liquid instead of tearing.
function soften(src, w, h, r) {
  let a = Float32Array.from(src); let b = new Float32Array(a.length);
  const pass = (from, to, n, lines, step, jump) => {
    for (let l = 0; l < lines; l++) {
      const o = l * jump; const at = (i) => from[o + Math.max(0, Math.min(n - 1, i)) * step];
      let sum = 0; for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < n; i++) { to[o + i * step] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); }
    }
  };
  for (let i = 0; i < 3; i++) { pass(a, b, w, h, 1, w); pass(b, a, h, w, w, 1); }
  return a;
}

export function createWord(scene, from, to, dye) {
  const g = document.createElement('canvas').getContext('2d'); g.font = `900 ${SIZE}px ${FONT}`;
  const box = [from, to].map((text) => { const m = g.measureText(text); return { w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent }; });
  const inkW = Math.max(...box.map((b) => b.w)); const inkH = Math.max(...box.map((b) => b.h));
  const w = Math.ceil(inkW + PAD * 2); const h = Math.ceil(inkH + PAD * 2);
  const a = distances(from, w, h); const b = distances(to, w, h);
  const softA = soften(a, w, h, 9); const softB = soften(b, w, h, 9);
  const data = new Uint16Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (h - 1 - y) * w + x; const o = (y * w + x) * 4; [a, b, softA, softB].forEach((field, n) => { data[o + n] = THREE.DataUtils.toHalfFloat(field[i]); }); }
  const map = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;

  const nap = napTexture(); nap.repeat.set(9, 5);
  const uniforms = { wordMap: { value: map }, morph: { value: 0 }, wordTall: { value: h } };
  const material = new THREE.MeshPhysicalMaterial({ color: 0x9383c4, transparent: true, bumpMap: nap, bumpScale: 1.2, roughness: 1, sheen: 0.4, sheenColor: 0xcdbcff, envMapIntensity: 0.5, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWord;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWord = uv;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vWord;\nuniform sampler2D wordMap;\nuniform float morph;\nuniform float wordTall;')
      .replace('#include <alphamap_fragment>', `
        vec4 wordD = texture2D(wordMap, vWord);
        // The change runs across the word from left to right.
        float wordK = smoothstep(0.0, 1.0, clamp(morph * 1.45 - vWord.x * 0.45, 0.0, 1.0));
        float wordFlow = smoothstep(0.0, 0.3, wordK) * smoothstep(1.0, 0.7, wordK);
        float wordEdge = mix(mix(wordD.r, wordD.g, wordK), mix(wordD.b, wordD.a, wordK), wordFlow);
        float wordAA = fwidth(vWord.y) * wordTall * 0.75;
        diffuseColor.a *= smoothstep(-wordAA, wordAA, wordEdge);
        if (diffuseColor.a < 0.004) discard;`);
  };
  dye(material);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material);
  mesh.position.y = 0.008; mesh.receiveShadow = true; mesh.renderOrder = 1; scene.add(mesh);
  return {
    ratio: inkW / inkH,
    // Centre the word at (x, z) with letters `tall` high.
    place(x, z, tall) { const s = tall / inkH; mesh.scale.set(w * s, 1, h * s); mesh.position.x = x; mesh.position.z = z; },
    set morph(k) { uniforms.morph.value = k; },
  };
}
