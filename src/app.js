(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const EMAIL = 'hello@modernbriefinteriors.com';

// ---------- the film: one walk through the house. When each room begins, in seconds ----------
const ROOMS = { garden: 0, kitchen: 19.45, living: 34.55, hall: 43.40, lounge: 62.40, dining: 80.35, stairs: 92.00, corridor: 101.95, bedroom: 109.10, dressing: 112.97, walkin: 118.07, bath: 123.17, bar: 132.84, leave: 143.89 }, LENGTH = 154.04;
const chapters = $$('.chapter').map(el => ({ el, id: el.id, view: $('.view', el), from: ROOMS[el.dataset.film] })); chapters.forEach((c, i) => c.to = chapters[i + 1] ? chapters[i + 1].from : LENGTH - .06);
const strip = $('#strip'); strip.innerHTML = chapters.slice(1).map(c => `<a href="#${c.id}">${c.el.dataset.name}</a>`).join(''); const links = $$('a', strip);
const projects = $$('.project'); let H = innerHeight, endTop = 0, briefTop = 0, lightTop = 0, lightEnd = 0;
function measure() { H = innerHeight; const y = scrollY; for (const c of chapters) { const r = c.el.getBoundingClientRect(); c.top = r.top + y; c.h = r.height; } endTop = $('#walk').getBoundingClientRect().bottom + y; briefTop = $('#brief').getBoundingClientRect().top + y; const l = $('#approach').getBoundingClientRect(); lightTop = l.top + y; lightEnd = l.bottom + y; }
const last = chapters.length - 1, span = i => chapters[i].h - (i === last ? H : 0);
// scroll position <-> room and fraction of it <-> moment in the film
function placeAt(y) { y = Math.max(0, y); let i = 0; while (i < last && y >= chapters[i].top + chapters[i].h) i++; return i + clamp((y - chapters[i].top) / span(i), 0, .9999); }
const timeAt = y => { const p = placeAt(y), c = chapters[Math.floor(p)]; return c.from + (c.to - c.from) * (p % 1); };
const yAt = t => { let i = 0; while (i < last && t >= chapters[i].to) i++; const c = chapters[i]; return c.top + span(i) * clamp((t - c.from) / (c.to - c.from)); };
const restY = c => c.top + c.h * .4;

// ---------- the walker ----------
const film = $('#film'), head = $('#head'), still = $('#still'); let ready = false, seeking = false, cutting = 0, movedAt = 0; const phone = matchMedia('(max-width: 860px) and (orientation: portrait)').matches;
film.addEventListener('seeked', () => { seeking = false; }); film.addEventListener('seeking', () => { seeking = true; });
const seek = t => { seeking = true; film.currentTime = clamp(t, 0, LENGTH - .4); };
let starting = false, seen = -1, seenAt = 0; const walk = rate => { if (film.playbackRate !== rate) film.playbackRate = rate; if (film.paused && !starting) { starting = true; film.play().catch(() => {}).finally(() => { starting = false; }); } }, stand = () => { if (!film.paused && !starting) film.pause(); };
// far away: keep the view on screen, and let the new room come up through it. Never through black
function freeze() { cutting = 1; stand(); try { still.width = Math.min(1280, film.videoWidth); still.height = Math.round(still.width * film.videoHeight / film.videoWidth); still.getContext('2d').drawImage(film, 0, 0, still.width, still.height); still.classList.add('on'); } catch {} }
function cut() { if (cutting) return; freeze(); reveal(); }
function reveal() { // one seek, once the visitor has stopped flinging the page, then a soft dissolve
  const t0 = performance.now(); let asked = false; const done = () => { still.classList.remove('on'); cutting = 0; };
  const wait = () => { const n = performance.now(); if (!asked) { if (n - movedAt < 110 && n - t0 < 700) return setTimeout(wait, 30); asked = true; seek(timeAt(scrollY)); return setTimeout(wait, 30); }
    if (seeking && n - t0 < 8000) return setTimeout(wait, 30); requestAnimationFrame(() => requestAnimationFrame(done)); }; wait();
}
// a computer or connection that cannot keep up gets the lighter film, swapped in behind a still of the same view
let light = false, frames = 0, spent = 0, lost = 0, slow = 0;
const V = '?v=8', LIGHT = 'assets/walk-light.mp4' + V, remember = () => { try { sessionStorage.setItem('light', 1); } catch {} };
function lighten() { if (light || phone || cutting) return; light = true; remember(); freeze(); film.addEventListener('loadeddata', reveal, { once: true }); film.src = LIGHT; film.load(); }
function judge(dt) { // every 3 seconds of walking: were frames late or dropped? Twice running means this machine needs help
  if (light || phone || cutting || film.paused || film.playbackRate > 2 || document.hidden) { frames = spent = 0; lost = film.getVideoPlaybackQuality?.().droppedVideoFrames || 0; return; }
  frames++; spent += dt; if (spent < 3) return; const d = film.getVideoPlaybackQuality?.().droppedVideoFrames || 0;
  slow = spent / frames > .024 || (d - lost) / (spent * 30 * film.playbackRate) > .15 ? slow + 1 : 0; frames = spent = 0; lost = d; if (slow > 1) lighten();
}
let gaps = 0; film.addEventListener('waiting', () => { if (ready && !seeking && !cutting && ++gaps > 2) lighten(); });
function follow() {
  if (!ready || cutting) return 0; const gap = timeAt(scrollY) - film.currentTime;
  if (calm) { const c = chapters[Math.floor(placeAt(scrollY))], t = c.from + (c.to - c.from) * .45; if (Math.abs(t - film.currentTime) > .2 && !seeking) seek(t); return 0; }
  if (phone && !(auto && performance.now() >= hold && !touching && gap > -2 && gap < .5)) { // phones: the picture is tied to the finger. One seek at a time, always to where the page is now
    if (scrollY >= endTop - H - 2 && gap < 1.2) { if (gap > .08) walk(1); else stand(); return 0; }
    stand(); if (!seeking && Math.abs(gap) > .04) seek(timeAt(scrollY)); return 0;
  }
  if (gap > 4 || gap < -4) { cut(); return 0; }
  if (gap > .08) { walk(gap > 1.6 ? 3 : gap > .5 ? 2 : 1); const n = performance.now(); // forward: catch up in even steps
    if (film.currentTime !== seen || film.readyState < 3) { seen = film.currentTime; seenAt = n; } else if (n - seenAt > 900) { seenAt = n; cut(); } return 1.2; } // still loading is not stuck: let it load
  seenAt = performance.now(); if (auto && !back && !touching && gap > -1.8 && scrollY < endTop - H - 2 && !root.classList.contains('open')) { walk(1); return 1; } // about to walk on anyway: do not stop in between
  stand(); if (gap < -.08 && !seeking) seek(film.currentTime + Math.min(-.034, gap * .4)); // back: step backwards
  return gap < -.08 ? 1 : 0;
}

function jump(y) { mine = -1; if (calm || Math.abs(y - scrollY) >= H * .8) { scrollTo({ top: y, behavior: 'auto' }); if (ready && !calm && y < endTop && Math.abs(timeAt(y) - film.currentTime) > 2) cut(); } else scrollTo({ top: y, behavior: 'smooth' }); }
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return; const id = a.getAttribute('href').slice(1); e.preventDefault(); closeMenu(); measure();
  const t = document.getElementById(id), c = chapters.find(c => c.id === id && id); jump(id === 'top' ? 0 : c ? restY(c) : t.getBoundingClientRect().top + scrollY); if (id !== 'top') { t.tabIndex = -1; t.focus({ preventScroll: true }); t.style.outline = 'none'; }
});
const menu = $('#menu'), closeMenu = () => { root.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); menu.textContent = 'Menu'; };
menu.onclick = () => { const o = root.classList.toggle('open'); menu.setAttribute('aria-expanded', o); menu.textContent = o ? 'Close' : 'Menu'; }; addEventListener('keydown', e => e.key === 'Escape' && closeMenu());

