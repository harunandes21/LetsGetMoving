// The belongings. Each one is built from real measurements in metres, origin at the middle of its base.
import { Group, Mesh, MeshStandardMaterial, CylinderGeometry, SphereGeometry, TorusGeometry, CapsuleGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const mats = new Map();
export const mat = (color, rough = 0.86, metal = 0) => {
  const k = color + '|' + rough + '|' + metal;
  if (!mats.has(k)) mats.set(k, new MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
  return mats.get(k);
};
const put = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
export const box = (w, h, d, c, x = 0, y = 0, z = 0, r = 0.03, rough, metal) =>
  put(new Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), c.isMaterial ? c : mat(c, rough, metal)), x, y + h / 2, z);
export const cyl = (r1, r2, h, c, x = 0, y = 0, z = 0, seg = 28, rough, metal) =>
  put(new Mesh(new CylinderGeometry(r1, r2, h, seg), c.isMaterial ? c : mat(c, rough, metal)), x, y + h / 2, z);
const group = (...p) => { const g = new Group(); g.add(...p); return g; };

export const C = { green: '#2f8a52', leaf: '#6cc56a', cream: '#f0ead9', ink: '#1d2421', kraft: '#c08a55', tape: '#dcb888', clay: '#c4603c', mustard: '#dba02f', wood: '#8a5836', teal: '#2f7f86', steel: '#b9bfbd', dark: '#2a2f2d' };

const carton = (w, h, d, tone = C.kraft) => group(
  box(w, h, d, tone, 0, 0, 0, 0.012, 0.95),
  box(w + 0.004, 0.006, 0.07, C.tape, 0, h - 0.004, 0, 0.002, 0.6),
  box(0.07, h * 0.34, 0.006, C.tape, 0, h * 0.66, d / 2, 0.002, 0.6),
  box(w * 0.3, 0.035, 0.006, '#7d5531', w * 0.24, h * 0.18, d / 2, 0.002, 0.9),
  box(w * 0.18, 0.035, 0.006, '#7d5531', w * 0.3, h * 0.3, d / 2, 0.002, 0.9));

