// The studio: every picture on the site is shot here, from the same models as the moving scene.
import { WebGLRenderer, Scene, PerspectiveCamera, OrthographicCamera, HemisphereLight, DirectionalLight, SRGBColorSpace, ACESFilmicToneMapping, Box3, Vector3 } from 'three';
import { createScene } from './scene.js';
import { make } from './items.js';
import { ITEMS } from './items-list.js';
window.start = (c, o) => createScene(c, o);
const save = (c, n) => new Promise((r) => c.toBlob(async (b) => { await fetch('/save?n=' + n, { method: 'POST', body: b }); r(n); }));
window.studio = async (truck) => {
  const canvas = document.createElement('canvas'), R = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  R.outputColorSpace = SRGBColorSpace; R.toneMapping = ACESFilmicToneMapping; R.toneMappingExposure = 1.08; R.shadowMap.enabled = true; R.setPixelRatio(1); R.setClearColor(0, 0);
  const S = new Scene(), sun = new DirectionalLight('#fff0d8', 3.1); sun.position.set(-3, 5, 6); sun.castShadow = true; sun.shadow.mapSize.setScalar(2048); sun.shadow.normalBias = 0.02; sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); S.add(sun, new HemisphereLight('#eaf3f7', '#b99b78', 1.35));
  const shoot = async (obj, cam, w, h, n) => { S.add(obj); R.setSize(w, h, false); cam.updateProjectionMatrix(); R.render(S, cam); await save(canvas, n); S.remove(obj); };
  const done = [];
  for (const it of ITEMS) {
    const g = make[it.key](), px = 190, o = new OrthographicCamera(-it.w / 2 - 0.02, it.w / 2 + 0.02, it.h + 0.02, -0.02, 0.1, 30); o.position.set(0, 0, 8);
    await shoot(g, o, Math.round((it.w + 0.04) * px), Math.round((it.h + 0.04) * px), `f-${it.key}.png`);
    const t = make[it.key](), c = new Box3().setFromObject(t), mid = c.getCenter(new Vector3()), size = c.getSize(new Vector3()), cam = new PerspectiveCamera(20, 1, 0.1, 50);
    const reach = Math.max(size.x * 0.95, size.y, 0.75) * 3.45; cam.position.set(mid.x + reach * (it.key === 'mattress' ? -0.85 : 0.42), mid.y + reach * 0.3, reach * 0.88); cam.lookAt(mid);
    await shoot(t, cam, it.key === 'safe' ? 1000 : 420, it.key === 'safe' ? 1000 : 420, `t-${it.key}.png`); done.push(it.key);
  }
  const g = truck.clone(true); g.position.set(0, 0, 0); g.visible = true; const o = new OrthographicCamera(-3.0, 5.1, 3.62, -0.02, 0.1, 40); o.position.set(1.05 * 0, 0, 12); o.position.x = 0;
  await shoot(g, o, 1620, 728, 'truck.png'); return done.length;
};
window.still = async (s, t, w, h, n, pose) => { const c = document.querySelector('canvas'); const d = devicePixelRatio; Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true }); s.size(w, h); s.draw(t, pose); const p = save(c, n); await p; return n + d; };