// ---------- the walk goes on by itself, like a film; scrolling moves the visitor ahead or back within it ----------
const playBtn = $('#play'), pauseBtn = document.createElement('button'); pauseBtn.type = 'button'; strip.append(pauseBtn);
let auto = false, lead = false, back = false, hold = 0, at = 0, mine = -1, touching = false;
function setAuto(on) { auto = on; lead = false; hold = 0; playBtn.textContent = on ? 'Pause the walk' : 'Walk me through'; pauseBtn.textContent = on ? 'Pause' : 'Play'; }
setAuto(false); playBtn.onclick = pauseBtn.onclick = () => { if (calm) return jump(restY(chapters[1])); setAuto(!auto); };
for (const [ev, on] of [['touchstart', true], ['touchend', false], ['touchcancel', false]]) addEventListener(ev, () => { touching = on; }, { passive: true });
// While it walks by itself the film leads, at its natural speed, and the page keeps its place beside it. True: the film is leading
let placed = 0;
function stroll(now, dt, y) {
  if (mine >= 0 && Math.abs(y - mine) > 2) { back = y < mine; hold = now + (phone ? 260 : back ? 1500 : 450); movedAt = now; lead = false; } // the visitor moved: follow them, then carry on from there
  mine = y; const end = endTop - H; if (!auto || touching || cutting || now < hold || y >= end - 2 || root.classList.contains('open')) return lead = false;
  if (!lead) { const gap = timeAt(y) - film.currentTime; if (gap > .5 || gap < -2) return false; lead = true; at = film.currentTime; }
  walk(1); at = Math.min(film.currentTime + .1, at + dt); at += (film.currentTime - at) * Math.min(1, dt * 6);
  if (now - placed > 120 || yAt(at) >= end - 2) { placed = now; const to = Math.min(end, yAt(at)); if (to > y) { scrollTo(0, to); mine = scrollY; } } // nothing on screen moves with the page here, so a few times a second is plenty
  return true;
}

