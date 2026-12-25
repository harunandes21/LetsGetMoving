// One moving day, 7 AM to 9 PM. t runs 0 to 1 and belongs to the scroll.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D, Color, Fog, Vector3, MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial,
  PlaneGeometry, CylinderGeometry, CapsuleGeometry, SphereGeometry, IcosahedronGeometry, TorusGeometry, BufferGeometry, Float32BufferAttribute, CanvasTexture,
  DirectionalLight, HemisphereLight, PointLight, PCFShadowMap, SRGBColorSpace, ACESFilmicToneMapping, MathUtils,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { make, box, cyl, mat, C } from './items.js';

const { lerp, clamp, smoothstep } = MathUtils;
const span = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const io = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const out = (x) => 1 - Math.pow(1 - x, 3);
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const L = 86;                        // metres between the two front doors
const BED = 0.98;                    // height of the truck floor

// name, place in the truck, place on the kerb, turn on the kerb, place in the new yard, turn there
const LOAD = [
  ['fridge',   [2.02, 0, -0.28],    [2.5, 0, 4.1], -0.35, [-3.5, -5.0], 0.25],
  ['mattress', [1.42, 0, -0.02],    [-3.35, 0, 4.15], 1.2, [3.35, -5.1], 1.45],
  ['safe',     [0.86, 0, 0.2],      [1.45, 0, 4.75], 0.22, [-2.45, -4.5], -0.2],
  ['couch',    [-0.55, 0, 0.12],    [-0.55, 0, 4.7], 0.06, [0.45, -4.1], -0.05],
  ['dresser',  [-2.08, 0, 0.05],    [-2.3, 0, 5.15], 0.3, [2.35, -4.6], -0.18],
  ['boxL',     [0.08, 0.86, 0.1],   [3.3, 0, 5.2], 0.5, [-3.3, -3.75], 0.3],
  ['boxL',     [-0.62, 0.86, 0.12], [0.55, 0, 5.75], -0.2, [-1.55, -3.6], -0.25],
  ['boxM',     [-1.22, 0.86, 0.1],  [1.15, 0, 5.75], 0.35, [-2.15, -3.4], 0.4],
  ['boxM',     [-1.92, 0.92, 0.05], [0.6, 0.48, 5.72], 0.1, [-1.6, -3.62, 0.48], 0.15],
  ['boxS',     [0.1, 1.35, 0.1],    [3.32, 0.48, 5.2], 0.1, [-3.25, -3.75, 0.48], -0.1],
  ['boxS',     [-0.42, 1.35, 0.1],  [2.35, 0, 5.6], -0.5, [-2.8, -3.1], 0.7],
  ['plant',    [-2.36, 0.92, 0.1],  [-1.35, 0, 5.8], 0.4, [1.7, -3.7], 0.2],
];

