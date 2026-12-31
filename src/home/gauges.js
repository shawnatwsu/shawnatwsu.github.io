/* What the gauges say in a place with a warning: tiles in the card, and a column on the globe where each gauge stands. The readings are collected every six hours by storms/gauges.py */
const inch = v => v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v ? v.toFixed(2) : '0';
const KIND = {
  rain: { t: 'Rain in 24 hours', u: 'in', c: '#4aa3ff', f: inch, top: 8, best: 'Highest', of: 'rain gauges' },
  fresh: { t: 'New snow in 24 hours', u: 'in', c: '#6fdcff', f: v => v >= 10 ? v.toFixed(0) : v.toFixed(1), top: 30, best: 'Most', of: 'snow stations' },
  deep: { t: 'Snow on the ground', u: 'in', c: '#8fa9ff', f: v => v.toFixed(0), top: 100, best: 'Deepest', of: 'snow stations' },
  river: { t: 'Rivers in flood', u: '', c: '#ee8a35', best: '', of: '' },
  gust: { t: 'Strongest wind', u: 'mph', c: '#7fe3c4', f: v => v.toFixed(0), top: 100, best: 'Strongest', of: 'stations' },
  cold: { t: 'Coldest', u: '°F', c: '#7db4ff', f: v => v.toFixed(0).replace('-', '−'), low: -70, top: 80, best: 'Coldest', of: 'stations' },
  warm: { t: 'Warmest', u: '°F', c: '#ffa04f', f: v => v.toFixed(0).replace('-', '−'), low: -20, top: 120, best: 'Warmest', of: 'stations' },
};
/* which gauges matter first for which warning */
const FIRST = { wind: ['gust'], snow: ['fresh', 'deep'], rain: ['rain', 'river'], thunder: ['rain', 'gust'], coast: ['gust'], cold: ['cold'], heat: ['warm'], fire: ['warm', 'gust', 'rain'], dust: ['gust'], avalanche: ['deep', 'fresh'], slide: ['rain'] };
const STAGE = ['', 'close to flooding', 'minor flooding', 'moderate flooding', 'major flooding'], WATER = ['', '#f2d16b', '#ee8a35', '#e5484d', '#c77dff'];
const FROM = {
  acis: [['Climate stations and volunteers, ACIS', 'https://www.rcc-acis.org/']], snotel: [['USDA SNOTEL', 'https://wcc.sc.egov.usda.gov/reports/SelectUpdateReport.html']], nwps: [['National Weather Service river gauges', 'https://water.noaa.gov/']], air: [['Airport stations, NOAA', 'https://aviationweather.gov/']],
  land: [['National weather stations, passed on by NOAA', 'https://tgftp.nws.noaa.gov/']], cpc: [['NOAA Climate Prediction Center', 'https://psl.noaa.gov/data/gridded/data.cpc.globalprecip.html']],
};
const rad = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