// ---------- brief ----------
const form = $('#briefForm'), msg = $('#formMsg');
function briefText() { const d = new FormData(form), list = k => d.getAll(k).join(', ') || 'Not decided yet'; return [`Name: ${d.get('name')}`, `Reach me at: ${d.get('reach')}`, `Rooms: ${list('rooms')}`, `Materials: ${list('materials')}`, '', d.get('note') || ''].join('\n').trim(); }
function check() { let bad = null; for (const n of ['name', 'reach']) { const e = form.elements[n], ok = e.value.trim(); e.setAttribute('aria-invalid', !ok); if (!ok && !bad) bad = e; } if (bad) { msg.textContent = bad.name === 'name' ? 'Add your name so we know who to ask for.' : 'Add a phone number or email so we can reply.'; bad.focus(); } return !bad; }
form.addEventListener('submit', e => { e.preventDefault(); if (!check()) return; msg.textContent = `Your email app should open with the brief filled in. If it doesn’t, copy the brief and send it to ${EMAIL}.`; location.href = `mailto:${EMAIL}?subject=${encodeURIComponent('Home brief from ' + form.elements.name.value.trim())}&body=${encodeURIComponent(briefText())}`; });
$('#copyBrief').onclick = async () => { if (!check()) return; try { await navigator.clipboard.writeText(briefText()); msg.textContent = `Copied. Send it to ${EMAIL}.`; } catch { msg.textContent = 'Your browser blocked copying. Use “Email this brief” instead.'; } };
form.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid') === 'true' && e.target.value.trim()) { e.target.setAttribute('aria-invalid', 'false'); msg.textContent = ''; } });