export function createScene(canvas, { small = false } = {}) {
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { return null; }
  renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), cam = new PerspectiveCamera(30, 1, 0.5, 420);
  scene.fog = new Fog('#ffffff', 34, 190);

  /* ---------- sky ---------- */
  const skyU = { top: { value: new Color() }, low: { value: new Color() }, glow: { value: new Color() }, sun: { value: new Vector3() }, stars: { value: 0 }, asp: { value: 1 } };
  const sky = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ depthTest: false, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,1.,1.); }',
    fragmentShader: `varying vec2 v; uniform vec3 top,low,glow,sun; uniform float stars,asp;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      void main(){ float y=smoothstep(sun.z-.02,1.02,v.y); vec3 c=mix(low,top,pow(y,.8));
        vec2 d=(v-sun.xy)*vec2(asp,1.); float r=length(d); c+=glow*(exp(-r*5.)*.55+smoothstep(.047,.043,r)*.9);
        vec2 g=v*vec2(asp,1.)*46., i=floor(g); float n=h(i); vec2 f=fract(g)-.5-(vec2(h(i+3.),h(i+7.))-.5)*.7;
        c+=stars*step(.86,n)*smoothstep(.055,.0,length(f))*(.35+.65*h(i+9.))*smoothstep(.0,.35,y);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  /* ---------- light ---------- */
  const hemi = new HemisphereLight('#fff', '#b98d62', 1), sun = new DirectionalLight('#fff', 3), fill = new DirectionalLight('#cfe3ff', 0.35);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1536 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 11, bottom: -9, near: 1, far: 70 });
  scene.add(hemi, sun, sun.target, fill, fill.target);

  /* ---------- ground ---------- */
  const flat = (w, d, c, x, y, z) => { const m = new Mesh(new PlaneGeometry(w, d), mat(c, 0.97)); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m; };
  flat(700, 420, '#d2a679', L / 2, -0.02, -60);
  flat(700, 4.9, '#4b4d4e', L / 2, 0, 0.15);
  flat(700, 0.1, '#ece4cf', L / 2, 0.004, -2.05); flat(700, 0.1, '#ece4cf', L / 2, 0.004, 2.35);
  for (const z of [-2.95, 3.35]) { const w = box(300, 0.1, 1, '#d9cdb7', L / 2, -0.02, z, 0.02); w.castShadow = false; scene.add(w); }
  const dash = new InstancedMesh(new PlaneGeometry(1.5, 0.11).rotateX(-Math.PI / 2), mat('#e8b93c', 0.9), 70), o3 = new Object3D();
  for (let i = 0; i < 70; i++) { o3.position.set(-45 + i * 2.9, 0.006, -1.55); o3.updateMatrix(); dash.setMatrixAt(i, o3.matrix); } scene.add(dash);

  /* ---------- mountains: three ridges, the far one the Catalinas ---------- */
  const ridge = (z, h, base, seed, color, step) => {
    const r = seeded(seed), n = 150, W = 760, pts = []; const ph = [r() * 9, r() * 9, r() * 9, r() * 9];
    const H = (u) => base + h * (0.46 + 0.34 * Math.sin(u * 5.1 + ph[0]) * Math.sin(u * 2.3 + ph[1]) + 0.13 * Math.abs(Math.sin(u * 13 + ph[2])) + 0.07 * Math.sin(u * 47 + ph[3]));
    const pos = [];
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, xa = (a - 0.5) * W, xb = (b - 0.5) * W, ya = H(a * step), yb = H(b * step), za = Math.sin(i * 1.7) * 7, zb = Math.sin((i + 1) * 1.7) * 7;
      pos.push(xa, -1, 9 + za, xb, -1, 9 + zb, xb, yb, 0, xa, -1, 9 + za, xb, yb, 0, xa, ya, 0); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const m = new Mesh(g, new MeshStandardMaterial({ color, roughness: 1, flatShading: true })); m.position.set(L / 2, 0, z); scene.add(m); return m;
  };
  ridge(-230, 38, 1, 41, '#8a7f9c', 4.4); ridge(-150, 15, -1, 977, '#a37f74', 6.2); ridge(-86, 5, -1.4, 5531, '#b0855f', 9);

  /* ---------- desert plants ---------- */
  const rib = (r, h, y, x = 0, z = 0) => { const g = new CapsuleGeometry(r, h, small ? 4 : 8, small ? 20 : 28); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.07 * Math.cos(a * 14); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g.translate(x, y, z); };
  const elbow = (r, R, x, y, s) => { const g = new TorusGeometry(R, r, 12, 12, Math.PI / 2); g.rotateZ(s > 0 ? -Math.PI / 2 : Math.PI); return g.translate(x + s * 0, y, 0); };
  const strip = (g) => { const c = g.index ? g.toNonIndexed() : g; c.deleteAttribute('uv'); return c; };
  const saguaro = (arms) => mergeGeometries([rib(0.24, 3.6, 2.0), ...arms.flatMap(([s, y, h]) => [elbow(0.15, 0.42, s * 0.24, y + 0.42, s), rib(0.15, h, y + 0.42 + h / 2, s * 0.66)])].map(strip));
  const r = seeded(20261), field = (geo, m, n, place) => { const im = new InstancedMesh(geo, m, n); im.castShadow = im.receiveShadow = true; for (let i = 0; i < n; i++) { place(o3, i); o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); } im.frustumCulled = false; scene.add(im); };
  const cactus = mat('#557f55', 0.9);
  const free = (z0, z1, tallOne) => { let x, z; do { x = -24 + r() * (L + 48); z = z0 - r() * z1; } while ((x < 11 && x > -26 && z > (tallOne ? -60 : -15)) || (x > L - 27 && x < L + 11 && z > (tallOne ? -60 : -15))); return [x, z]; };
  [[[1, 1.5, 1.0], [-1, 1.9, 0.7]], [[1, 1.8, 0.6]], [[-1, 1.3, 1.3], [1, 2.1, 0.5]]].forEach((a) => field(saguaro(a), cactus, small ? 11 : 17, (o) => { const [x, z] = free(-6, 38, true), s = 0.75 + r() * 0.65; o.position.set(x, 0, z); o.rotation.set(0, r() * 6, 0); o.scale.setScalar(s); }));
  const bush = mergeGeometries([[0, 0.3, 0, 0.42], [0.36, 0.22, 0.1, 0.3], [-0.3, 0.2, 0.16, 0.32], [0.05, 0.2, -0.3, 0.3]].map(([x, y, z, s]) => new IcosahedronGeometry(s, 1).translate(x, y, z)));
  field(bush, new MeshStandardMaterial({ color: '#8b9660', roughness: 1, flatShading: true }), small ? 80 : 120, (o, i) => { const [x, z] = i < 28 ? [12 + r() * (L - 24), 4.6 + r() * 1.6] : free(-4.4, 46), s = i < 28 ? 0.35 + r() * 0.4 : 0.6 + r() * 0.9; o.position.set(x, 0, z); o.rotation.set(0, r() * 6, 0); o.scale.set(s, s * (0.7 + r() * 0.4), s); });
  field(new IcosahedronGeometry(0.3, 0), new MeshStandardMaterial({ color: '#b98a66', roughness: 1, flatShading: true }), small ? 80 : 110, (o, i) => { const [x, z] = i < 40 ? [12 + r() * (L - 24), 6.4 + r() * 2.2] : free(-4, 40), s = 0.25 + r() * r() * 2; o.position.set(x, 0.02, z); o.rotation.set(r(), r() * 6, r()); o.scale.set(s, s * 0.6, s); });
  const pad = mergeGeometries([[0, 0.28, 0, 0], [0.24, 0.58, 0.02, -0.5], [-0.2, 0.62, -0.02, 0.45], [0.08, 0.86, 0.03, 0.1]].map(([x, y, z, a]) => new SphereGeometry(0.25, 18, 12).scale(0.8, 1.05, 0.24).rotateZ(a).translate(x, y, z)));
  field(pad, mat('#6f9a62', 0.9), 34, (o, i) => { const [x, z] = i < 8 ? [14 + r() * (L - 28), 4.7 + r()] : free(-4.4, 20), s = 0.7 + r() * 0.7; o.position.set(x, 0, z); o.rotation.set(0, (r() - 0.5) * 1.6, 0); o.scale.setScalar(s); });

  /* ---------- houses: flat roofs, vigas, stucco ---------- */
  const lit = [];
  const house = (x, wall, trim, door, flip) => {
    const g = new Group(), glass = new MeshStandardMaterial({ color: '#3c5560', roughness: 0.25, emissive: '#ffb257', emissiveIntensity: 0 }); lit.push(glass);
    const win = (wx, wy, wz, w, h) => g.add(box(w + 0.2, h + 0.2, 0.12, trim, wx, wy - 0.1, wz, 0.02), box(w, h, 0.14, glass, wx, wy, wz + 0.02, 0.01), box(0.05, h, 0.17, trim, wx, wy, wz + 0.02, 0.01), box(w, 0.05, 0.17, trim, wx, wy + h / 2, wz + 0.02, 0.01), box(w + 0.34, 0.09, 0.26, trim, wx, wy - 0.17, wz + 0.04, 0.02));
    g.add(box(7.4, 3.35, 5, wall, 0, 0, -2.6, 0.13), box(3.6, 2.75, 4.4, wall, 5, 0, -2.4, 0.13), box(3.1, 3.95, 3.6, wall, -2.35, 0, -3, 0.13));
    g.add(box(7.1, 0.1, 4.6, '#b9a78c', 0, 3.3, -2.6, 0.02));
    for (let i = 0; i < 9; i++) { const v = cyl(0.075, 0.075, 0.5, '#6d4a30', -3.1 + i * 0.78, 0, 0, 12); v.rotation.x = Math.PI / 2; v.position.set(-3.1 + i * 0.78, 2.92, 0.12); g.add(v); }
    // the porch
    g.add(box(2.5, 0.14, 1.5, '#cdb596', 0.75, 0, 0.6, 0.02), box(2.7, 0.2, 1.7, '#7a5336', 0.75, 2.5, 0.65, 0.03), cyl(0.09, 0.1, 2.4, '#7a5336', -0.4, 0.12, 1.3, 14), cyl(0.09, 0.1, 2.4, '#7a5336', 1.9, 0.12, 1.3, 14));
    g.add(box(1.24, 2.26, 0.12, trim, 0.75, 0.1, -0.1, 0.02), box(1.02, 2.12, 0.14, door, 0.75, 0.13, -0.06, 0.02), box(0.74, 0.7, 0.03, glass, 0.75, 1.34, 0.02, 0.01), cyl(0.04, 0.04, 0.06, '#d9b25a', 1.12, 1.05, 0.03, 12));
    win(-2.35, 1.15, -0.1, 1.5, 1.15); win(2.85, 1.25, -0.1, 0.8, 1.05); win(5.1, 1.1, -0.2, 1.7, 1.05);
    const lantern = new MeshStandardMaterial({ color: '#f7e2b5', emissive: '#ffb257', emissiveIntensity: 0 }); lit.push(lantern); g.add(box(0.14, 0.26, 0.14, lantern, 1.62, 1.75, 0.02, 0.02));
    for (const [px, pz, s] of [[-4.3, 0.5, 1.5], [3.6, 0.6, 1.1]]) { const p = make.plant(); p.scale.setScalar(s); p.position.set(px, 0, pz); g.add(p); }
    g.scale.x = flip ? -1 : 1; g.position.set(x, 0, -7); scene.add(g); return g;
  };
  house(-0.6, '#dcb48b', '#7f9f9a', C.teal); house(L + 0.4, '#e7d3b4', '#a9553a', '#2f6d8a', true);
  const path = box(1.6, 0.05, 3.2, '#cdb596', L - 0.35, -0.01, -5, 0.02); scene.add(path);
  const porch = new PointLight('#ffb45e', 0, 15, 1.7); porch.position.set(L - 0.4, 2.6, -4.6); scene.add(porch);

  /* ---------- lettering drawn on canvas ---------- */
  const paint = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const tx = new CanvasTexture(c); tx.colorSpace = SRGBColorSpace; tx.anisotropy = 8; const draw = (...a) => { fn(c.getContext('2d'), w, h, ...a); tx.needsUpdate = true; }; draw(); return { tx, draw }; };
  const side = paint(1280, 560, (x, w, h, logo) => {
    x.fillStyle = C.cream; x.fillRect(0, 0, w, h); x.fillStyle = C.green; x.fillRect(0, h - 66, w, 66); x.fillStyle = C.leaf; x.fillRect(0, h - 82, w, 16);
    if (logo) { const k = 940 / logo.width; x.drawImage(logo, 170, 62, 940, logo.height * k); }
    x.fillStyle = C.ink; x.font = '800 84px Overpass, Arial, sans-serif'; x.textAlign = 'center'; x.fillText('(520) 232-4722', w / 2, 432);
  });
  const sign = paint(1024, 460, (x, w, h) => {
    x.fillStyle = '#1c6b43'; x.beginPath(); x.roundRect(0, 0, w, h, 44); x.fill(); x.strokeStyle = '#f7f5ec'; x.lineWidth = 12; x.beginPath(); x.roundRect(18, 18, w - 36, h - 36, 32); x.stroke();
    x.fillStyle = '#f7f5ec'; x.textAlign = 'left'; x.font = '800 148px Overpass, Arial, sans-serif'; x.fillText('Your new', 74, 190); x.fillText('front door', 74, 350);
    x.lineWidth = 34; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(852, 366); x.lineTo(852, 120); x.moveTo(782, 194); x.lineTo(852, 118); x.lineTo(922, 194); x.stroke();
  });

  /* ---------- the sign over the road ---------- */
  const gantry = new Group();
  gantry.add(cyl(0.13, 0.16, 6.6, C.steel, 0, 0, -3.9, 18, 0.5, 0.5), box(0.18, 0.18, 5.4, C.steel, 0, 6.1, -1.4, 0.03, 0.5, 0.5));
  const board = new Mesh(new PlaneGeometry(5.1, 2.29), new MeshStandardMaterial({ map: sign.tx, transparent: true, roughness: 0.6 })); board.position.set(0.1, 5.35, -3.6); board.castShadow = true;
  gantry.add(board, cyl(0.13, 0.16, 6.6, C.steel, 2.6, 0, -3.9, 18, 0.5, 0.5)); gantry.children[1].visible = false;
  gantry.position.set(L * 0.52, 0, -1.2); scene.add(gantry);

  /* ---------- the truck, after the one in the logo ---------- */
  const truck = new Group(), body = new Group(); truck.add(body); scene.add(truck);
  const cream = mat(C.cream, 0.55), inner = mat('#c9b894', 0.95);
  body.add(box(8.0, 0.2, 1.1, C.dark, 0.95, 0.62, 0, 0.03, 0.7), box(5.6, 0.14, 2.22, C.green, 0, BED - 0.14, 0, 0.03, 0.5));
  body.add(box(5.6, 2.46, 0.07, cream, 0, BED, -1.075, 0.02), box(0.07, 2.46, 2.2, cream, 2.765, BED, 0, 0.02), box(0.07, 2.46, 2.2, cream, -2.765, BED, 0, 0.02), box(5.68, 0.1, 2.26, C.green, 0, BED + 2.44, 0, 0.04, 0.5));
  body.add(box(5.46, 0.03, 2.1, '#a5784e', 0, BED, 0, 0.004, 0.9), box(5.46, 2.4, 0.02, inner, 0, BED + 0.02, -1.03, 0.004));
  for (let i = 0; i < 9; i++) body.add(box(0.06, 2.38, 0.03, '#b09c74', -2.5 + i * 0.625, BED + 0.02, -1.01, 0.01));
  body.add(box(0.12, 2.46, 0.12, C.green, 2.74, BED, 1.05, 0.03, 0.5), box(0.12, 2.46, 0.12, C.green, -2.74, BED, 1.05, 0.03, 0.5), box(5.6, 0.16, 0.1, C.green, 0, BED + 2.3, 1.07, 0.02, 0.5));
  const panel = new Mesh(new PlaneGeometry(5.38, 2.34), new MeshStandardMaterial({ map: side.tx, roughness: 0.55 })); panel.geometry.translate(0, -1.17, 0); panel.position.set(0, BED + 2.34, 1.085); panel.castShadow = true; body.add(panel);
  const G2 = mat(C.leaf, 0.42);
  body.add(box(1.86, 1.12, 2.06, G2, 3.86, 0.72, 0, 0.16), box(1.42, 1.18, 1.96, G2, 3.62, 1.66, 0, 0.2), box(0.5, 0.62, 2.0, G2, 4.62, 0.74, 0, 0.14));
  const gl = mat('#20343a', 0.12, 0.1);
  body.add(box(0.86, 0.66, 0.05, gl, 3.68, 1.98, 0.972, 0.05), box(0.86, 0.66, 0.05, gl, 3.68, 1.98, -0.972, 0.05));
  const ws = box(0.05, 0.78, 1.66, gl, 0, 0, 0, 0.03); ws.position.set(4.335, 2.24, 0); body.add(ws);
  body.add(box(0.03, 1.5, 0.012, '#4ea351', 4.22, 0.9, 1.03, 0.004), box(0.03, 1.5, 0.012, '#4ea351', 3.12, 0.9, 1.03, 0.004), box(0.2, 0.045, 0.05, C.dark, 3.34, 1.62, 1.035, 0.015), box(0.16, 0.36, 0.1, C.dark, 4.36, 1.95, 1.17, 0.03), box(0.2, 0.26, 2.12, C.steel, 4.88, 0.46, 0, 0.06, 0.4, 0.6), box(0.06, 0.3, 1.1, C.dark, 4.86, 0.96, 0, 0.02));
  const lampM = new MeshStandardMaterial({ color: '#fff6dc', emissive: '#ffe2a6', emissiveIntensity: 0.1, roughness: 0.3 }), tail = new MeshStandardMaterial({ color: '#b5372a', emissive: '#ff3b22', emissiveIntensity: 0.1 });
  for (const s of [-1, 1]) body.add(box(0.07, 0.22, 0.32, lampM, 4.87, 0.95, s * 0.78, 0.03), box(0.05, 0.24, 0.14, tail, -2.82, 0.8, s * 0.96, 0.02));
  const wheels = [];
  for (const x of [-1.75, 3.75]) for (const s of [-1, 1]) {
    const w = new Group(), tyre = new Mesh(new CylinderGeometry(0.5, 0.5, 0.32, 40), mat('#232625', 0.95)); tyre.rotation.x = Math.PI / 2; tyre.castShadow = true;
    const hub = new Mesh(new CylinderGeometry(0.27, 0.27, 0.34, 28), mat('#dfe3df', 0.4, 0.4)); hub.rotation.x = Math.PI / 2; w.add(tyre, hub);
    for (let i = 0; i < 6; i++) { const b = new Mesh(new CylinderGeometry(0.035, 0.035, 0.36, 10), mat('#6d7571', 0.5, 0.5)); b.rotation.x = Math.PI / 2; b.position.set(Math.cos(i * 1.047) * 0.17, Math.sin(i * 1.047) * 0.17, 0); w.add(b); }
    w.position.set(x, 0.5, s * 0.92); truck.add(w); wheels.push(w);
    if (x > 0) { const arch = new Mesh(new CylinderGeometry(0.62, 0.62, 0.36, 40, 1, false, Math.PI / 2, Math.PI), mat(C.dark, 0.9)); arch.rotation.x = Math.PI / 2; arch.position.set(x, 0.5, s * 0.86); body.add(arch); }
  }
  const beam = new PointLight('#ffe0a0', 0, 13, 1.6); beam.position.set(6.4, 1, 0.4); truck.add(beam);

  /* ---------- the belongings ---------- */
  const things = LOAD.map(([kind, a, k, turn, y, yTurn], i) => { const g = make[kind](); scene.add(g); return { g, i, a: new Vector3(a[0], BED + 0.03 + a[1], a[2]), k: new Vector3(k[0], k[1] + 0.08 * (k[2] < 3.9 ? 1 : 0), k[2]), turn, y: new Vector3(L + y[0], y[2] || 0, y[1]), yTurn }; });

  /* ---------- the day ---------- */
  const K = (at, top, low, sunC, sunI, dir, hemiI, hemiSky, scr, glow, stars) => ({ at, top: new Color(top), low: new Color(low), sunC: new Color(sunC), sunI, dir: new Vector3(...dir).normalize(), hemiI, hemiSky: new Color(hemiSky), scr, glow: new Color(glow), stars });
  const day = [
    K(0,    '#86bfd3', '#ffdcb0', '#ffd3a1', 3.3, [-0.75, 0.62, 0.72], 1.15, '#dcecf2', [0.12, 0.60], '#ffcf90', 0),
    K(0.4,  '#4ba3cf', '#cfe9ea', '#fff1da', 3.7, [-0.25, 1, 0.55], 1.3, '#e2f1f8', [0.40, 0.97], '#fff2cf', 0),
    K(0.62, '#6aa6c4', '#ffe0a8', '#ffd39a', 3.4, [0.55, 0.62, 0.6], 1.1, '#dfe9ee', [0.80, 0.80], '#ffdc9c', 0),
    K(0.77, '#5a5f9c', '#ff9a63', '#ff9a58', 2.7, [0.85, 0.34, 0.5], 0.85, '#c9b9d6', [0.88, 0.50], '#ff9d5c', 0.05),
    K(0.90, '#1b2350', '#8a5a80', '#c98fae', 1.1, [0.3, 0.6, 0.7], 0.65, '#8f95cc', [0.92, 0.30], '#7a4a5a', 0.6),
    K(1,    '#0b1230', '#2f3c6c', '#9db4ec', 1.0, [-0.35, 0.8, 0.6], 0.55, '#7c8fce', [0.80, 0.86], '#6f7fae', 1),
  ];
  // camera: how many metres must fit across and up, where from, looking at what
  const shots = [
    { at: 0,    W: 10.8, H: 8.6, dir: [-0.30, 0.20, 1], look: [0.5, 1.5, 1.6] },
    { at: 0.24, W: 9.0,  H: 7.0, dir: [-0.16, 0.16, 1], look: [0.5, 1.7, 0.9] },
    { at: 0.38, W: 10.4, H: 7.4, dir: [0.12, 0.10, 1],  look: [0.9, 1.7, 0.4] },
    { at: 0.55, W: 11.6, H: 8.4, dir: [0.42, 0.07, 1],  look: [1.3, 2.1, 0] },
    { at: 0.70, W: 11.4, H: 8.2, dir: [0.16, 0.11, 1],  look: [0.7, 1.7, 0.3] },
    { at: 0.82, W: 10.2, H: 7.8, dir: [-0.12, 0.17, 1], look: [0.5, 1.5, 0.8] },
    { at: 1,    W: 9.6,  H: 6.6, dir: [0.10, 0.12, 1],  look: [0.1, 1.55, -4.2] },
  ];
  const pick = (list, t) => { let i = 0; while (i < list.length - 2 && t > list[i + 1].at) i++; const a = list[i], b = list[i + 1]; return [a, b, clamp((t - a.at) / (b.at - a.at), 0, 1)]; };

  let W = 1, H = 1, quality = 1, lost = false;
  const api = { lost: false, info: renderer.info };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = api.lost = true; api.onlost && api.onlost(); });
  api.size = (w, h) => { W = w; H = h; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 2 : 1.75) * quality); renderer.setSize(w, h, false); };
  api.soften = () => { if (quality > 0.6) { quality *= 0.82; api.size(W, H); return true; } return false; };
  api.logo = (img) => side.draw(img);
  api.fonts = () => { sign.draw(); };
  api.truck = truck; api.openSide = () => { panel.visible = false; };

  const v = new Vector3(), p = new Vector3(), tgt = new Vector3(), c1 = new Color(), c2 = new Color();
  // pose: { light, shot } lets the studio borrow another hour or another camera
  api.draw = (t, pose) => {
    if (lost) return; const hour = pose ? pose.light : t;
    // the truck
    const go = io(span(t, 0.43, 0.70)), leave = Math.pow(span(t, 0.865, 0.975), 2.1);
    const x = go * L + leave * 24, speed = Math.sin(Math.PI * span(t, 0.43, 0.70));
    truck.position.x = x; truck.visible = leave < 0.999;
    wheels.forEach((w) => { w.rotation.z = -x / 0.5; });
    body.position.y = Math.sin(x * 1.9) * 0.014 * speed; body.rotation.z = (go > 0 && go < 1 ? Math.cos(Math.PI * span(t, 0.43, 0.70)) * 0.012 : 0);
    const open = (1 - io(span(t, 0.355, 0.42))) + io(span(t, 0.705, 0.75)) - io(span(t, 0.845, 0.875));
    panel.scale.y = side.tx.repeat.y = Math.max(0.045, 1 - open * 0.955);  // rolls up like a shutter, lettering and all

    // the belongings: up, over, in. Later the same road backwards.
    const n = things.length;
    for (const th of things) {
      const g = th.g, a0 = 0.045 + (th.i / n) * 0.235, a = span(t, a0, a0 + 0.075), b0 = 0.752 + ((n - 1 - th.i) / n) * 0.062, b = span(t, b0, b0 + 0.045), c0 = 0.895 + (th.i / n) * 0.05, c = io(span(t, c0, c0 + 0.045));
      if (b <= 0) {                                     // kerb to truck
        const s = io(span(a, 0, 0.62)), q = io(span(a, 0.55, 1));
        v.copy(th.a).x += x; p.set(lerp(th.k.x, th.a.x + x, s), lerp(th.k.y, th.a.y, out(span(a, 0, 0.55))) + Math.sin(Math.PI * s) * 0.22, lerp(lerp(th.k.z, 2.15, s), th.a.z, q));
        g.position.copy(a >= 1 ? v : p); g.rotation.set(0, lerp(th.turn, 0, s), Math.sin(Math.PI * s) * 0.09);
        if (a >= 1) g.position.y += body.position.y;
      } else {                                          // truck to kerb, then to the yard
        const s = io(span(b, 0, 0.45)), q = io(span(b, 0.38, 1));
        p.set(lerp(th.a.x + L, th.k.x + L, q), lerp(th.a.y, th.k.y, q) + Math.sin(Math.PI * q) * 0.15, lerp(lerp(th.a.z, 2.15, s), th.k.z, q));
        g.position.lerpVectors(p, th.y, c); g.position.y += Math.sin(Math.PI * c) * 1.5;
        g.rotation.set(0, lerp(lerp(0, th.turn, q), th.yTurn, c), Math.sin(Math.PI * c) * 0.12);
      }
    }

    // the light
    const [a, b, m] = pick(day, hour);
    skyU.top.value.lerpColors(a.top, b.top, m); skyU.low.value.lerpColors(a.low, b.low, m); skyU.glow.value.lerpColors(a.glow, b.glow, m); skyU.stars.value = lerp(a.stars, b.stars, m); skyU.asp.value = W / H;
    scene.fog.color.lerpColors(a.low, b.low, m); sun.color.lerpColors(a.sunC, b.sunC, m); sun.intensity = lerp(a.sunI, b.sunI, m);
    hemi.color.lerpColors(a.hemiSky, b.hemiSky, m); hemi.intensity = lerp(a.hemiI, b.hemiI, m);
    const night = smoothstep(hour, 0.74, 0.92); hemi.groundColor.lerpColors(c1.set('#c1976c'), c2.set('#3d3f66'), night);
    lit.forEach((q, i) => { q.emissiveIntensity = night * (i % 2 ? 3.2 : 1.9); }); porch.intensity = night * 46;
    lampM.emissiveIntensity = 0.1 + night * 3; tail.emissiveIntensity = 0.1 + night * 2.2; beam.intensity = night * 14;

    // the camera
    const [s0, s1, f] = pose ? [pose.shot, pose.shot, 0] : pick(shots, t), e = f * f * (3 - 2 * f), asp = W / H, tall = asp < 0.9;
    const home = smoothstep(t, 0.84, 0.97), cx = lerp(x, L, home > 0 || leave > 0 ? 1 : 0);
    tgt.set(lerp(s0.look[0], s1.look[0], e) * (tall ? 0.8 : 1) + cx, lerp(s0.look[1], s1.look[1], e), lerp(s0.look[2], s1.look[2], e));
    v.set(lerp(s0.dir[0], s1.dir[0], e), lerp(s0.dir[1], s1.dir[1], e) * (tall ? 1.15 : 1), 1).normalize();
    const T = Math.tan(MathUtils.degToRad(cam.fov / 2)), wide = lerp(s0.W, s1.W, e) * (tall ? 0.86 : 1.42), high = lerp(s0.H, s1.H, e) * (tall ? 1 : 1.0);
    const dist = Math.max(wide / (2 * T * asp), high / (2 * T));
    cam.position.copy(tgt).addScaledVector(v, dist); if (cam.position.y < 0.7) cam.position.y = 0.7;
    cam.aspect = asp; cam.lookAt(tgt);
    // slide the picture down and right so the words have open sky
    if (pose) cam.clearViewOffset(); else cam.setViewOffset(W, H, tall ? 0 : -W * 0.15, -H * (tall ? 0.19 : 0.13), W, H); cam.updateProjectionMatrix();
    scene.fog.near = dist + 14; scene.fog.far = dist + 215;
    const hy = v.set(cam.position.x, 0, -400).project(cam).y * 0.5 + 0.5;
    skyU.sun.value.set(lerp(a.scr[0], b.scr[0], m), hy + lerp(a.scr[1], b.scr[1], m) * (1 - hy), clamp(hy, 0, 0.9));

    v.lerpVectors(a.dir, b.dir, m).normalize(); sun.target.position.set(tgt.x, 0, lerp(0.5, -3.5, home)); sun.position.copy(sun.target.position).addScaledVector(v, 32);
    fill.target.position.copy(tgt); fill.position.set(tgt.x + 10, 5, 20);
    renderer.render(scene, cam);
  };
  return api;
}
