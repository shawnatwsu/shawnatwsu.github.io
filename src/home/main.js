/* The home page: pins on the globe, the strip of projects and the card. */
import { createEarth } from './earth.js';
const $ = i => document.getElementById(i), root = document.documentElement, all = JSON.parse($('hub').textContent), items = new Map([...document.querySelectorAll('#strip li')].map(l => [l.dataset.id, l]));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = () => matchMedia('(max-width:760px),(max-height:520px)').matches, COLOR = { air: '#7cc7ff', climate: '#ffb057', gis: '#8fe3a8' };
let earth = null, picked = null, group = '', feed = {};

/* ---------- windows ---------- */
const movie = $('movie'), reel = movie.querySelector('video'); for (const a of document.querySelectorAll('.film')) a.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); movie.showModal(); reel.play().catch(() => { }); }); /* plays right here, without loading Storm Train first */
movie.addEventListener('close', () => reel.pause()); movie.querySelector('.shut').addEventListener('click', () => movie.close());
for (const b of document.querySelectorAll('[data-open]')) b.addEventListener('click', () => $(b.dataset.open).showModal());
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d) d.close(); });

try { earth = createEarth($('gl'), { calm, small: small(), saver: !!navigator.connection?.saveData }); } catch { root.classList.add('flat'); $('lead').textContent = 'Pick a project to open it.'; }

/* ---------- where the globe sits beside the words ---------- */
const rad = Math.PI / 180, place = window.WHERE?.(), away = place && Math.acos(Math.sin(place.lat * rad) * Math.sin(38 * rad) + Math.cos(place.lat * rad) * Math.cos(38 * rad) * Math.cos((place.lon + 101) * rad)) > 40 * rad; /* from the device's time zone only; North America keeps the view with all the pins */
const home = () => { const v = seat(); if (away) { v[0] = place.lon; v[1] = Math.max(-45, Math.min(50, place.lat * .85)); } return v; };
const free = () => { const a = Math.max($('train').getBoundingClientRect().bottom, small() ? $('say').getBoundingClientRect().bottom : 0), b = $('projects').getBoundingClientRect().top; return ((a + b) / 2 - innerHeight / 2) / innerHeight; };
const seat = () => { const s = small(), tall = innerHeight > innerWidth; return s ? tall ? [-103, 39, 4.5, 0, free()] : [-103, 38, 3.2, .12, .1] : [-101, 33, 3.1, .10, .10]; };
const shift = () => { const s = small(), tall = innerHeight > innerWidth; if (s && tall) { const p = $('panel'), y = p.hidden ? innerHeight * .58 : p.getBoundingClientRect().top; return [0, (($('train').getBoundingClientRect().bottom + y) / 2 - innerHeight / 2) / innerHeight]; } return s ? [-.16, .06] : [-.04, .06]; };
const back = ms => { const [a, b, d, x, y] = home(); earth?.fly(a, b, d, x, y, ms); };

