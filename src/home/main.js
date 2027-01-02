/* The home page is two in one. On top: the live globe, with the big events of the last days and the train. Underneath: Shawn's own work, as pictures circling the Earth. */
import { createEarth } from './earth.js';
import { createDials } from './gauges.js';
import { createSiren } from './siren.js';
import { createSwirly } from './swirly.js';
import { ground, KINDS } from './ground.js';
const $ = i => document.getElementById(i), root = document.documentElement, all = JSON.parse($('hub').textContent), items = new Map([...document.querySelectorAll('#strip li')].map(l => [l.dataset.id, l]));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = () => matchMedia('(max-width:760px),(max-height:520px)').matches, COLOR = { air: '#7cc7ff', climate: '#ffb057', gis: '#8fe3a8' };
let earth = null, picked = null, group = '', feed = {};

/* ---------- windows ---------- */
for (const a of document.querySelectorAll('.film')) a.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey || !window.FILM26) return; e.preventDefault(); FILM26.open(); }); /* the film plays right here, without loading Storm Train first: public/storm-train/film.js */
for (const b of document.querySelectorAll('[data-open]')) b.addEventListener('click', () => $(b.dataset.open).showModal());
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d) d.close(); });

try { earth = createEarth($('gl'), { calm, small: small(), saver: !!navigator.connection?.saveData }); } catch { root.classList.add('flat'); for (const e of document.querySelectorAll('#say .links')) e.remove(); }

if (earth) root.classList.add('gl');