// ---------- frame ----------
let strolled = false, shownLink = -1, lastY = -1, barY = 0, mx = 0, my = 0, vx = 0, vy = 0, pace = 0, stride = 0, last_ = performance.now(), shown = '', opening = 0; const bar = $('.bar'), masks = $$('.mask');
// mouse: turn towards the cursor. Touch: swipe sideways, and the view drifts back afterwards
let swipe = null, rest = Infinity; const ahead = x => Math.sign(x) * Math.max(0, Math.abs(x) - .08) / .92;
if (!calm) {
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { rest = Infinity; mx = ahead(e.clientX / innerWidth * 2 - 1); my = ahead(e.clientY / innerHeight * 2 - 1); } });
  document.addEventListener('mouseleave', () => { mx = my = 0; });
  addEventListener('touchstart', e => { swipe = { x: e.touches[0].clientX, y: e.touches[0].clientY, from: mx, way: '' }; }, { passive: true });
  addEventListener('touchmove', e => { if (!swipe) return; const dx = e.touches[0].clientX - swipe.x, dy = e.touches[0].clientY - swipe.y;
    if (!swipe.way && Math.hypot(dx, dy) > 10) { swipe.way = Math.abs(dx) > Math.abs(dy) * 1.6 ? 'side' : 'page'; swipe.x += swipe.way === 'side' ? dx : 0; } // decided once, at the start of the swipe
    if (swipe.way === 'side') mx = clamp(swipe.from - (e.touches[0].clientX - swipe.x) / innerWidth * 2.2, -1, 1); }, { passive: true });
  for (const ev of ['touchend', 'touchcancel']) addEventListener(ev, () => { swipe = null; rest = performance.now() + 1600; }, { passive: true });
}
let words = -1;
function paintPage(y) {
  if (!root.classList.contains('flat')) chapters.forEach((c, i) => { const f = (y - c.top) / c.h, end = i === last, o = i ? smooth((f - .12) / .14) * (1 - smooth((f - (end ? .5 : .68)) / .13)) : 1 - smooth((f - .14) / .2);
    if (c.o !== (c.o = +o.toFixed(3))) { c.view.style.opacity = c.o; c.view.style.visibility = o < .01 ? 'hidden' : 'visible'; } });
  if (phone) { const w = (.4 + .6 * Math.max(...chapters.map(c => c.o || 0))).toFixed(2); if (w !== words) $('#shade').style.setProperty('--words', words = w); }
  if (!calm && y > lightTop && y < briefTop + H) projects.forEach(p => p.style.setProperty('--d', smooth(1 - p.getBoundingClientRect().top / H).toFixed(3)));
  $('#shade').classList.toggle('off', y > endTop);
  bar.classList.toggle('on-light', y + 30 > lightTop && y + 30 < lightEnd);
  if (Math.abs(y - barY) > 6) { bar.classList.toggle('away', ((y > barY && y > endTop - H * .9) || y > briefTop + 40) && !root.classList.contains('open')); barY = y; }
  const on = y > H * .8 && y < endTop - H * 1.05 && !root.classList.contains('flat'); if (on !== strip.classList.contains('on')) { strip.classList.toggle('on', on); strip.inert = !on; }
  const p = placeAt(y), k = Math.floor(p); links.forEach((a, i) => { const f = clamp(p - i - 1).toFixed(2); if (a.f !== f) a.style.setProperty('--f', a.f = f); }); if (k !== shownLink) { links[shownLink - 1]?.removeAttribute('aria-current'); links[k - 1]?.setAttribute('aria-current', 'location'); shownLink = k; }
}
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.1, (now - last_) / 1e3), y = scrollY; last_ = now; if (y !== lastY) paintPage(y); lastY = y; if (!ready) return;
  if (opening) { const b = 1 - smooth((now - opening - 900) / 1200); masks.forEach(m => m.style.setProperty('--lb', b.toFixed(3))); if (b <= 0) { opening = 0; if (!strolled) { strolled = true; setAuto(true); } } }
  if (y > endTop && y < briefTop - H * 1.7) return stand(); // covered by the page
  if (calm) return void follow(); const r = stroll(now, dt, y) ? 1 : follow(); judge(dt);
  if (phone && !swipe && Math.abs(vx) < .004 && Math.abs(mx) < .004) { if (shown !== 'still') { shown = 'still'; head.style.transform = 'scale(1.05)'; } return; } // phones: leave the picture alone unless it is being turned, so it plays like any video
  // a person, not a machine: looks where the mouse points, breathes, and sways a little with each step
  pace += (Math.min(1.6, r) - pace) * (1 - Math.exp(-dt * 4)); stride += dt * (4.2 + pace * 2.4) * Math.min(1, pace * 2); const k = 1 - Math.exp(-dt * 2.6); if (swipe === null && now > rest) mx *= Math.exp(-dt * 1.2); vx += (mx - vx) * k; vy += (my - vy) * k;
  // looking round: lean into the picture on the side you turn to, and swing across all that was filmed
  const step = Math.min(1, pace), s = now / 1e3, look = Math.min(1, Math.hypot(vx, vy * .6)), zoom = 1.05 + .29 * look, room = (zoom - 1) * 50;
  const X = -vx * (room - 1) * .8 + Math.sin(stride) * .16 * step + Math.sin(s * .45) * .14, Y = -vy * (room - 1) * .7 + Math.abs(Math.sin(stride)) * .26 * step + Math.sin(s * .8) * .12;
  if (phone) { const t = `translate3d(${(-vx * (room - 1) * .8).toFixed(2)}%,0,0) scale(${zoom.toFixed(3)})`; if (t !== shown) head.style.transform = shown = t; return; }
  const t = `translate3d(${X.toFixed(2)}%,${Y.toFixed(2)}%,0) perspective(125vw) rotateY(${(vx * 4).toFixed(2)}deg) scale(${zoom.toFixed(4)})`; if (t !== shown) head.style.transform = shown = t;
}