export function createDials(earth, { calm, clock, marks, seat }) {
  let data = null, now = null, tips = [];
  const load = () => data ||= fetch('/storm-train/clips/gauges.json').then(r => { if (!r.ok) throw Error('no gauges yet'); return r.json(); }).then(J => { if (Date.now() / 1000 - J.t > 36 * 3600) throw Error('the gauge readings are old'); return J; }).catch(x => { data = null; throw x; });
  const day = s => new Date(s + 'T12:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });

  /* the tiles worth showing, the ones about the warning first */
  function pickOut(e, M) {
    const first = e.f.flatMap(q => FIRST[q[0]] || []), all = [...new Set([...first, 'rain', 'fresh', 'deep', 'river', 'gust', 'cold', 'warm'])];
    return all.filter(k => M[k] && (k !== 'gust' || first.includes(k) || M[k].L[0][0] >= 25) && (k !== 'river' || M[k].s.slice(1).some(n => n))).slice(0, innerWidth <= 760 && innerHeight > innerWidth ? 4 : 6);
  }
  function note(k, m) {
    const K = KIND[k], p = el('p', 'told'), [v, , , , t] = m.L[0]; let s;
    if (k === 'river') { const w = [4, 3, 2, 1].filter(i => m.s[i - 1]).map(i => `${m.s[i - 1]} ${STAGE[i]}`); s = `River gauges: ${w.join(', ')}. The highest: ${m.L[0][1]}.`; }
    else {
      const when = typeof t === 'string' ? `on ${day(t)}` : k === 'rain' ? `in the 24 hours to ${clock(t * 1000)}` : `at ${clock(t * 1000)}`, n = m.n.toLocaleString('en-US');
      s = m.by === 'cpc' ? `Rain gauges averaged over squares about 35 miles wide, ${n} of them, ${when}.` : k === 'rain' && !v ? `Dry at all ${n} rain gauges ${when}.` : m.n < 2 ? `One station, ${when}.` : `${K.best} of ${n} ${K.of}, ${when}.`; if (k === 'rain' && v && now.icy) s += ' Melted snow counts too.';
    }
    p.append(s + ' '); for (const [i, [name, url]] of m.by.split('+').flatMap(b => FROM[b] || []).entries()) { if (i) p.append(', '); const a = el('a', '', name); a.href = url; p.append(a); } return p;
  }
  /* the columns of one kind, each as tall as its reading */
  function raise(k) {
    const m = now.M[k], K = KIND[k], V = m.L.map(q => q[0]), hi = Math.max(...V), lo = Math.min(...V); now.k = k; for (const b of now.box.querySelectorAll('.dial')) b.setAttribute('aria-pressed', b.dataset.k === k); now.box.querySelector('.told')?.remove(); now.box.append(note(k, m));
    const tall = v => k === 'river' ? v / 4 : K.low != null ? .35 + .65 * (hi === lo ? 1 : k === 'cold' ? (hi - v) / (hi - lo) : (v - lo) / (hi - lo)) : hi ? Math.max(.03, v / hi) : .03, color = k === 'river' ? WATER[Math.max(...V)] : K.c;
    earth.columns(m.L.map(q => [q[3], q[2], tall(q[0])]), color); for (const q of tips) q.e.remove();
    tips = hi || K.low != null ? m.L.filter(q => q[0] || K.low != null).slice(0, 6).map((q, i) => { const e = el('span', 'tip'); e.style.setProperty('--c', k === 'river' ? WATER[q[0]] : K.c); e.append(el('b', '', k === 'river' ? STAGE[q[0]] : `${K.f(q[0])} ${K.u}`)); if (i < 3) e.append(el('span', '', k === 'river' ? q[1].split(',')[0] : q[1])); marks.append(e); return { e, lon: q[3], lat: q[2], h: tall(q[0]), w: 0 }; }) : []; for (const q of tips) { q.w = q.e.offsetWidth / 2 + 3; q.t = q.e.offsetHeight + 6; }
  }
  /* The camera stands south of the place and looks up at it, so the columns can be seen from the side */
  function aim(ms) {
    if (!now) return; const { e, M } = now, P = M ? Object.values(M).flatMap(m => m.L.map(q => [((q[3] - e.lon + 540) % 360) - 180, q[2]])) : [], W = innerWidth, H = innerHeight, [sx, sy, wide, high] = seat(); let x = 0, y = e.lat, r = 500;
    if (P.length > 1) { const X = P.map(p => p[0]), Y = P.map(p => p[1]), a = [Math.min(...X), Math.max(...X)], b = [Math.min(...Y), Math.max(...Y)]; const w = (a[1] - a[0]) * 55.6 * Math.cos(y * rad), h = (b[1] - b[0]) * 55.6; if (Math.max(w, h) < 2600) { x = (a[0] + a[1]) / 2; y = (b[0] + b[1]) / 2; } r = clamp(Math.max(w / Math.min(1, wide / high), h), 260, 2600); }
    const d = clamp(1 + r / 6371 / .2867 * H / high * (high < 420 ? 1.65 : 1.5), 1.42, 2.8), lean = r > 2200 ? 24 : 40, tilt = lean - Math.asin(Math.sin(lean * rad) / d) / rad, a = tilt * rad, up = Math.sin(a) / (d - Math.cos(a)) / .2867 / 2; /* lean: how far from straight above the columns are seen */ const go = [e.lon + x, clamp(y - tilt, -75, 80), d, sx, sy + up + (high < 420 ? .19 : .08) * high / H];
    if (ms) earth.fly(...go, ms); else earth.cut(...go);
  }
  function clear() { now = null; earth.columns(null); for (const q of tips) q.e.remove(); tips = []; }
  async function open(e, box) {
    clear(); const me = now = { e, box, M: null, k: null }; aim(1700); if (e.gd) return; box.append(el('p', 'told', 'Reading the gauges')); let J; try { J = await load(); } catch { } if (now !== me) return;
    const M = J?.A[e.id], L = M ? pickOut(e, M) : []; box.replaceChildren(); if (!L.length) { box.append(el('p', 'told', J ? 'No gauge readings came in from here at the last check.' : 'The gauge readings are not answering right now.')); return; }
    me.M = Object.fromEntries(L.map(k => [k, M[k]])); me.icy = M.fresh || M.deep || M.cold?.L[0][0] < 37; const g = el('div', 'tiles');
    for (const k of L) {
      const m = M[k], K = KIND[k], v = m.L[0][0], b = el('button', 'dial'), full = k === 'river' ? v / 4 : clamp((v - (K.low || 0)) / (K.top - (K.low || 0)), 0, 1); b.type = 'button'; b.dataset.k = k; b.style.setProperty('--c', k === 'river' ? WATER[v] : K.c); b.style.setProperty('--h', `${Math.round(4 + full * 96)}%`);
      const s = el('span', 'tube'); s.append(el('u')); const w = el('span', 'read'), n = m.s?.slice(1).reduce((a, q) => a + q, 0); w.append(el('small', '', K.t)); const big = el('strong', '', k === 'river' ? n : K.f(v)); big.append(el('em', '', k === 'river' ? n === 1 ? ' gauge' : ' gauges' : ` ${K.u}`)); w.append(big, el('small', 'at', k === 'river' ? m.L[0][1].split(',')[0] : k === 'rain' && !v ? 'dry' : m.L[0][1])); b.append(s, w); b.addEventListener('click', () => { raise(k); }); g.append(b);
    }
    box.append(g); raise(L[0]); aim(1100); requestAnimationFrame(() => g.classList.add('up'));
  }
  /* called for every picture: the labels sit on top of their columns, the highest reading first */
  function place(used, hits, solid) { for (const q of tips) { const s = earth.project(q.lon, q.lat, q.h), R = [s.x - q.w, s.y - q.t, s.x + q.w, s.y], on = s.seen && R[0] > 2 && R[2] < innerWidth - 2 && !hits(R, used) && !hits(R, solid); q.e.classList.toggle('on', on); if (!on) continue; q.e.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,calc(-100% - 5px))`; used.push(R); } }
  return { load, open, clear, place, aim, get on() { return !!now; } };
}