/* ---------- pins ---------- */
const pins = earth ? all.filter(p => p.pin).map(p => { const b = document.createElement('button'); b.type = 'button'; b.className = 'm ' + p.group; b.innerHTML = '<b></b>'; b.firstChild.textContent = p.short || p.name; b.setAttribute('aria-label', p.name); b.addEventListener('click', () => pick(p.id)); $('marks').append(b); return { p, b, w: 0 }; }) : [];
let rings = [], hot = null; const measure = () => [...pins, ...rings].forEach(q => { q.w = q.b.firstChild.offsetWidth; });
document.fonts?.ready.then(measure); measure();
let solid = [], alone = false, notes = [];
const blocks = () => { solid = ['train', 'say', 'projects', 'panel', 'north'].map(i => $(i)).filter(e => !e.hidden && getComputedStyle(e).visibility !== 'hidden').map(e => { const r = e.getBoundingClientRect(); return [r.left - 6, r.top - 6, r.right + 6, r.bottom + 6]; }); solid.push([0, 0, innerWidth, small() ? 52 : 60]); };
const hits = (a, L) => L.some(b => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]);
function draw() {
  for (const n of notes) { const s = earth.project(n.lon, n.lat); n.e.classList.toggle('on', s.seen && !hits([s.x - 8, s.y - 8, s.x + 8, s.y + 8], solid)); n.e.style.transform = `translate(${s.x.toFixed(1)}px,${(s.y + 11).toFixed(1)}px) translateX(-50%)`; }
  const used = [];
  for (const q of [...rings].sort((a, b) => (b.e === hot) - (a.e === hot))) {
    const s = earth.project(q.at.lon, q.at.lat), dot = [s.x - 13, s.y - 13, s.x + 13, s.y + 13], on = s.seen && !group && !picked && !hits(dot, solid); q.b.classList.toggle('on', on); if (!on) continue; q.b.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`; q.b.classList.toggle('hot', q.e === hot);
    const R = [s.x + 14, s.y - 14, s.x + 18 + q.w, s.y + 14], L = [s.x - 18 - q.w, s.y - 14, s.x - 14, s.y + 14], ok = (q.left ? [L, R] : [R, L]).find(r => r[0] > 4 && r[2] < innerWidth - 4 && !hits(r, used) && !hits(r, solid)); q.left = ok ? ok === L : q.left; q.b.classList.toggle('left', !!q.left); q.b.classList.toggle('bare', !ok || small() && q.e !== hot); if (ok) used.push(ok); used.push(dot);
  }
  const order = picked ? [...pins].sort((a, b) => (b.p.id === picked) - (a.p.id === picked)) : pins;
  const pos = order.map(q => { const s = earth.project(...q.p.pin); return { q, ...s, dot: [s.x - 9, s.y - 9, s.x + 9, s.y + 9] }; });
  for (const { q, x, y, seen, dot } of pos) {
    const on = seen && (!group || q.p.group === group || q.p.id === picked) && (!picked || q.p.id === picked || !small() && !alone) && !hits(dot, solid) && !hits(dot, used); q.b.classList.toggle('on', on); if (!on) continue;
    q.b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; const sel = q.p.id === picked; q.b.classList.toggle('sel', sel);
    const R = [x + 11, y - 13, x + 14 + q.w, y + 13], L = [x - 14 - q.w, y - 13, x - 11, y + 13], others = pos.filter(o => o.q !== q && o.seen && (!group || o.q.p.group === group)).map(o => o.dot);
    const free = r => r[0] > 4 && r[2] < innerWidth - 4 && !hits(r, used) && !hits(r, solid) && !hits(r, others);
    const side = q.left ? [L, R] : [R, L], ok = side.find(free); q.left = ok ? ok === L : q.left; q.b.classList.toggle('left', !!q.left); q.b.classList.toggle('bare', !sel && (!ok || !!picked)); if (ok) used.push(ok); used.push(dot);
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
  for (const n of notes) n.e.remove(); notes = (p?.dots || []).filter(d => d[2]).map(([lon, lat, name]) => { const e = document.createElement('span'); e.className = 'note'; e.textContent = name; $('marks').append(e); return { e, lon, lat }; });
  if (p?.dots) earth.points(p.dots.map(d => [d[0], d[1], 13]), COLOR[p.group]); else earth.points(null);
  if (!p?.live) return; const id = p.id; feed[p.live] ||= feeds[p.live]().catch(() => { delete feed[p.live]; return null; }); const f = await feed[p.live]; if (picked !== id) return;
  if (f) earth.points(f.pts, p.live === 'fires' ? '#ff7a45' : '#ffd84d'); $('now').textContent = f ? f.text : 'The live feed is not answering right now.';
}

/* ---------- picking ---------- */
let homeOf = null;
function pick(id, quiet) {
  const p = all.find(q => q.id === id) || null; if (!earth) return; quiet_(); shut(); if (homeOf) { homeOf[0].append(homeOf[1]); homeOf = null; } picked = p?.id || null; alone = !!p && (!!p.live || !p.pin); root.classList.toggle('picked', !!p);
  for (const [k, l] of items) l.classList.toggle('sel', k === picked);
  $('panel').hidden = !p; say();
  if (p) { const li = items.get(id), card = li.querySelector('.card'); homeOf = [li, card]; card.querySelector('img').loading = 'eager'; $('slot').append(card); $('panel').scrollTop = 0; if (group && group !== p.group) filter('', true); const [sx, sy] = shift(), k = small() && innerHeight > innerWidth ? p.view[2] > 4 ? 1.12 : 1.35 : 1; earth.fly(p.view[0], p.view[1], 1 + (p.view[2] - 1) * k, sx, sy); li.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', inline: 'nearest', block: 'nearest' }); if (!quiet) history.replaceState(null, '', '#' + id); }
  else { back(); if (!quiet) history.replaceState(null, '', location.pathname + location.search); }
  earth.area(p?.area, p ? COLOR[p.group] : 0); points(p); blocks();
}
const shown = () => all.filter(p => !group || p.group === group);
const step = n => { if (open_) { const i = news.indexOf(open_); return ride(news[(i + n + news.length) % news.length]); } const L = shown(), i = L.findIndex(p => p.id === picked); pick(L[(i + n + L.length) % L.length].id); };
function filter(g, keep) { group = g; for (const b of document.querySelectorAll('[data-group]')) if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', b.dataset.group === g); for (const l of items.values()) l.classList.toggle('off', !!g && l.dataset.group !== g); $('strip').scrollLeft = 0; if (!keep && picked) pick(null); arrows(); }
for (const b of document.querySelectorAll('button[data-group]')) b.addEventListener('click', () => filter(b.dataset.group));
for (const [id, l] of items) { const a = l.querySelector('.tile'); a.addEventListener('click', e => { if (!earth || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); pick(id === picked ? null : id); }); }
let last = null; $('luck').addEventListener('click', () => { const L = shown().filter(p => p.id !== last), p = L[Math.floor(Math.random() * L.length)]; last = p.id; pick(p.id); });
$('close').addEventListener('click', () => open_ ? leave() : pick(null)); $('north').addEventListener('click', () => { quiet_(); back(); }); $('prev').addEventListener('click', () => step(-1)); $('next').addEventListener('click', () => step(1));
$('gl').addEventListener('tap', () => { if (picked) pick(null); else if (open_) leave(); });
addEventListener('keydown', e => { if (!earth || document.querySelector('dialog[open]') || e.ctrlKey || e.altKey || e.metaKey) return; if (e.key === 'Escape') { if (picked) pick(null); else if (open_) leave(); } else if ((picked || open_) && e.key === 'ArrowRight') step(1); else if ((picked || open_) && e.key === 'ArrowLeft') step(-1); });

/* ---------- the strip ---------- */
const strip = $('strip'), arrows = () => { document.querySelector('.go.back').hidden = strip.scrollLeft < 8; document.querySelector('.go.on').hidden = strip.scrollLeft + strip.clientWidth > strip.scrollWidth - 8; };
strip.addEventListener('scroll', arrows, { passive: true }); strip.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); strip.scrollLeft += e.deltaY; } }, { passive: false });
document.querySelector('.go.back').addEventListener('click', () => strip.scrollBy({ left: -strip.clientWidth * .7, behavior: calm ? 'auto' : 'smooth' })); document.querySelector('.go.on').addEventListener('click', () => strip.scrollBy({ left: strip.clientWidth * .7, behavior: calm ? 'auto' : 'smooth' }));

/* ---------- what the picture is ---------- */
const clock = t => new Intl.DateTimeFormat('en-US', { ...(Date.now() - t > 432e5 ? { month: 'long', day: 'numeric' } : {}), hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(t);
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
function passing(e) { const t = performance.now(); if (!earth || t - began < 5500 || t < busy || t - moved < 2500 || picked || open_ || group || document.hidden || document.querySelector('dialog[open]')) return false; hot = e; train.mark(e); if (e) look(e); else back(2300); }
function shut() { if (!open_) return; open_ = hot = null; $('slot').replaceChildren(); $('panel').hidden = true; root.classList.remove('picked'); train.mark(null); }
function leave() { quiet_(); const e = open_; shut(); hot = e; train.mark(e); say(); blocks(); if (e) look(e); }
/* one event: the globe goes there and a card says what it was. Its button plays it on Storm Train */
function ride(e) {
  if (!earth) { board(e); location.href = '/storm-train/'; return; } if (picked) pick(null); shut(); quiet_(); open_ = hot = e; const c = document.createElement('article'), [who, url] = T.from(e); c.className = 'card event'; c.style.setProperty('--c', T.color(e)); c.setAttribute('aria-label', T.name(e));
  c.innerHTML = '<div class="pic"><canvas></canvas></div><div class="words"><p class="meta"><i></i><span></span></p><h2></h2><p class="what"></p><p class="links"><a class="main" href="/storm-train/#week">Watch it on Storm Train</a><a class="more" href="/storm-train/#week">This week</a></p><p class="data">Source: <a></a></p></div>';
  c.querySelector('.meta span').textContent = e.kind === 'EN' ? 'Ongoing' : e.live ? `${T.state(e, Date.now() / 1000)}, since ${T.md(e.a)}` : T.dates(e); c.querySelector('h2').textContent = T.name(e); c.querySelector('.what').textContent = T.say(e); const s = c.querySelector('.data a'); s.textContent = who; s.href = url; c.querySelector('.main').addEventListener('click', () => board(e));
  $('slot').replaceChildren(c); $('panel').hidden = false; $('panel').scrollTop = 0; root.classList.add('picked'); const img = train.film[news.indexOf(e)]; if (img) T.reel(c.querySelector('canvas'), img, calm); else c.querySelector('.pic').remove(); train.mark(e); train.show(e); blocks(); look(e, true);
}
const board = e => { try { sessionStorage.setItem('ride', String(e.id)); } catch { } };
const engine = (L, sub) => { train = T.build($('train'), { L, head: 'Storm Train', sub, href: '/storm-train/#week', calm, saver: !!navigator.connection?.saveData, pick: ride, arrive: passing, speed: small() ? 22 : 26 }); };
engine([], 'Live weather on a 3D globe');
T.load().then(({ J, sea }) => { const now = T.today(J, sea); news = now.L; engine(news, now.fresh && !now.quiet ? `New events, ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : 'The latest big events');
  if (earth) { rings = news.map(e => { const b = document.createElement('button'); b.type = 'button'; b.className = 'm ring'; b.style.setProperty('--c', T.color(e)); b.innerHTML = '<b></b><s></s><s></s>'; b.firstChild.textContent = T.name(e); b.setAttribute('aria-label', `${T.name(e)}, ${T.state(e, Date.now() / 1000)}`); b.addEventListener('click', () => ride(e)); $('marks').append(b); return { e, b, w: 0, at: T.spot(e) }; }); measure(); } blocks(); }).catch(x => console.warn('train', x.message));

/* ---------- start ---------- */
function open(first) { const h = decodeURIComponent(location.hash.slice(1)); if (h === 'storm-train') return location.replace('/storm-train/'); if (all.some(p => p.id === h)) pick(h, true); else if (h === 'contact') $('contact').showModal(); else if (h === 'projects') { if (picked) pick(null, true); $('projects').focus({ preventScroll: true }); } else if (!first && picked) pick(null, true); }
if (earth) { blocks(); const [a, b, d, x, y] = home(); if (calm) earth.cut(a, b, d, x, y); else earth.fly(a, b, d, x, y, 2600); }
addEventListener('hashchange', () => open(false)); addEventListener('resize', () => { measure(); blocks(); arrows(); if (picked || open_) { const [sx, sy] = shift(); Object.assign(earth.view, { sx, sy }); } else if (earth) earth.cut(...home()); });
open(true); blocks(); arrows();
