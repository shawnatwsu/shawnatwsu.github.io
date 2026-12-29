/* The Research page: a wheel through an apple's year, 50 climate model runs and 21 city discs.
   research.json is made by "Research page/draw.py" from Shawn's own figures and data. */
import D from './research.json';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', C = Object.fromEntries([...A].map((c, i) => [c, i]));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), rgb = c => `rgb(${c})`, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ramp = (v, a, b) => clamp((v - a) / (b - a));
const along = (stops, t) => { const k = clamp(t) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(k)); return mix(stops[i], stops[i + 1], k - i); };

/* ---------- which of the three is open ---------- */
const tabs = $$('[role=tab]'), opened = {}, HASH = { runs: '50-futures', cities: 'hot-cities' };   /* not the panels' own ids, so the page does not jump */
function open(id, move) {
  for (const t of tabs) { const on = t.id === 't-' + id; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; document.getElementById(t.id.slice(2)).hidden = !on; if (on && move) t.focus(); }
  if (id !== 'year') run(false); if (id !== 'runs') flip(false); if (!opened[id]) { opened[id] = 1; starts[id]?.(); }
  history.replaceState(null, '', id === 'year' ? location.pathname + location.search : '#' + HASH[id]);
}
tabs.forEach((t, i) => { t.addEventListener('click', () => open(t.id.slice(2))); t.addEventListener('keydown', e => { const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]; if (n === undefined) return; e.preventDefault(); open(tabs[(n + tabs.length) % tabs.length].id.slice(2), true); }); });

