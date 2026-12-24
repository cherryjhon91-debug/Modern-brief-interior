import { createFilm, SCENES } from './film.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const EMAIL = 'hello@modernbriefinteriors.com';

// ---------- each chapter of the page plays one scene ----------
const chapters = $$('.chapter').map(el => ({ el, id: el.id, view: $('.view', el), title: $('h1,h2', el), scene: SCENES.findIndex(s => s.id === el.dataset.s) }));
const NAMES = { living: 'Living', lounge: 'Lounge', kitchen: 'Kitchen', island: 'Island', bedroom: 'Bedroom', suite: 'Suite', wardrobe: 'Wardrobe', walkin: 'Walk-in', evening: 'Evening' };
const strip = $('#strip'); strip.innerHTML = Object.entries(NAMES).map(([id, n]) => `<a href="#${id}">${n}</a>`).join(''); const links = $$('a', strip);
const projects = $$('.project'); let H = innerHeight, endTop = 0, briefTop = 0, lightTop = 0, lightEnd = 0;
function measure() { H = innerHeight; const y = scrollY; for (const c of chapters) { const r = c.el.getBoundingClientRect(); c.top = r.top + y; c.h = r.height; } endTop = $('#walk').getBoundingClientRect().bottom + y; briefTop = $('#brief').getBoundingClientRect().top + y; const l = $('#approach').getBoundingClientRect(); lightTop = l.top + y; lightEnd = l.bottom + y; }
// position in the film: whole part = scene, fraction = how far through it
function filmAt(y) { y = Math.max(0, y); const last = chapters.length - 1; for (let i = 0; i <= last; i++) { const c = chapters[i]; if (y < c.top + c.h || i === last) return i + clamp((y - c.top) / (c.h - (i === last ? H : 0)), 0, i === last ? .9999 : 1); } }
const restY = c => c.top + c.h * (c.id === 'evening' ? .3 : .34);

function jump(y) { stopTour(); scrollTo({ top: y, behavior: calm ? 'auto' : 'smooth' }); }
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return; const id = a.getAttribute('href').slice(1); e.preventDefault(); closeMenu(); measure();
  const t = document.getElementById(id), c = chapters.find(c => c.id === id); jump(id === 'top' ? 0 : c ? restY(c) : t.getBoundingClientRect().top + scrollY); if (id !== 'top') { t.tabIndex = -1; t.focus({ preventScroll: true }); t.style.outline = 'none'; }
});
const menu = $('#menu'), closeMenu = () => { root.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); menu.textContent = 'Menu'; };
menu.onclick = () => { const o = root.classList.toggle('open'); menu.setAttribute('aria-expanded', o); menu.textContent = o ? 'Close' : 'Menu'; }; addEventListener('keydown', e => e.key === 'Escape' && closeMenu());

// ---------- play the film: scrolls the page at a steady pace ----------
let tour = 0; const playBtn = $('#play');
function stopTour() { if (!tour) return; cancelAnimationFrame(tour); tour = 0; playBtn.textContent = 'Play the film'; }
playBtn.onclick = () => { if (tour) return stopTour(); measure(); if (calm) return jump(restY(chapters[1])); playBtn.textContent = 'Pause the film'; let y = scrollY, t = performance.now(); const t0 = t, end = endTop - H, speed = end / 84;
  const go = n => { const dt = Math.min(.05, (n - t) / 1e3); t = n; y += dt * speed * smooth((n - t0) / 1400); if (y >= end) return stopTour(); scrollTo(0, y); tour = requestAnimationFrame(go); }; tour = requestAnimationFrame(go); };
for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(ev, e => { if (tour && !(e.target.closest && e.target.closest('#play'))) stopTour(); }, { passive: true });

// ---------- brief ----------
const form = $('#briefForm'), msg = $('#formMsg');
function briefText() { const d = new FormData(form), list = k => d.getAll(k).join(', ') || 'Not decided yet'; return [`Name: ${d.get('name')}`, `Reach me at: ${d.get('reach')}`, `Rooms: ${list('rooms')}`, `Materials: ${list('materials')}`, '', d.get('note') || ''].join('\n').trim(); }
function check() { let bad = null; for (const n of ['name', 'reach']) { const e = form.elements[n], ok = e.value.trim(); e.setAttribute('aria-invalid', !ok); if (!ok && !bad) bad = e; } if (bad) { msg.textContent = bad.name === 'name' ? 'Add your name so we know who to ask for.' : 'Add a phone number or email so we can reply.'; bad.focus(); } return !bad; }
form.addEventListener('submit', e => { e.preventDefault(); if (!check()) return; msg.textContent = `Your email app should open with the brief filled in. If it doesn’t, copy the brief and send it to ${EMAIL}.`; location.href = `mailto:${EMAIL}?subject=${encodeURIComponent('Home brief from ' + form.elements.name.value.trim())}&body=${encodeURIComponent(briefText())}`; });
$('#copyBrief').onclick = async () => { if (!check()) return; try { await navigator.clipboard.writeText(briefText()); msg.textContent = `Copied. Send it to ${EMAIL}.`; } catch { msg.textContent = 'Your browser blocked copying. Use “Email this brief” instead.'; } };
form.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid') === 'true' && e.target.value.trim()) { e.target.setAttribute('aria-invalid', 'false'); msg.textContent = ''; } });