// ---------- start ----------
measure(); masks.forEach(m => m.style.setProperty('--lb', calm ? 0 : 1)); addEventListener('resize', () => { measure(); paintPage(scrollY); }); addEventListener('load', measure); if (document.fonts) document.fonts.ready.then(measure); requestAnimationFrame(loop);
// ---------- opening: the company name first, then the doors ----------
const loader = $('#loader'); let named = calm, entered = false;
if (!location.hash && 'scrollRestoration' in history) { history.scrollRestoration = 'manual'; scrollTo(0, 0); } // every visit starts at the front
{ let n = 0; $$('#loader span').forEach(s => { s.innerHTML = [...s.textContent].map(l => `<em style="--n:${n++}">${l}</em>`).join(''); }); const d = $('.door'); d.after(d.cloneNode(true)); }
let since = Infinity; const lock = e => { if (entered) return; e.preventDefault(); if (performance.now() - since > 1500) { named = true; enter(); } }, skip = e => { if (e.type === 'click' || !e.ctrlKey && !e.metaKey && !e.altKey) { named = true; enter(); } };
addEventListener('wheel', lock, { passive: false }); addEventListener('touchmove', lock, { passive: false }); loader.addEventListener('click', skip); addEventListener('keydown', skip);
if (!calm) Promise.race([Promise.all([document.fonts ? document.fonts.ready : 0, new Promise(r => film.addEventListener('loadeddata', () => setTimeout(r, 120), { once: true }))]), new Promise(r => setTimeout(r, 900))]).then(() => { since = performance.now(); loader.classList.add('play'); setTimeout(() => { named = true; enter(); }, 2700); });
function enter() { // needs both: the name has been seen, and the film is there to walk into
  if (entered || !named) return; if (!ready && !root.classList.contains('flat')) return loader.classList.add('waiting');
  entered = true; removeEventListener('wheel', lock); removeEventListener('touchmove', lock); removeEventListener('keydown', skip); root.classList.add('entered');
  if (!calm && ready && timeAt(scrollY) <= .2) opening = performance.now(); else masks.forEach(m => m.style.setProperty('--lb', 0));
  setTimeout(() => loader.remove(), calm ? 0 : 2600);
}
function begin() { if (ready) return; measure(); ready = true; loader.style.setProperty('--p', 1); const t = timeAt(scrollY); if (t > .2) seek(t); root.classList.add('ready'); enter(); }
function fail() { if (light && !film.src.includes('walk.mp4')) { film.src = 'assets/walk.mp4' + V; film.load(); return; } if (ready) return; root.classList.add('ready', 'flat'); masks.forEach(m => m.remove()); chapters.forEach(c => c.view.removeAttribute('style')); measure(); paintPage(scrollY); enter(); }
film.addEventListener('loadeddata', begin); film.addEventListener('error', fail); film.addEventListener('progress', () => loader.style.setProperty('--p', .5));
{ const net = navigator.connection || {}; let known = false; try { known = !!sessionStorage.getItem('light'); } catch {}
  light = !phone && (known || net.saveData || /2g|3g/.test(net.effectiveType || '') || matchMedia('(max-height: 500px) and (orientation: landscape)').matches || navigator.deviceMemory < 4 || navigator.hardwareConcurrency < 4); }
film.src = phone ? 'assets/walk-phone.mp4' + V : light ? LIGHT : 'assets/walk.mp4' + V; film.load();
film.play().then(() => { if (!ready || film.currentTime < 1) film.pause(); }).catch(() => {}); // phones only fetch a video once it is asked to play
setTimeout(() => { if (!ready) film.readyState ? begin() : fail(); }, 15000);
})();