/* ---------- 1. an apple's year ---------- */
/* County results: the study's abstract, and its county charts for "no clear change". */
const less = ['Less cold', 'Less cold', 'Less cold'], flat = 'No clear change';
const M = {
  cp: { span: [8, 14], text: 'Apple trees need to bank a certain amount of chill between September and March. Without enough, the buds open unevenly.', lo: 'More chill', hi: 'Less chill', key: 'Brightest: 3.9 or more chill portions each decade.', alt: 'US map: chill went up in the north and down in the south and California', three: null },
  cdd: { span: [10, 14], text: 'How much below-freezing cold piles up from November to March.', lo: 'More cold', hi: 'Less cold', key: 'Brightest: 31 or more degree days (°C) each decade.', alt: 'US map: less winter cold across most of the north and the mountains', three: less },
  gdd1: { span: [0, 3], text: 'Warmth that adds up from January to April. It wakes the buds and brings on the flowers.', lo: 'Less warmth', hi: 'More warmth', key: 'Brightest: 31 or more degree days (°C) each decade.', alt: 'US map: more early warmth across the south, little change in the north', three: [flat, flat, flat] },
  gdd2: { span: [0, 8], text: 'Warmth that adds up over the whole growing season, January to September.', lo: 'Less warmth', hi: 'More warmth', key: 'Brightest: 54 or more degree days (°C) each decade.', alt: 'US map: more growing warmth almost everywhere', three: ['More warmth', 'More warmth', 'More warmth'] },
  heat: { span: [5, 7], text: 'Days above 93 °F, from June to August. Apples can get sunburned.', lo: 'Fewer hot days', hi: 'More hot days', key: 'Brightest: 3 or more days each decade.', alt: 'US map: more extreme heat days in the west and Texas, fewer in parts of the Midwest', three: ['More hot days', flat, flat] },
  nights: { span: [7, 8], text: 'Nights that stay above 59 °F in August and September. Warm fall nights can leave apples with less color.', lo: 'Fewer warm nights', hi: 'More warm nights', key: 'Brightest: 2 or more nights each decade.', alt: 'US map: more warm nights across most of the country', three: ['More warm nights', 'More warm nights', 'More warm nights'] }
};
const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const PHASE = ['Resting and chilling', 'Buds start to wake', 'Bud break and flowering', 'Bud break and flowering', 'Fruit starts to grow', 'Fruit growing', 'Fruit growing', 'Ripening and coloring', 'Ripening and coloring', 'Resting and chilling', 'Resting and chilling', 'Resting and chilling'];
const FIRST = ['cdd', 'cdd', 'gdd1', 'gdd1', 'gdd2', 'heat', 'heat', 'heat', 'nights', 'cp', 'cp', 'cdd'], COUNTY = ['Yakima, Washington', 'Kent, Michigan', 'Wayne, New York'];
const counts = (id, m) => { const [a, b] = M[id].span; return (m >= a && m <= b) || (m + 12 >= a && m + 12 <= b); };
const wheel = $('#wheel'); let when = 3.5, target = 3.5, month = -1, pick = '', mine = false, spinning = 0, last = 0;
function show(id) {
  if (id === pick) return; pick = id; const m = M[id], img = $('#trend'); $('#what').textContent = m.text; $('#lo').textContent = m.lo; $('#hi').textContent = m.hi; $('#key').textContent = m.key;
  const next = new Image(); next.src = `/media/research/${id}.webp`.replace(/^\//, img.dataset.base ?? '/'); next.decode().catch(() => {}).then(() => { if (pick === id) { img.src = next.src; img.alt = m.alt; } });
  $('#three').innerHTML = m.three ? m.three.map((t, i) => `<li class="${t === flat ? 'flat' : ''}"><span>${COUNTY[i]}</span><b>${t}</b></li>`).join('') : '<li class="note">The study mapped this one, but didn\'t chart it by county.</li>';
  for (const g of $$('.ring')) g.classList.toggle('on', g.dataset.id === id); for (const b of $$('[data-pick]')) b.setAttribute('aria-pressed', b.dataset.pick === id);
}
function setMonth(m) {
  if (m === month) return; month = m; $('#month').textContent = LONG[m]; $('#phase').textContent = PHASE[m]; wheel.setAttribute('aria-valuenow', m + 1); wheel.setAttribute('aria-valuetext', LONG[m]);
  for (const t of $$('.mo')) t.classList.toggle('on', +t.dataset.m === m); for (const g of $$('.ring')) g.classList.toggle('now', counts(g.dataset.id, m)); for (const b of $$('[data-pick]')) b.hidden = !counts(b.dataset.pick, m);
  if (!mine || !counts(pick, m)) { mine = false; show(FIRST[m]); }
}
const WOODS = [[52, 66, 92], [60, 82, 104], [70, 104, 112], [84, 132, 146], [82, 136, 150], [88, 142, 158], [104, 142, 146], [128, 134, 116], [136, 112, 82], [110, 84, 68], [66, 68, 86], [50, 62, 90], [52, 66, 92]];
const rnd = (e, k, v) => e.setAttribute(k, v);
function draw() {
  const t = ((when % 12) + 12) % 12, a = t * 30; rnd($('#slice'), 'transform', `rotate(${a} 300 300)`); rnd($('#hand'), 'transform', `rotate(${a} 300 300)`);
  rnd($('#sky'), 'fill', rgb(along(WOODS, t / 12)));
  const winter = Math.max(ramp(t, 10.9, 11.6), 1 - ramp(t, 1.4, 2.2)), leaves = ramp(t, 3.3, 4.8) * (1 - ramp(t, 10.1, 10.8)), fall = ramp(t, 9, 10), bud = ramp(t, 1.8, 3) * (1 - ramp(t, 3.2, 3.6)), bloom = ramp(t, 2.9, 3.5) * (1 - ramp(t, 4.2, 4.9)), size = ramp(t, 4.7, 8.6) * (1 - ramp(t, 9.55, 9.9)), red = ramp(t, 7, 8.9);
  $('#snow').style.opacity = winter; $('#cap').style.opacity = winter; if (!calm) rnd($('#snow'), 'transform', `translate(0 ${(performance.now() / 60) % 12})`);
  for (const l of $('#leaves').children) { const at = l.dataset.at ??= l.getAttribute('transform'); rnd(l, 'transform', `${at} scale(${leaves.toFixed(3)})`); rnd(l, 'fill', rgb(mix([120, 190, 96], [226, 150, 48], fall))); }
  $('#buds').style.opacity = bud; for (const b of $('#bloom').children) { const at = b.dataset.at ??= b.getAttribute('transform'); rnd(b, 'transform', `${at} scale(${bloom.toFixed(3)})`); }
  rnd($('#fruit'), 'transform', `translate(301 ${272 + ramp(t, 9.45, 9.8) * 70}) scale(${(size * .98).toFixed(3)})`); $('#fruit').style.opacity = size > .02 ? 1 : 0; rnd($('#skin'), 'fill', rgb(mix([150, 196, 82], [214, 40, 44], red)));
}
function tick(now) { const dt = Math.min(60, now - last); last = now; if (spinning) target += dt / 1500; const gap = target - when; when += Math.abs(gap) < .002 ? gap : gap * (calm ? 1 : Math.min(1, dt / 90)); setMonth(Math.floor(((when % 12) + 12) % 12)); draw(); if (!$('#year').hidden && (spinning || Math.abs(target - when) > .002)) requestAnimationFrame(tick); else going = false; }
let going = false; const go = () => { if (!going) { going = true; last = performance.now(); requestAnimationFrame(tick); } };
const turn = m => { let d = (m - target) % 12; if (d > 6) d -= 12; if (d < -6) d += 12; target += d; go(); };
function run(on) { spinning = on ? 1 : 0; const b = $('#spin'); b.setAttribute('aria-pressed', on); b.textContent = on ? 'Stop' : 'Run the year'; if (on) { mine = false; go(); } }
const angle = e => { const r = wheel.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; return { m: ((Math.atan2(x, -y) / Math.PI * 6) + 12) % 12, r: Math.hypot(x, y) / r.width * 668 }; };
let grab = null; wheel.addEventListener('pointerdown', e => { const p = angle(e); if (p.r > 325) return; e.preventDefault(); wheel.classList.add('byhand'); wheel.focus({ preventScroll: true }); run(false); grab = { id: e.target.closest('.ring')?.dataset.id, x: e.clientX, y: e.clientY }; wheel.setPointerCapture(e.pointerId); if (!grab.id) turn(p.m); });
wheel.addEventListener('pointermove', e => { if (!grab) return; if (Math.hypot(e.clientX - grab.x, e.clientY - grab.y) > 5) { grab.moved = true; } if (grab.moved || !grab.id) turn(angle(e).m); });
for (const n of ['pointerup', 'pointercancel']) wheel.addEventListener(n, e => { if (grab && !grab.moved && grab.id && n === 'pointerup') { const m = Math.floor(angle(e).m); show(grab.id); mine = true; turn(m + .5); } else if (grab) turn(Math.floor(((target % 12) + 12) % 12) + .5); grab = null; });
wheel.addEventListener('keydown', e => { wheel.classList.remove('byhand'); const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return; e.preventDefault(); run(false); turn(Math.floor(((target % 12) + 12) % 12) + d + .5); });
$('#spin').addEventListener('click', () => run(!spinning)); for (const b of $$('[data-pick]')) b.addEventListener('click', () => { run(false); show(b.dataset.pick); mine = true; });

/* ---------- 2. 50 futures ---------- */
const HEAT = [[28, 38, 42], [74, 48, 30], [130, 74, 28], [188, 108, 32], [236, 148, 46], [255, 196, 96], [255, 238, 190]], US = Object.values(D.states).map(p => new Path2D(p)), CELL = D.cells.map(c => { const p = new Path2D(); p.moveTo(c[0], c[1]); p.lineTo(c[2], c[3]); p.lineTo(c[4], c[5]); p.lineTo(c[6], c[7]); p.closePath(); return p; });
const land = new Path2D(); for (const p of US) land.addPath(p);
function paint(cv, i, lines) { const x = cv.getContext('2d'), k = cv.width / D.w; x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, D.w, D.h); x.save(); x.clip(land); x.fillStyle = '#1c2a2e'; x.fillRect(0, 0, D.w, D.h); x.lineWidth = 1.4; CELL.forEach((p, j) => { const c = rgb(along(HEAT, C[D.runs[i][j]] / 50)); x.fillStyle = x.strokeStyle = c; x.fill(p); x.stroke(p); }); x.restore(); if (lines) { x.strokeStyle = '#d6e2e25c'; x.lineWidth = 1.3; for (const p of US) x.stroke(p); } }
let cur = 23, flipping = 0;
function setRun(i) { cur = i; paint($('#run'), i, true); $('#num').textContent = D.avg[i].toFixed(1); $('#which').textContent = 'run ' + (i + 1); $$('#tiles button').forEach((b, j) => b.setAttribute('aria-pressed', j === i)); $$('#dots circle').forEach(c => c.classList.toggle('on', +c.dataset.i === i)); }
function flip(on) { clearInterval(flipping); flipping = 0; const b = $('#flip'); b.setAttribute('aria-pressed', on); b.textContent = on ? 'Stop' : 'Flip through all 50'; if (on) flipping = setInterval(() => setRun((cur + 1) % 50), calm ? 1500 : 380); }
/* ---------- 3. 21 cities ---------- */
const COOL = [[132, 200, 248], [70, 130, 190], [38, 74, 106], [30, 40, 46], [92, 54, 28], [152, 84, 28], [214, 126, 36], [255, 182, 78], [255, 232, 176]];
const heat = v => v <= 4 ? along(COOL.slice(0, 4), v / 3.6) : along(COOL.slice(3), (v - 3.6) / 10);
const REG = ['Southwest', 'Northwest', 'Midwest', 'Northeast', 'Southeast', 'Southern Plains', 'Northern Plains'], cities = Object.keys(D.cities);
function orb(cv, name) { const c = D.cities[name], x = cv.getContext('2d'), s = cv.width, q = document.createElement('canvas'); q.width = c.w; q.height = c.h; const y = q.getContext('2d'); [...c.v].forEach((v, i) => { y.fillStyle = rgb(heat(C[v])); y.fillRect(i % c.w, Math.floor(i / c.w), 1, 1); }); x.clearRect(0, 0, s, s); x.save(); x.beginPath(); x.arc(s / 2, s / 2, s / 2 - 1, 0, 7); x.clip(); x.imageSmoothingEnabled = false; x.drawImage(q, -s * .035, -s * .035, s * 1.07, s * 1.07); x.restore(); }
function setCity(n) { orb($('#city'), n); $('#cname').textContent = n; const r = REG[Math.floor(cities.indexOf(n) / 3)]; $$('[data-region]').forEach(l => l.classList.toggle('on', l.dataset.region === r)); $$('#orbs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.city === n)); }

const starts = {
  runs() {
    const tiles = $('#tiles'); D.runs.forEach((_, i) => { const b = document.createElement('button'), c = document.createElement('canvas'); b.type = 'button'; c.width = 200; c.height = 127; b.setAttribute('aria-label', 'Run ' + (i + 1)); b.append(c); tiles.append(b); paint(c, i, false); b.addEventListener('click', () => { flip(false); setRun(i); }); b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !flipping) setRun(i); }); });
    const lo = 2.5, hi = 3.7, X = v => 14 + (v - lo) / (hi - lo) * 492, used = []; let s = '<line x1="14" x2="506" y1="66" y2="66"/>'; for (const v of [2.6, 2.8, 3, 3.2, 3.4, 3.6]) s += `<text x="${X(v)}" y="86">${v.toFixed(1)}</text>`;
    D.avg.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]).forEach(([v, i]) => { const x = X(v); let y = 57; while (used.some(u => Math.hypot(u[0] - x, u[1] - y) < 11.5)) y -= 3; used.push([x, y]); s += `<circle cx="${x.toFixed(1)}" cy="${y}" r="5" data-i="${i}"/>`; });
    $('#dots').innerHTML = s; $('#dots').addEventListener('click', e => { const i = e.target.dataset?.i; if (i) { flip(false); setRun(+i); } }); $('#flip').addEventListener('click', () => flip(!flipping)); for (const b of $$('[data-run]')) b.addEventListener('click', () => { flip(false); setRun(b.dataset.run - 1); }); setRun(cur);
  },
  cities() { const box = $('#orbs'); for (const n of cities) { const b = document.createElement('button'), c = document.createElement('canvas'), t = document.createElement('span'); b.type = 'button'; b.dataset.city = n; c.width = c.height = 168; t.textContent = n; b.append(c, t); box.append(b); orb(c, n); b.addEventListener('click', () => setCity(n)); b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') setCity(n); }); } setCity('Phoenix'); }
};
const img = $('#trend'); img.dataset.base = img.getAttribute('src').split('media/')[0]; setMonth(3); draw(); const first = Object.keys(HASH).find(k => '#' + HASH[k] === location.hash); open(first || 'year');
if (!first && !calm) { when = 1.5; setMonth(1); go(); }
for (const id of Object.keys(M)) setTimeout(() => { new Image().src = img.dataset.base + `media/research/${id}.webp`; }, 1800);
