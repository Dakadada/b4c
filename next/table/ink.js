import { THREE } from '../shared/kit3d.js';

// Dye spreading through velvet. A pour has a place, a reach that grows, and a colour; the
// shader works out its ragged wet edge from noise, so it is sharp at any size. Pours can
// overlap: each keeps flowing over the last, and a finished one becomes the new ground.
const LAYERS = 4;
const POUR_TIME = 4.2;

export function createInk() {
  const at = { value: Array.from({ length: LAYERS }, () => new THREE.Vector4()) };
  const surfaces = [];
  const pours = [];

  // Teach a velvet material to take dye. `pick(theme)` gives its colour and sheen.
  function dye(material, theme, pick) {
    const colours = (n) => Array.from({ length: n }, () => new THREE.Color());
    const uniforms = { inkAt: at, inkBase: { value: new THREE.Color() }, inkBaseSheen: { value: new THREE.Color() }, inkColour: { value: colours(LAYERS) }, inkSheen: { value: colours(LAYERS) } };
    const set = (colour, sheen, next) => { const c = pick(next); colour.set(c.colour); sheen.set(c.sheen).multiplyScalar(material.sheen); };
    set(uniforms.inkBase.value, uniforms.inkBaseSheen.value, theme);
    surfaces.push({ uniforms, set });
    const before = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      before?.call(material, shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vInk;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInk = (modelMatrix * vec4(position, 1.0)).xz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vInk;
        uniform vec4 inkAt[${LAYERS}]; uniform vec3 inkBase; uniform vec3 inkBaseSheen; uniform vec3 inkColour[${LAYERS}]; uniform vec3 inkSheen[${LAYERS}];
        vec3 inkSheenNow;
        float inkHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float inkNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(inkHash(i), inkHash(i + vec2(1, 0)), f.x), mix(inkHash(i + vec2(0, 1)), inkHash(i + vec2(1, 1)), f.x), f.y); }
        float inkFbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * inkNoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }`)
        .replace('#include <map_fragment>', `
        vec3 inkNow = inkBase; inkSheenNow = inkBaseSheen; float inkWet = 0.0;
        for (int i = 0; i < ${LAYERS}; i++) {
          float reach = inkAt[i].z; if (reach <= 0.0) continue;
          vec2 q = vInk * 0.34 + inkAt[i].w;
          // Long fingers from slow, folded noise; a feathered fringe from quick noise.
          float fingers = inkFbm(q + 1.7 * vec2(inkFbm(q * 1.4 + 3.1), inkFbm(q * 1.4 + 8.4)));
          float fringe = inkFbm(vInk * 2.6 + inkAt[i].w);
          float front = reach - distance(vInk, inkAt[i].xy) + (fingers - 0.5) * min(reach * 1.3, 11.0) + (fringe - 0.5) * 1.5;
          float in_ = smoothstep(0.0, 0.5, front);
          inkNow = mix(inkNow, inkColour[i], in_); inkSheenNow = mix(inkSheenNow, inkSheen[i], in_);
          inkWet = max(inkWet * (1.0 - in_), smoothstep(0.0, 0.3, front) * (1.0 - smoothstep(0.3, 2.4, front)));
        }
        diffuseColor.rgb = inkNow * (1.0 - 0.34 * inkWet);
        #include <map_fragment>`)
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.sheenColor = inkSheenNow * (1.0 - 0.5 * inkWet);');
    };
  }

  const write = () => {
    at.value.forEach((v, i) => { const p = pours[i]; if (p) v.set(p.x, p.z, p.reach, p.seed); else v.z = 0; });
    surfaces.forEach(({ uniforms, set }) => pours.forEach((p, i) => set(uniforms.inkColour.value[i], uniforms.inkSheen.value[i], p.theme)));
  };
  const settle = () => { const p = pours.shift(); surfaces.forEach(({ uniforms, set }) => set(uniforms.inkBase.value, uniforms.inkBaseSheen.value, p.theme)); };
  const spot = new THREE.Vector3(); const corner = new THREE.Vector3();
  return {
    dye,
    // Pour from a point on the page, far enough to cover everything the canvas shows.
    from(stage, canvas, theme, x, y, instant) {
      const c = canvas.getBoundingClientRect(); stage.screenToGround(x - c.left, y - c.top, spot);
      const far = Math.max(...[[0, 0], [stage.width, 0], [0, stage.height], [stage.width, stage.height]].map(([u, t]) => stage.screenToGround(u, t, corner).distanceTo(spot)));
      this.pour(theme, spot.x, spot.z, far, instant);
    },
    // `far` is the distance from the pour to the furthest corner that has to be covered.
    pour(theme, x, z, far, instant) {
      if (pours.length === LAYERS) settle();
      pours.push({ theme, x, z, far: far + 6.5, reach: 0.001, t: instant ? 1 : 0, seed: Math.random() * 40 });
      if (instant) while (pours.length) settle();
      write();
    },
    step(dt) {
      if (!pours.length) return;
      pours.forEach((p) => { p.t = Math.min(1, p.t + dt / POUR_TIME); p.reach = Math.max(0.001, p.far * (0.62 * p.t + 0.38 * p.t * p.t)); });
      while (pours.length && pours[0].t >= 1) settle();
      write();
    },
  };
}
