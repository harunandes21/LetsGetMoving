import { ITEMS } from './items-list.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;

/* ---------- the moving day ---------- */
const day = $('#day'), stage = $('.stage'), canvas = $('#world'), clock = $('#clock'), play = $('#play');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), forced = new URLSearchParams(location.search).get('motion');
const caps = $$('.cap').map((el) => ({ el, a: +el.dataset.in, b: +el.dataset.out, home: el.parentNode }));
const clamp = (x) => Math.max(0, Math.min(1, x));
let world = null, want = 0, now = 0, raf = 0, near = true, slow = 0, last = 0, clockText = '';

const measure = () => { const r = day.getBoundingClientRect(); want = clamp(-r.top / (r.height - innerHeight)); };
const paint = () => {
  world.draw(now);
  for (const c of caps) {
    const o = clamp(Math.min(c.a <= 0 ? 1 : (now - c.a) / 0.035, c.b >= 1 ? 1 : (c.b - now) / 0.035));
    c.el.style.opacity = o; c.el.style.transform = `translateY(${(1 - o) * (now < c.a + 0.04 ? 18 : -18)}px)`; c.el.inert = o < 0.5;
  }
  const m = Math.round((7 + now * 14) * 4) * 15, h = Math.floor(m / 60), txt = `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  if (txt !== clockText) clock.textContent = clockText = txt;
  stage.classList.toggle('dark', now > 0.755);
};
const tick = (ts) => {
  raf = 0; if (!near || document.hidden || !world) return;
  const gap = last ? ts - last : 16, dt = Math.min(64, gap); last = ts; measure();
  now += (want - now) * (1 - Math.exp(-dt / 90)); if (Math.abs(want - now) < 0.0002) now = want;
  paint();
  if (gap > 30 && gap < 250) { if (++slow > 14) { slow = 0; world.soften(); } } else slow = Math.max(0, slow - 1);
  if (now !== want) raf = requestAnimationFrame(tick); else last = 0;
};
const wake = () => { if (world && !raf) raf = requestAnimationFrame(tick); };
const still = () => { world = null; root.classList.remove('live'); for (const c of caps) { c.home.append(c.el); c.el.style.cssText = ''; c.el.inert = false; } };
const fit = () => { if (!world) return; world.size(stage.clientWidth, stage.clientHeight); measure(); now = want; paint(); };

async function start() {
  try {
    const { createScene } = await import('./scene.js');
    const w = createScene(canvas, { small: Math.min(innerWidth, innerHeight) < 700 }); if (!w) return;
    await document.fonts.load('800 40px Overpass'); w.fonts();
    const logo = new Image(); logo.src = '/images/greenLogo.webp'; await logo.decode().then(() => w.logo(logo), () => w.logo());
    root.classList.add('live'); for (const c of caps) stage.append(c.el); world = w; w.onlost = still; fit(); requestAnimationFrame(() => stage.classList.add('ready'));
    if (new URLSearchParams(location.search).has('test')) window.__world = w;
  } catch (e) { still(); }
}
addEventListener('scroll', wake, { passive: true });
let wide = innerWidth; addEventListener('resize', () => { if (innerWidth !== wide || innerWidth > 700) { wide = innerWidth; fit(); } });
document.addEventListener('visibilitychange', wake);
new IntersectionObserver(([e]) => { near = e.isIntersecting; if (near) wake(); }, { rootMargin: '20%' }).observe(day);
if (forced === 'on' || (forced !== 'off' && !calm.matches)) (window.requestIdleCallback || setTimeout)(start); else { play.hidden = false; }
play.addEventListener('click', async () => { play.disabled = true; play.textContent = 'Starting…'; await start(); play.hidden = true; if (world) scrollTo({ top: day.offsetTop }); });

/* ---------- what are we moving? ---------- */
const picks = {}, bay = $('#bay'), said = $('#said'), FLOOR = 5.4, CEIL = 2.26;
const order = ['fridge', 'mattress', 'safe', 'washer', 'dresser', 'couch', 'table', 'boxL', 'lamp', 'tv', 'boxS', 'plant'];
const words = () => { const a = ITEMS.filter((i) => picks[i.key]).map((i) => `${picks[i.key]} ${picks[i.key] > 1 ? i.many : i.one}`); return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; };
const sprites = new Map();
const load = () => {
  // every item leaves a new surface on top of itself, so nothing can hang in the air
  const tops = []; let used = 0, left = 0; const seen = new Set();
  for (const key of order) { const it = ITEMS.find((i) => i.key === key);
    for (let n = 0; n < (picks[key] || 0); n++) {
      const on = it.stack && tops.filter((t) => t.w >= it.w * 0.92 && t.y + it.h <= CEIL).sort((p, q) => p.y - q.y)[0]; let x, y;
      if (on) { x = on.x; y = on.y; on.x += it.w + 0.02; on.w -= it.w + 0.02; }
      else if (used + it.w <= FLOOR) { x = used; y = 0; used += it.w + 0.05; }
      else { left++; continue; }
      if (it.base) tops.push({ x, w: it.w, y: y + it.h });
      const id = key + n; seen.add(id); let el = sprites.get(id);
      if (!el) { el = new Image(); el.alt = ''; el.src = `/images/items/f-${key}.webp`; bay.append(el); sprites.set(id, el); if (!calm.matches || world) el.animate([{ transform: 'translateY(38%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
      Object.assign(el.style, { width: `${it.w / FLOOR * 100}%`, right: `${x / FLOOR * 100}%`, bottom: `${y / CEIL * 100}%` });
    } }
  for (const [id, el] of sprites) if (!seen.has(id)) { sprites.delete(id); el.remove(); }
  const list = words();
  said.textContent = list ? `On the truck: ${list}.${left ? ' The picture is full, but your list keeps going.' : ''}` : 'The truck is empty. Tap something to load it.';
  $('#clear').hidden = $('#send').hidden = !list; $('#list').hidden = !list; $('#listText').textContent = list; $('#message').required = !list;
  $('#noteHint').textContent = list ? 'Stairs, gate codes, anything heavy or fragile. Your list goes along with this.' : 'Where from, where to, and what’s going.';
  for (const t of $$('.item')) { const n = picks[t.dataset.key] || 0; $('.n', t).textContent = n || ''; $('.less', t).hidden = !n; t.classList.toggle('on', !!n); }
};
$('#items').innerHTML = ITEMS.map((i) => `<li class="item" data-key="${i.key}"><button type="button" class="add"><img src="/images/items/t-${i.key}.webp" alt="" width="260" height="260" loading="lazy"><span>${i.one[0].toUpperCase() + i.one.slice(1)}</span><b class="n" aria-hidden="true"></b><span class="sr">, add one</span></button><button type="button" class="less" hidden aria-label="Remove one ${i.one}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10"/></svg></button></li>`).join('');
$('#items').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const li = b.closest('.item'), k = li.dataset.key; picks[k] = Math.max(0, Math.min(20, (picks[k] || 0) + (b.className === 'add' ? 1 : -1))); load(); if (!picks[k] && b.className === 'less') $('.add', li).focus(); });
$('#clear').addEventListener('click', () => { for (const k in picks) delete picks[k]; load(); $('#items .add').focus(); });
$('.picker').hidden = false; load();

/* ---------- the quote form ---------- */
const form = $('#quote-form'), status = $('#status'), button = $('button[type=submit]', form);
const digits = (v) => v.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
const rules = {
  name: (v) => v.trim() ? '' : 'Please add your name.',
  pnumber: (v) => digits(v).length === 10 ? '' : 'Please add a 10-digit phone number.',
  email: (v) => /^\S+@\S+\.\S+$/.test(v.trim()) ? '' : 'That email doesn’t look complete.',
  message: (v) => words() || v.trim().length >= 10 ? '' : 'Tell us a little about the move, or tap a few items above.',
  consent: (_, el) => el.checked ? '' : 'Please tick this so we can reply.',
};
const check = (k) => { const el = form.elements[k], m = rules[k](el.value, el), e = $(`#e-${k}`); e.textContent = m; el.setAttribute('aria-invalid', !!m); return !m; };
for (const k in rules) { const el = form.elements[k]; el.addEventListener('blur', () => { if (el.value && k !== 'consent' || el.getAttribute('aria-invalid') === 'true') check(k); }); el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') check(k); }); }
form.elements.pnumber.addEventListener('blur', (e) => { const d = digits(e.target.value); if (d.length === 10) e.target.value = `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`; });
const today = new Date(); form.elements.moveDate.min = new Date(today - today.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
form.addEventListener('submit', async (e) => {
  e.preventDefault(); if (button.disabled) return;
  const bad = Object.keys(rules).filter((k) => !check(k)); if (bad.length) { form.elements[bad[0]].focus(); return; }
  const f = form.elements, list = words(); if (f.website.value) return;
  button.disabled = true; button.textContent = 'Sending…'; status.className = ''; status.textContent = '';
  try {
    const res = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout ? AbortSignal.timeout(25000) : undefined,
      body: JSON.stringify({ name: f.name.value.trim(), email: f.email.value.trim(), pnumber: f.pnumber.value, moveDate: f.moveDate.value || 'Not decided yet', message: [list && `Moving: ${list}.`, f.message.value.trim()].filter(Boolean).join('\n\n') }) });
    if (!res.ok) throw 0;
    form.hidden = true; const d = $('#done'); d.hidden = false; d.focus();
  } catch { status.className = 'bad'; status.innerHTML = 'That didn’t go through, and nothing you typed is lost. Try again, or call <a href="tel:+15202324722">(520) 232-4722</a>.'; }
  button.disabled = false; button.textContent = 'Send my quote request';
});