/* ---------- where the globe sits beside the words ---------- */
const rad = Math.PI / 180, place = window.WHERE?.(), away = place && Math.acos(Math.sin(place.lat * rad) * Math.sin(38 * rad) + Math.cos(place.lat * rad) * Math.cos(38 * rad) * Math.cos((place.lon + 101) * rad)) > 40 * rad; /* from the device's time zone only; North America keeps the view with all the pins */
const home = () => { const v = seat(); if (away) { v[0] = place.lon; v[1] = Math.max(-45, Math.min(50, place.lat * .85)); } return v; };
const free = () => { const a = Math.max($('train').getBoundingClientRect().bottom, small() ? $('say').getBoundingClientRect().bottom : 0), b = $('dive').getBoundingClientRect().top; return ((a + b) / 2 - innerHeight / 2) / innerHeight; };
const seat = () => { const s = small(), tall = innerHeight > innerWidth; return s ? tall ? [-103, 39, 4.5, 0, free()] : [-103, 38, 3.2, .12, .1] : [-101, 33, 3.1, .10, .10]; };
const shift = () => { const s = small(), tall = innerHeight > innerWidth; if (s && tall) { const p = $('panel'), y = p.hidden ? innerHeight * .58 : p.getBoundingClientRect().top; return [0, (($('train').getBoundingClientRect().bottom + y) / 2 - innerHeight / 2) / innerHeight]; } return s ? [-.16, .06] : [-.04, .06]; };
const clock = t => new Intl.DateTimeFormat('en-US', { ...(Date.now() - t > 432e5 ? { month: 'long', day: 'numeric' } : {}), hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(t);
/* the free part of the screen while a card is open: where its middle is, and its width and height */
const room = () => { const p = $('panel').getBoundingClientRect(), t = $('train').getBoundingClientRect().bottom + 60, low = innerWidth <= 760 && innerHeight > innerWidth, x0 = low ? 0 : small() ? 10 : 40, x1 = low ? innerWidth : p.left - 10, y1 = low ? p.top - 6 : innerHeight - 30; return [((x0 + x1) / 2 - innerWidth / 2) / innerWidth, ((t + y1) / 2 - innerHeight / 2) / innerHeight, x1 - x0, y1 - t]; };
const dials = earth && createDials(earth, { calm, clock, marks: $('marks'), seat: room });
const back = ms => { const [a, b, d, x, y] = home(); earth?.fly(a, b, d, x, y, ms); };

/* ---------- the glowing rings of live events ---------- */
let rings = [], hot = null, pings = [], soil = []; const dirt = e => !!KINDS[e.kind]; const measure = () => rings.forEach(q => { q.w = q.b.firstChild.offsetWidth; });
document.fonts?.ready.then(measure); measure();
let solid = [], bars = [], under = false;
const blocks = () => { solid = ['train', 'alarm', 'say', 'dive', 'panel', 'north', 'swirly', 'src'].map(i => $(i)).filter(e => !e.hidden && getComputedStyle(e).visibility !== 'hidden').map(e => { const r = e.getBoundingClientRect(); return [r.left - 6, r.top - 6, r.right + 6, r.bottom + 6]; }); solid.push([0, 0, innerWidth, small() ? 52 : 60]); bars = [...document.querySelectorAll('header > *')].filter(e => e.offsetWidth).map(e => { const r = e.getBoundingClientRect(); return [r.left - 4, r.top - 4, r.right + 4, r.bottom + 4]; }); };
$('say').addEventListener('transitionend', () => blocks()); /* the heading fades out behind a card; its place is free once it has */
const hits = (a, L) => L.some(b => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]);
const rank = e => dirt(e) ? 6 - e.lv : e.kind === 'AL' ? 6 - e.lv : e.kind === 'NOW' ? -1 : 0; /* names of the big events first, then of the highest warnings; the other pings only say their name when touched */
/* the six-hourly list's entry for the same floods: one mark is enough */
const same = (a, e) => e.live && e.kind === 'FL' && e.us && e.land.includes(a.place);
function draw() {
  const used = [], near = dials?.on || siren?.on; dials?.place(used, hits, solid); siren?.place(used, hits, [...solid, ...bars]);
  for (const q of [...rings].sort((a, b) => (b.e === hot) - (a.e === hot) || rank(a.e) - rank(b.e))) {
    const s = earth.project(q.at.lon, q.at.lat), k = q.e.kind === 'AL' || dirt(q.e) ? 7 : q.e.kind === 'NOW' ? 15 : 13, dot = [s.x - k, s.y - k, s.x + k, s.y + k], on = s.seen && !under && !hits(dot, solid) && !(siren?.on && (q.e.kind === 'NOW' || q.e.id === 'AL-us-' + siren.on)) && !(q.e !== hot && alarms.some(a => same(a, q.e))); q.b.classList.toggle('on', on); if (!on) continue; q.b.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`; q.b.classList.toggle('hot', q.e === hot);
    const R = [s.x + 14, s.y - 14, s.x + 18 + q.w, s.y + 14], L = [s.x - 18 - q.w, s.y - 14, s.x - 14, s.y + 14], ok = (q.left ? [L, R] : [R, L]).find(r => r[0] > 4 && r[2] < innerWidth - 4 && !hits(r, used) && !hits(r, solid)); q.left = ok ? ok === L : q.left; q.b.classList.toggle('left', !!q.left); const bare = !ok || near || (small() || q.e.lv === 3) && q.e !== hot; q.b.classList.toggle('bare', bare); if (!bare) used.push(ok); used.push(dot);
  }
}
earth?.each(draw); if (import.meta.env.DEV) window.earth = earth;

/* ---------- live points ---------- */
const read = async u => { const r = await fetch(u); if (!r.ok) throw Error(r.status); return r.json(); };
const feeds = {
  quakes: async () => { const j = await read('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson'), q = j.features.filter(f => f.properties.type === 'earthquake'); return { pts: q.map(f => [f.geometry.coordinates[0], f.geometry.coordinates[1], 4 + (f.properties.mag - 1) * 3]), text: `${q.length} earthquakes of magnitude 2.5 or more in the last 24 hours, USGS.` }; },
  fires: async () => { const j = await read('https://eonet.gsfc.nasa.gov/api/v3/events?category=wildfires&status=open&days=20'), P = j.events.map(e => e.geometry.at(-1)).filter(g => g?.type === 'Point').map(g => [...g.coordinates.slice(0, 2), 9]); return { pts: P, text: `${P.length} wildfires and planned burns listed as open by NASA EONET.` }; }
};
async function points(p) {
  if (!earth) return;
  if (p?.dots) earth.points(p.dots.map(d => [d[0], d[1], 13]), COLOR[p.group]); else earth.points(null);
  if (!p?.live) return; const id = p.id; feed[p.live] ||= feeds[p.live]().catch(() => { delete feed[p.live]; return null; }); const f = await feed[p.live]; if (picked !== id) return;
  if (f) earth.points(f.pts, p.live === 'fires' ? '#ff7a45' : '#ffd84d'); $('now').textContent = f ? f.text : 'The live feed is not answering right now.';
}

/* ---------- underneath: past work, circling the Earth ---------- */
let homeOf = null;
/* the ring sits between the words above and the words below, as big as the room allows */
const deep = () => { const s = small(), side = s && innerHeight < innerWidth, W = side ? innerWidth - 350 : innerWidth, H = innerHeight, top = $('say').getBoundingClientRect().bottom + 12, b = side ? H - 34 : $('panel').hidden ? H - 236 : $('panel').getBoundingClientRect().top - 20, one = H / .5735, d = 2.47 + Math.max(one * .8 / Math.max(110, b - top), one * 1.42 / (W * .86), 3.6); return [d, side ? (W / 2 - innerWidth / 2) / innerWidth : 0, ((top + b) / 2 - H / 2 - .07 * one / (d - 2.47)) / H]; };
/* the picture at the front of the ring: its words below, its place lit on the Earth behind it */
function pick(id, quiet) {
  const p = all.find(q => q.id === id) || null; if (!earth) return; if (homeOf) { homeOf[0].append(homeOf[1]); homeOf = null; } picked = p?.id || null; $('panel').hidden = !p;
  if (p) { const li = items.get(id), card = li.querySelector('.card'); homeOf = [li, card]; $('slot').replaceChildren(card); $('panel').scrollTop = 0; const [d, sx, sy] = deep(); earth.fly(p.view[0], p.view[1] * .75, d, sx, sy, 1500); if (!quiet) history.replaceState(null, '', '#' + id); }
  earth.area(p?.area === 'US' ? null : p?.area, p ? COLOR[p.group] : 0); points(p); say();
}
function dive(id, quiet) {
  if (!earth) return; quiet_(); shut(); under = true; root.classList.add('work'); const first = [id, 'cascadia'].find(i => shown().some(p => p.id === i)) || shown()[0].id; earth.ring.show(true); earth.ring.bring(first); if (!id && !quiet) history.replaceState(null, '', '#work'); blocks();
}
function rise(quiet) { if (!under) return; under = false; root.classList.remove('work'); earth.ring.show(false); pick(null); back(); if (!quiet) history.replaceState(null, '', location.pathname + location.search); quiet_(); say(); blocks(); }
const shown = () => all.filter(p => !group || p.group === group);
const step = n => { if (open_?.all || open_?.kind === 'NOW') return; if (open_) { const L = open_.kind === 'AL' ? pings : dirt(open_) ? soil.filter(e => e.kind === open_.kind) : news, i = L.indexOf(open_); return ride(L[(i + n + L.length) % L.length]); } const L = shown(), i = L.findIndex(p => p.id === picked); earth.ring.bring(L[(i + n + L.length) % L.length].id); };
function filter(g) { group = g; for (const b of document.querySelectorAll('button[data-group]')) b.setAttribute('aria-pressed', b.dataset.group === g); for (const l of items.values()) l.classList.toggle('off', !!g && l.dataset.group !== g); if (!earth) return; earth.ring.only(p => !g || all.find(q => q.id === p.id).group === g); earth.ring.bring(shown().some(p => p.id === picked) ? picked : shown()[0].id); }
for (const b of document.querySelectorAll('button[data-group]')) b.addEventListener('click', () => filter(b.dataset.group));
for (const a of document.querySelectorAll('.mine')) a.addEventListener('click', e => { if (!earth) return; e.preventDefault(); $('contact').close(); if (!under) dive(); });
earth?.ring.orbit(all.map(p => ({ id: p.id, src: `/media/hub/${p.id}.webp`, color: COLOR[p.group] })), id => { if (under) pick(id, !location.hash || location.hash === '#work' && !picked); });
let last = null; $('luck').addEventListener('click', () => { const L = shown().filter(p => p.id !== last && p.id !== picked), p = L[Math.floor(Math.random() * L.length)]; last = p.id; earth.ring.bring(p.id); });
$('dive').addEventListener('click', () => earth ? dive() : $('projects').scrollIntoView()); $('rise').addEventListener('click', () => rise());
$('close').addEventListener('click', () => leave()); $('north').addEventListener('click', () => { quiet_(); back(); }); $('prev').addEventListener('click', () => step(-1)); $('next').addEventListener('click', () => step(1));
$('gl').addEventListener('tap', e => { if (under) { if (!e.detail) return; if (e.detail === picked) location.href = all.find(p => p.id === picked).href; else earth.ring.bring(e.detail); } else if (open_) leave(); });
$('gl').addEventListener('turn', e => step(e.detail));
addEventListener('keydown', e => { if (!earth || document.querySelector('dialog[open]') || e.ctrlKey || e.altKey || e.metaKey) return; if (e.key === 'Escape') { if (under) rise(); else if (open_) leave(); } else if ((under || open_) && e.key === 'ArrowRight') step(1); else if ((under || open_) && e.key === 'ArrowLeft') step(-1); });

/* ---------- what the picture is ---------- */
let sky = null;
function say() {
  if (!earth || $('now').closest('[hidden]') || picked && all.find(p => p.id === picked).live) return; const g = sky || {}, times = [g.east, g.west].filter(t => typeof t === 'number'), any = g.east || g.west, out = g.east === false && g.west === false;
  $('now').textContent = any ? times.length ? `${small() ? 'Picture' : 'Satellite picture'} posted ${clock(Math.min(...times))}, NOAA GOES.` : 'Newest satellite picture, NOAA GOES.' : out ? 'Today\'s satellite picture is not answering right now.' : 'Loading the newest satellite picture.';
}
say(); earth?.load(g => { sky = g; say(); });

/* ---------- Storm Train ----------
   The newest big events roll by at the top, and glow on the globe. Until someone takes over, the globe turns to whatever car is passing. */
let train = null, news = [], open_ = null, busy = 0, moved = 0; const T = window.TRAIN, began = performance.now(), quiet_ = () => { busy = performance.now() + 45e3; };
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') moved = performance.now(); }, { passive: true }); $('gl').addEventListener('pointerdown', quiet_); $('gl').addEventListener('wheel', quiet_, { passive: true });
const look = (e, near) => { const s = small(), tall = innerHeight > innerWidth, { lon, lat } = T.spot(e); if (near) { const [x, y] = shift(); return earth.fly(lon, lat * .92, s && tall ? 3.6 : 2.5, x, y); } const [, , , x, y] = seat(); earth.fly(lon, lat * .72, s ? tall ? 4.5 : 3.6 : 3.3, x, y, 2300); };
function passing(e) { const t = performance.now(); if (!earth || t - began < 5500 || t < busy || t - moved < 2500 || under || open_ || document.hidden || document.querySelector('dialog[open]')) return false; hot = e; train.mark(e); if (e) look(e); else back(2300); }
function shut() { if (!open_) return; if (dials.on) { dials.clear(); earth.area(null); } siren?.clear(); open_ = hot = null; $('slot').replaceChildren(); $('panel').hidden = true; root.classList.remove('picked', 'near'); train.mark(null); }
function leave() { quiet_(); const e = open_; shut(); if (e?.all) { say(); blocks(); back(); return; } hot = e; train.mark(e); say(); blocks(); if (e) look(e); }
/* one event: the globe goes there and a card says what it was. Its button plays it on Storm Train */
function ride(e) {
  if (!earth) { board(e); location.href = '/storm-train/'; return; } if (dirt(e)) return earthly(e); if (e.kind === 'AL') return area(e); if (e.kind === 'NOW') return emergency(e); rise(); shut(); quiet_(); open_ = hot = e; const c = document.createElement('article'), [who, url] = T.from(e); c.className = 'card event'; c.style.setProperty('--c', T.color(e)); c.setAttribute('aria-label', T.name(e));
  c.innerHTML = '<div class="pic"><canvas></canvas></div><div class="words"><p class="meta"><i></i><span></span></p><h2></h2><p class="what"></p><p class="links"><a class="main" href="/storm-train/#week">Watch it on Greigo</a><a class="more" href="/storm-train/#week">This week</a></p><p class="data">Source: <a></a></p></div>';
  c.querySelector('.meta span').textContent = e.kind === 'EN' ? 'Ongoing' : e.live ? `${T.state(e, Date.now() / 1000)}, since ${T.md(e.a)}` : T.dates(e); c.querySelector('h2').textContent = T.name(e); c.querySelector('.what').textContent = T.say(e); const s = c.querySelector('.data a'); s.textContent = who; s.href = url; c.querySelector('.main').addEventListener('click', () => board(e));
  $('slot').replaceChildren(c); $('panel').hidden = false; $('panel').scrollTop = 0; root.classList.add('picked'); const img = train.film[news.indexOf(e)]; if (img) T.reel(c.querySelector('canvas'), img, calm); else c.querySelector('.pic').remove(); train.mark(e); train.show(e); blocks(); look(e, true);
}
/* a place with a warning: the globe goes there and the card shows what its gauges say. Everything stays on this page */
const card = (cls, color, name) => { const c = document.createElement('article'); c.className = 'card event ' + cls; c.style.setProperty('--c', color); c.setAttribute('aria-label', name); return c; }, show = c => { $('slot').replaceChildren(c); $('panel').hidden = false; $('panel').scrollTop = 0; root.classList.add('picked', 'near'); };
function area(e) {
  rise(); shut(); quiet_(); open_ = hot = e; const c = card('area', T.color(e), T.name(e)), [who, url] = T.from(e), code = e.id.match(/^AL-us-(..)$/)?.[1];
  c.innerHTML = '<div class="words"><p class="meta"><i></i><span></span></p><h2></h2><p class="what"></p><div class="dials"></div><p class="links"><button type="button" class="main"></button></p><p class="data">Warnings: <a></a></p></div>';
  c.querySelector('.meta span').textContent = T.state(e) + ', right now'; c.querySelector('h2').textContent = T.name(e); c.querySelector('.what').textContent = T.say(e); const s = c.querySelector('.data a'), m = c.querySelector('.main'); s.textContent = who; s.href = url; m.textContent = `All ${pings.length} places with warnings`; m.addEventListener('click', everyone);
  show(c); train.mark(null); blocks(); if (code) earth.area(code, T.color(e), .5); /* only half lit, so the columns stand out against the clouds */ dials.open(e, c.querySelector('.dials')).then(blocks);
}
/* an earthquake, a volcano or avalanche danger: the globe goes there and the card says what its own agency says */
function earthly(e) {
  rise(); shut(); quiet_(); open_ = hot = e; const [word, color] = KINDS[e.kind], c = card('earth', color, e.name), n = soil.filter(q => q.kind === e.kind).length;
  c.innerHTML = '<div class="words"><p class="meta"><i></i><span></span></p><h2></h2><p class="what"></p><p class="links"><a class="main" target="_blank" rel="noopener"></a><button type="button" class="more"></button></p><p class="data">Source: <a target="_blank" rel="noopener"></a></p></div>';
  c.querySelector('.meta span').textContent = e.state; c.querySelector('h2').textContent = e.name; c.querySelector('.what').textContent = e.say; const m = c.querySelector('.main'), s = c.querySelector('.data a'), b = c.querySelector('.more'); m.textContent = e.go; m.href = s.href = e.from[1]; s.textContent = e.from[0]; b.textContent = `All ${n}`; b.addEventListener('click', () => layers(e.kind, e)); if (n < 2) b.remove();
  show(c); train.mark(null); blocks(); const [x, y] = room(); earth.fly(e.lon, e.lat, small() && innerHeight > innerWidth ? 3.9 : 2.7, x, y);
}
/* everything of one kind, as a list */
function layers(kind, from) {
  rise(); shut(); quiet_(); open_ = { all: true }; const [word, color] = KINDS[kind], L = soil.filter(e => e.kind === kind), c = card('all', color, word), w = document.createElement('div'), u = document.createElement('ul'); w.className = 'words'; w.innerHTML = '<p class="meta"><i></i><span></span></p><h2></h2>'; w.querySelector('span').textContent = { QK: 'Last seven days, magnitude 5.5 and up', VO: 'Restless or erupting', AV: 'Today, United States' }[kind]; w.querySelector('h2').textContent = word; let b0 = null;
  for (const e of L) { const li = document.createElement('li'), b = document.createElement('button'), a = document.createElement('b'), s = document.createElement('span'); b.type = 'button'; b.style.setProperty('--c', color); a.textContent = e.name; s.textContent = e.state; b.append(a, s); b.addEventListener('click', () => earthly(e)); li.append(b); u.append(li); if (e === from) b0 = b; }
  w.append(u); c.append(w); show(c); blocks(); back(); if (b0) { b0.scrollIntoView({ block: 'center' }); b0.focus({ preventScroll: true }); }
}
/* a dangerous storm right now: the globe goes to the warnings, and the card lists them as the Weather Service sent them */
function emergency(a) {
  if (!earth) { location.href = 'https://www.weather.gov/alerts'; return; } rise(); shut(); quiet_(); open_ = hot = a; const c = card('alert', a.color, `${a.title}, ${a.place}`); show(c); train.mark(null); blocks(); siren.open(a, c, pings.find(p => p.id === 'AL-us-' + a.s)); blocks();
}
/* every place with a warning, as a list in the same card */
function everyone() {
  const e = open_; rise(); shut(); quiet_(); open_ = { all: true }; const c = card('all', '#ffb32e', 'All warnings'), L = [['United States', pings.filter(T.us)], ['Rest of the world', pings.filter(p => !T.us(p))]]; if (away) L.reverse();
  c.innerHTML = '<div class="words"><p class="meta"><i></i><span>Official, at the last six-hourly check</span></p><h2>Warnings right now</h2></div>'; const w = c.firstChild; let back_ = null;
  for (const [t, P] of L) { if (!P.length) continue; const h = document.createElement('h3'), u = document.createElement('ul'); h.textContent = `${t} (${P.length})`; for (const p of P) { const li = document.createElement('li'), b = document.createElement('button'), a = document.createElement('b'), s = document.createElement('span'); b.type = 'button'; b.style.setProperty('--c', T.color(p)); a.textContent = T.name(p); s.textContent = T.up(T.list(p.f.map(q => T.ABOUT[q[0]]))); b.append(a, s); b.addEventListener('click', () => ride(p)); li.append(b); u.append(li); if (p === e) back_ = b; } w.append(h, u); }
  show(c); blocks(); back(); if (back_) { back_.scrollIntoView({ block: 'center' }); back_.focus({ preventScroll: true }); }
}
const board = e => { try { sessionStorage.setItem('ride', String(e.id)); } catch { } };
const engine = (L, sub) => { train = T.build($('train'), { L, head: 'Greigo', sub, href: '/storm-train/#week', calm, saver: !!navigator.connection?.saveData, pick: ride, arrive: passing, speed: small() ? 22 : 26 }); };
engine([], 'Live weather on a 3D globe');
T.load().then(({ J, sea }) => { const now = T.today(J, sea); news = now.L; engine(news, now.fresh && !now.quiet ? `New events, ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : 'The latest big events');
  if (earth) { rings.push(...news.map(ring)); measure(); } alarmed(); }).catch(x => console.warn('train', x.message));