// ---------- frame ----------
let restKey = '', restAt = 0, shownLink = -1, skip = false, opening = 0, bars = 1, film = null, pos = 0, lastY = -1, barY = 0, mx = 0, my = 0, vx = 0, vy = 0, last = performance.now(), dip = 1; const bar = $('.bar'), masks = $$('.mask');
if (!calm) addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; } });
function paintPage(y) {
  if (!root.classList.contains('flat')) chapters.forEach((c, i) => { const f = (y - c.top) / c.h, end = i === chapters.length - 1, o = i ? smooth((f - .1) / .16) * (1 - smooth((f - (end ? .54 : .44)) / .14)) : 1 - smooth((f - .16) / .24);
    if (c.o !== (c.o = +o.toFixed(3))) { c.view.style.opacity = c.o; c.view.style.visibility = o < .01 ? 'hidden' : 'visible'; } });
  if (!calm && y > lightTop && y < briefTop + H) projects.forEach(p => p.style.setProperty('--d', smooth(1 - p.getBoundingClientRect().top / H).toFixed(3)));
  bar.classList.toggle('on-light', y + 30 > lightTop && y + 30 < lightEnd);
  if (Math.abs(y - barY) > 6) { bar.classList.toggle('away', ((y > barY && y > endTop - H * .9) || y > briefTop + 40) && !root.classList.contains('open')); barY = y; }
  const on = y > H * .8 && y < endTop - H * 1.05 && !root.classList.contains('flat'); if (on !== strip.classList.contains('on')) { strip.classList.toggle('on', on); strip.inert = !on; }
  const p = filmAt(y), k = Math.floor(p); links.forEach((a, i) => { const f = clamp(p - i - 1).toFixed(2); if (a.f !== f) a.style.setProperty('--f', a.f = f); }); if (k !== shownLink) { links[shownLink - 1]?.removeAttribute('aria-current'); links[k - 1]?.setAttribute('aria-current', 'location'); shownLink = k; }
}
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1e3), y = scrollY; last = now; if (y !== lastY) paintPage(y); lastY = y; if (!film) return;
  if (y > endTop && y < briefTop - H * 1.7) return; // covered by the page
  let target = filmAt(y);
  film.tend(Math.min(SCENES.length - 1, Math.floor(target)));
  if (calm) { target = Math.floor(target) + (target > chapters.length - .5 ? .95 : .4); if (target !== pos) { dip -= dt * 5; if (dip <= 0) { dip = 0; pos = target; } } else dip = Math.min(1, dip + dt * 4); }
  else pos += (target - pos) * (1 - Math.exp(-dt * 8));
  const k = 1 - Math.exp(-dt * 3); vx += (mx - vx) * k; vy += (my - vy) * k; film.view.gap = dt; film.view.mx = vx; film.view.my = vy; film.view.fade = dip; film.view.open = opening ? smooth((now - opening) / 4600) : 1;
  if (bars > 0) { bars = opening ? 1 - smooth((now - opening - 3600) / 2200) : 0; masks.forEach(m => m.style.setProperty('--lb', bars.toFixed(3))); } // cinema bars for the opening only, so rooms are seen whole
  // laptops with built-in graphics rest completely once the page is still, until something moves or a sharper room arrives
  if (film.modest) { const key = Object.keys(film.store).join() + innerWidth + 'x' + innerHeight + film.info().scale; if (key !== restKey || Math.abs(target - pos) > .0008 || Math.abs(mx - vx) + Math.abs(my - vy) > .02 || dip < 1 || now - opening < 6200) { restKey = key; restAt = now; } else if (now - restAt > 600) return; }
  // nothing moving but the drift of the camera: every other frame is plenty, and keeps laptops and phones cool
  if (!opening || now - opening > 5000) { skip = Math.abs(target - pos) < .0015 && Math.abs(mx - vx) + Math.abs(my - vy) < .03 && !skip; if (skip) return; }
  const i = Math.min(SCENES.length - 1, Math.floor(pos)); film.frame(now, chapters[i].scene, pos - i);
}

// ---------- start ----------
measure(); addEventListener('resize', () => { measure(); paintPage(scrollY); }); addEventListener('load', measure); if (document.fonts) document.fonts.ready.then(measure); requestAnimationFrame(loop);
const prog = p => $('#loader').style.setProperty('--p', p);
(async () => {
  const f = await createFilm($('#film'), { still: calm }); prog(.2); pos = filmAt(scrollY); const first = Math.floor(pos); await Promise.all([f.preload(), f.load(SCENES[first].id)]); prog(1);
  film = window.__film_ = f; f.view.fade = 1; if (!calm && !first) { opening = performance.now(); f.view.open = 0; } f.frame(performance.now(), first, pos - first, true); root.classList.add('ready');
})().catch(e => { console.error(e); root.classList.add('ready', 'flat'); masks.forEach(m => m.remove()); chapters.forEach(c => c.view.removeAttribute('style')); measure(); paintPage(scrollY); });