export const make = {
  couch() {
    const c = C.clay, k = '#d4734c';
    return group(
      box(1.95, 0.26, 0.86, c, 0, 0.12, 0, 0.06), box(1.95, 0.62, 0.24, c, 0, 0.2, -0.33, 0.1),
      box(0.24, 0.46, 0.88, c, -0.86, 0.14, 0, 0.1), box(0.24, 0.46, 0.88, c, 0.86, 0.14, 0, 0.1),
      box(0.73, 0.17, 0.62, k, -0.37, 0.36, 0.08, 0.07), box(0.73, 0.17, 0.62, k, 0.37, 0.36, 0.08, 0.07),
      box(0.7, 0.36, 0.17, k, -0.37, 0.5, -0.17, 0.08), box(0.7, 0.36, 0.17, k, 0.37, 0.5, -0.17, 0.08),
      ...[[-0.85, 0.32], [0.85, 0.32], [-0.85, -0.34], [0.85, -0.34]].map(([x, z]) => cyl(0.03, 0.022, 0.13, C.wood, x, 0, z, 12)));
  },
  fridge() {
    return group(box(0.8, 1.72, 0.72, '#e9efe9', 0, 0.04, 0, 0.05, 0.38), box(0.72, 0.05, 0.6, C.dark, 0, 0, 0, 0.01),
      box(0.78, 0.012, 0.012, '#97a39d', 0, 1.2, 0.36, 0.004), box(0.035, 0.34, 0.05, C.steel, -0.3, 1.27, 0.385, 0.015, 0.3, 0.7), box(0.035, 0.6, 0.05, C.steel, -0.3, 0.52, 0.385, 0.015, 0.3, 0.7));
  },
  safe() {
    const g = group(box(0.72, 1.42, 0.62, '#26352e', 0, 0.03, 0, 0.035, 0.42, 0.35), box(0.6, 1.26, 0.03, '#2f4238', 0, 0.11, 0.315, 0.02, 0.4, 0.35),
      box(0.03, 0.2, 0.05, C.steel, -0.29, 0.3, 0.32, 0.01, 0.3, 0.8), box(0.03, 0.2, 0.05, C.steel, -0.29, 1, 0.32, 0.01, 0.3, 0.8));
    const wheel = new Mesh(new TorusGeometry(0.1, 0.016, 12, 32), mat('#d9b25a', 0.28, 0.85)); g.add(put(wheel, 0.06, 0.78, 0.375));
    for (let i = 0; i < 3; i++) { const s = cyl(0.011, 0.011, 0.27, mat('#d9b25a', 0.28, 0.85), 0.06, 0.645, 0.375, 8); s.rotation.z = i * Math.PI / 3; g.add(s); }
    const dial = cyl(0.05, 0.05, 0.04, mat('#d9b25a', 0.28, 0.85), 0.06, 1.06, 0.35, 24); dial.rotation.x = Math.PI / 2; g.add(dial);
    return g;
  },
  mattress() {
    return group(box(0.27, 1.45, 1.8, '#f3efe4', 0, 0, 0, 0.09), box(0.278, 0.02, 1.7, '#8fb8b4', 0, 0.35, 0, 0.004), box(0.278, 0.02, 1.7, '#8fb8b4', 0, 0.72, 0, 0.004), box(0.278, 0.02, 1.7, '#8fb8b4', 0, 1.09, 0, 0.004),
      box(0.02, 1.36, 1.803, '#8fb8b4', -0.07, 0.045, 0, 0.004), box(0.02, 1.36, 1.803, '#8fb8b4', 0.07, 0.045, 0, 0.004));
  },
  dresser() {
    const p = [box(1.04, 0.78, 0.5, C.wood, 0, 0.1, 0, 0.02, 0.7), box(1.1, 0.04, 0.54, '#9c6742', 0, 0.87, 0, 0.012, 0.6)];
    for (let r = 0; r < 3; r++) for (const s of [-1, 1]) p.push(box(0.47, 0.215, 0.02, '#9c6742', s * 0.25, 0.135 + r * 0.245, 0.25, 0.01, 0.7), box(0.12, 0.018, 0.03, C.mustard, s * 0.25, 0.235 + r * 0.245, 0.27, 0.006, 0.35, 0.6));
    for (const [x, z] of [[-0.46, 0.19], [0.46, 0.19], [-0.46, -0.19], [0.46, -0.19]]) p.push(cyl(0.025, 0.018, 0.11, '#5f3b23', x, 0, z, 10));
    return group(...p);
  },
  washer() {
    const g = group(box(0.68, 0.88, 0.64, '#f4f4ee', 0, 0.02, 0, 0.035, 0.42), box(0.64, 0.11, 0.015, '#d5dcd7', 0, 0.75, 0.318, 0.006, 0.5));
    const ring = new Mesh(new TorusGeometry(0.2, 0.035, 14, 40), mat(C.steel, 0.3, 0.7)); g.add(put(ring, 0, 0.42, 0.325));
    const glass = cyl(0.19, 0.19, 0.03, mat('#29434c', 0.15, 0.2), 0, 0.405, 0.32, 36); glass.rotation.x = Math.PI / 2; g.add(glass);
    const k = cyl(0.032, 0.032, 0.03, C.dark, 0.22, 0.79, 0.33, 18); k.rotation.x = Math.PI / 2; g.add(k); return g;
  },
  table() {
    return group(box(1.3, 0.05, 0.75, '#a87046', 0, 0.68, 0, 0.02, 0.6), box(1.12, 0.08, 0.6, '#8a5836', 0, 0.6, 0, 0.01),
      ...[[-0.55, 0.29], [0.55, 0.29], [-0.55, -0.29], [0.55, -0.29]].map(([x, z]) => box(0.07, 0.62, 0.07, '#8a5836', x, 0, z, 0.012)));
  },
  tv() { return group(box(1.12, 0.64, 0.05, '#171b1a', 0, 0.06, 0, 0.015, 0.4), box(1.06, 0.58, 0.01, '#2d4650', 0, 0.09, 0.026, 0.004, 0.12), box(0.4, 0.02, 0.24, C.dark, 0, 0, 0, 0.008), box(0.08, 0.08, 0.04, C.dark, 0, 0.01, 0, 0.008)); },
  lamp() {
    const shade = cyl(0.13, 0.21, 0.27, mat('#f3d79a', 0.8), 0, 1.13, 0, 32);
    return group(cyl(0.15, 0.16, 0.035, C.dark, 0, 0, 0), cyl(0.014, 0.014, 1.15, C.mustard, 0, 0.02, 0, 12, 0.35, 0.6), shade);
  },
  plant() {
    const g = group(cyl(0.2, 0.15, 0.27, C.teal, 0, 0, 0, 32, 0.5), cyl(0.175, 0.175, 0.02, '#5b4030', 0, 0.255, 0));
    const c = mat('#4f8b57'); const cap = (r, l, x, y, z, rz = 0) => { const m = put(new Mesh(new CapsuleGeometry(r, l, 8, 18), c), x, y, z); m.rotation.z = rz; g.add(m); };
    cap(0.085, 0.5, 0, 0.56, 0); cap(0.045, 0.12, 0.13, 0.52, 0, Math.PI / 2); cap(0.045, 0.17, 0.2, 0.62, 0); cap(0.04, 0.1, -0.12, 0.63, 0, Math.PI / 2); cap(0.04, 0.12, -0.18, 0.71, 0);
    const f = put(new Mesh(new SphereGeometry(0.035, 12, 10), mat('#e7628a')), 0.02, 0.9, 0.03); g.add(f); return g;
  },
  boxL() { return carton(0.62, 0.48, 0.5); },
  boxM() { return carton(0.5, 0.42, 0.45, '#b97f4a'); },
  boxS() { return carton(0.4, 0.32, 0.36, '#cb9762'); },
};