/* the small pings: official warnings out right now, all over the world */
T.pings().then(L => { if (!earth) return; pings = [...L].sort((a, b) => b.lv - a.lv || T.name(a).localeCompare(T.name(b))); (window.requestIdleCallback || setTimeout)(() => dials.load().catch(() => { })); rings.push(...L.map(ring)); measure(); blocks(); }).catch(x => console.warn('pings', x.message));
function ring(e) { const b = document.createElement('button'); b.type = 'button'; if (dirt(e)) { b.className = 'm ring ping soil ' + e.kind; b.style.setProperty('--c', KINDS[e.kind][1]); b.innerHTML = '<b></b><s></s>'; b.firstChild.textContent = e.name; b.setAttribute('aria-label', `${e.name}. ${e.state}`); b.addEventListener('click', () => ride(e)); $('marks').append(b); return { e, b, w: 0, at: { lon: e.lon, lat: e.lat } }; } const live = e.kind === 'NOW', say_ = live ? `${e.title}, ${e.place}` : T.name(e); b.className = e.kind === 'AL' ? 'm ring ping' : live ? 'm ring siren' : 'm ring'; b.style.setProperty('--c', live ? e.color : T.color(e)); b.innerHTML = '<b></b><s></s><s></s>'; b.firstChild.textContent = say_; b.setAttribute('aria-label', live ? `Live alert: ${say_}` : `${say_}, ${T.state(e, Date.now() / 1000)}`); b.addEventListener('click', () => ride(e)); $('marks').append(b); return { e, b, w: 0, at: T.spot(e) }; }

