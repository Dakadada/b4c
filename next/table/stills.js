import { THREE } from '../shared/kit3d.js';
import { fineEnvironment, fineGeometry, fineMaterial } from './fine.js';

// Pictures of single beads, lit like the ones on the table, for places that want the real
// bead without a running scene. Returns { id: image address }.
export function beadStills(ids, size = 240) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.environment = fineEnvironment(renderer);
  const camera = new THREE.PerspectiveCamera(20, 1, 1, 40);
  camera.position.set(0, 19, 6.5).setLength(6);
  camera.lookAt(0, 0, 0);
  const lamp = new THREE.DirectionalLight(0xfff1e0, 2.3);
  lamp.position.set(-7, 16, -4);
  const bead = new THREE.Mesh(fineGeometry(1));
  bead.rotation.set(0.5, 0, -0.75);
  scene.add(lamp, bead);
  const out = {};
  new Set(ids).forEach((id) => {
    bead.material = fineMaterial(id);
    renderer.render(scene, camera);
    out[id] = renderer.domElement.toDataURL();
  });
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
