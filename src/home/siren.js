/* A dangerous storm right now, on the globe: every warning drawn where it is, and a card that lists them. The rules and the feed are in public/storm-train/alarm.js */
const rad = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), el = (k, c, s) => { const e = document.createElement(k); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
export function createSiren(earth, { A, clock, marks, seat, gauges, film, ride }) {
  let now = null, tips = [], all = [];
  const level = w => w.what === 'tornado' ? w.lv > 1 ? 'emergency' : w.seen ? 'confirmed' : w.lv ? 'considerable damage possible' : 'seen on radar' : w.lv > 1 ? 'emergency' : w.lv ? w.what === 'flash flood' ? 'considerable' : '' : '', till = w => `until ${clock(w.till)}`;
  /* the outlines. While a card is open with one warning picked, the others step back */
  const paint = () => earth.outlines([...new Map(all.flatMap(a => a.W).map(w => [w.id, w])).values()].map(w => ({ R: w.R, color: w.color, faint: !!now?.one && now.one !== w.id })));
  const ground = L => { all = L; paint(); };
  function aim(ms) {
    if (!now) return; const on = now.a.W.filter(w => w.R.length && (!now.one || w.id === now.one)), worst = on.filter(w => w.lv > 1), bad = worst.length ? worst : on.filter(w => w.lv || w.top || w.what !== 'flash flood'), W = bad.length ? bad : on /* a lone, lesser one far away doesn't pull the camera off the worst part */, P = W.flatMap(w => w.R.flat()), [sx, sy, wide, high] = seat(), H = innerHeight; let x = now.a.lon, y = now.a.lat, r = 700;
    if (P.length) { const X = P.map(p => p[0]), Y = P.map(p => p[1]), a = [Math.min(...X), Math.max(...X)], b = [Math.min(...Y), Math.max(...Y)]; x = (a[0] + a[1]) / 2; y = (b[0] + b[1]) / 2; r = clamp(Math.max((a[1] - a[0]) * 55.6 * Math.cos(y * rad) / Math.min(1, wide / high), (b[1] - b[0]) * 55.6), 90, 2600); }
    const d = clamp(1 + r / 6371 / .2867 * H / high * 1.45, now.one ? 1.11 : 1.16, 3), go = [x, y, d, sx, sy]; if (ms) earth.fly(...go, ms); else earth.cut(...go);
  }
  function label() {
    for (const q of tips) q.e.remove(); const seen = new Set();
    tips = now ? now.a.W.filter(w => w.at && (!now.one || w.id === now.one)).filter(w => { const k = w.what + w.where[0]; return !seen.has(k) && seen.add(k); }).slice(0, 6).map(w => { const e = el('span', 'tip'); e.style.setProperty('--c', w.color); e.append(el('b', '', A.up(w.what) + (w.lv > 1 ? ' emergency' : '')), el('span', '', `${A.names(w.where, w, 1)}, ${till(w)}`)); marks.append(e); const Y = w.R.flat().map(p => p[1]); return { e, lon: w.at[0], lat: Math.max(...Y), low: Math.min(...Y), w: e.offsetWidth / 2 + 3, t: e.offsetHeight + 8 }; }) : [];
  }
  function fill() {
    const { a, c, ping } = now, W = el('div', 'words'), m = el('p', 'meta'); m.append(el('i'), el('span', '', `Live, ${clock(A.good)}`)); W.append(m, el('h2', '', `${a.title}, ${a.place}`), el('p', 'what', A.say(a)));
    const d = el('ul', 'todo'); for (const [k, s, url] of A.safety(a)) { const li = el('li'), l = el('a', '', 'How'); l.href = url; l.setAttribute('aria-label', `How to stay safe: ${k}, National Weather Service`); li.append(el('b', '', k), ` ${s} `, l); d.append(li); } W.append(d);
    const u = el('ul', 'now3'); for (const w of a.W) { const li = el('li'), b = el('button'), s = level(w); b.type = 'button'; b.style.setProperty('--c', w.color); b.setAttribute('aria-pressed', now.one === w.id); b.append(el('b', '', A.up(w.what) + (s ? `, ${s}` : '')), el('span', '', `${A.names(w.where, w)}, ${till(w)}`)); if (w.near) b.append(el('span', '', w.near)); b.addEventListener('click', () => { now.one = now.one === w.id ? null : w.id; for (const q of u.querySelectorAll('button')) q.setAttribute('aria-pressed', q === b && !!now.one); paint(); label(); aim(1100); }); li.append(b); u.append(li); } W.append(u);
    const l = el('p', 'links'), o = el('a', 'main', 'Official page'); o.href = `https://www.weather.gov/${/^[a-z]{3}$|^k[a-z]{3}$/.test(a.W[0].office) ? a.W[0].office.slice(-3) : ''}`; l.append(o); if (ping) { const g = el('button', 'more', 'What the gauges say'); g.type = 'button'; g.addEventListener('click', () => gauges(ping)); l.append(g); } const f = film(a); if (f) { const g = el('button', 'more', 'See it from space'); g.type = 'button'; g.addEventListener('click', () => ride(f)); l.append(g); } W.append(l);
    const p = el('p', 'data', 'Source: '), s = el('a', '', 'National Weather Service'); s.href = 'https://www.weather.gov/alerts'; p.append(s, '. This page can lag or miss one. For safety, go by your local officials.'); W.append(p); c.replaceChildren(W);
  }
  function open(a, c, ping) { now = { a, c, ping, one: null }; earth.area(a.s, '#dfe7e4', .62); /* half lit, so the warnings stand out against the clouds */ fill(); paint(); label(); aim(1900); }
  function renew(a) { if (!now) return; const top = now.c.parentElement?.parentElement?.scrollTop; now.a = a; if (!a.W.some(w => w.id === now.one)) now.one = null; fill(); label(); if (now.c.parentElement?.parentElement) now.c.parentElement.parentElement.scrollTop = top; }
  function clear() { if (!now) return; now = null; for (const q of tips) q.e.remove(); tips = []; earth.area(null); paint(); }
  function place(used, hits, solid) { /* above the outline, or below it when something is in the way */ for (const q of tips) { const on = [0, 1].some(k => { const s = earth.project(q.lon, k ? q.low : q.lat), R = [s.x - q.w, k ? s.y : s.y - q.t, s.x + q.w, k ? s.y + q.t : s.y]; if (!s.seen || R[0] < 2 || R[2] > innerWidth - 2 || hits(R, used) || hits(R, solid)) return false; q.e.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,${k ? '6px' : 'calc(-100% - 6px)'})`; used.push(R); return true; }); q.e.classList.toggle('on', on); } }
  return { open, renew, clear, aim, place, ground, get on() { return now?.a.s; } };
}