/* what the ground is doing, a moment after the weather, so the page opens fast */
if (earth) setTimeout(() => ground(!!navigator.connection?.saveData, L => {
  if (!L.length) return; soil.push(...L); rings.push(...L.map(ring)); measure(); const k = L[0].kind, b = document.createElement('button'), box = $('soil'); b.type = 'button'; b.className = k; b.style.setProperty('--c', KINDS[k][1]); b.style.order = Object.keys(KINDS).indexOf(k); b.innerHTML = '<i></i><span></span><b></b>'; b.children[1].textContent = k === 'AV' ? 'Avalanches' : k === 'QK' && small() ? 'Quakes' : KINDS[k][0]; b.children[2].textContent = L.length; b.setAttribute('aria-label', `${KINDS[k][0]}, ${L.length}`); b.addEventListener('click', () => layers(k)); box.append(b); box.hidden = false; blocks();
}), 1800);
if (earth) setTimeout(() => createSwirly($('swirly'), { calm, saver: !!navigator.connection?.saveData }), 2600);

/* ---------- the live alarm ---------- */
let alarms = [], first_ = true, wanted = location.hash === '#alert'; const A = window.ALARM, siren = earth && createSiren(earth, { A, clock, marks: $('marks'), seat: room, gauges: p => area(p), film: a => news.find(e => same(a, e) && e.clip), ride: e => ride(e) });
/* the rest of the world has no feed this fast, so there it is what GDACS rated Red at the last six-hourly check */
const reds = () => news.filter(e => e.live && e.level === 'Red').map(e => ({ id: 'RED-' + e.id, e, lv: 4, title: T.name(e), place: '', color: '#ff5a3d', far: T.line(e), num: 'Red alert, GDACS' }));
function alarmed() {
  const was = $('alarm').hidden; A.bar($('alarm'), [...alarms, ...reds()], { pick: a => a.e ? ride(a.e) : emergency(a) }); if (was !== $('alarm').hidden && !open_ && !under && earth) back(900); blocks();
}
A.watch(L => {
  alarms = L; if (earth) {
    rings = rings.filter(q => { if (q.e.kind === 'NOW') q.b.remove(); return q.e.kind !== 'NOW'; }); rings.push(...L.map(ring)); measure();
    if (open_?.kind === 'NOW') { const a = L.find(q => q.id === open_.id); if (a) { open_ = hot = a; siren.renew(a); } else leave(); } siren.ground(L);
  } alarmed(); if (wanted && A.good) { wanted = false; if (L.length) emergency(L[0]); }
});

/* ---------- start ---------- */
function open(first) { const h = decodeURIComponent(location.hash.slice(1)); if (h === 'storm-train') return location.replace('/storm-train/'); if (all.some(p => p.id === h)) { if (group) filter(''); if (under) earth.ring.bring(h); else dive(h, true); } else if (h === 'work' || h === 'projects') { if (earth) dive('', true); else $('projects').focus(); } else if (h === 'contact') $('contact').showModal(); else if (h === 'alert') { if (!first && alarms.length) emergency(alarms[0]); } else if (!first) rise(true); }
if (earth) { blocks(); const [a, b, d, x, y] = home(); if (calm) earth.cut(a, b, d, x, y); else earth.fly(a, b, d, x, y, 2600); }
addEventListener('hashchange', () => open(false)); addEventListener('resize', () => { measure(); blocks(); if (under) { const [d, sx, sy] = deep(); Object.assign(earth.view, { d, sx, sy }); } else if (dials?.on) dials.aim(); else if (siren?.on) siren.aim(); else if (open_) { const [sx, sy] = shift(); Object.assign(earth.view, { sx, sy }); } else if (earth) earth.cut(...home()); });
open(true); blocks();
