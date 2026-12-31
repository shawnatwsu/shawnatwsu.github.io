/* The whole world: NOAA's hourly picture of all the planet's clouds, turned into heights; weather disasters from GDACS; and the storm diary.
   Everything here is read by the visitor's own browser. The globe itself is drawn in storm.js. */
const EARTH = (() => {
  const SAT = "https://nowcoast.noaa.gov/geoserver/satellite/wms?service=WMS&version=1.3.0&request=GetMap&layers=global_longwave_imagery_mosaic&styles=&crs=EPSG:4326&bbox=-72,-180,72,180&format=image/png", LAT = 72, TOP = 18000, HOUR = 36e5, NX = 360, NY = 181;
  const pic = (t, w) => `${SAT}&width=${w}&height=${Math.round(w * .4)}&time=${new Date(t).toISOString()}`;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), step = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  /* the server answers with the nearest hour it has and doesn't say which, so small pictures of neighboring hours are compared */
  async function newest(now = Date.now()) {
    const h = Math.floor(now / HOUR) * HOUR, S = await Promise.all([0, 1, 2, 3, 4].map(async i => { const r = await fetch(pic(h - i * HOUR, 180)); if (!r.ok) throw Error("clouds " + r.status); const b = new Uint8Array(await r.arrayBuffer()); let s = 0; for (const x of b) s = s * 31 + x | 0; return { s, n: b.length }; }));
    for (let i = 0; i < 4; i++) if (S[i].n > 3000 && S[i].s !== S[i + 1].s) return h - i * HOUR; throw Error("no recent cloud picture");
  }
  async function counts(t, w) {
    const r = await fetch(pic(t, w)); if (!r.ok) throw Error("clouds " + r.status); const m = await createImageBitmap(await r.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" }), c = document.createElement("canvas"); c.width = m.width; c.height = m.height; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(m, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data, o = new Uint8Array(c.width * c.height); for (let i = 0; i < o.length; i++) o[i] = d[i * 4]; const C = { t, w: c.width, h: c.height, v: o }; return unstretch(C, await ask(C));
  }
  /* The map server stretches every picture between its own warmest and coldest point, by a different amount each time. Two things undo that exactly:
     NOAA's own value at a handful of points, asked from the same server, and the grays a stretched picture skips.
     What comes out is NOAA's own 0 to 255 scale; 255 is "no picture here". */
  function spots(C) {
    const { v, w, h } = C, H = new Uint32Array(256), n = v.length; for (const x of v) H[x]++; const at = p => { let s = 0, g = 0; while (g < 255 && (s += H[g]) < n * p) g++; return g; }, want = [.03, .15, .4, .65, .85, .95, .985].map(at), best = want.map(() => [1e9]);
    for (let j = 6; j < h - 6; j += 3) for (let i = 6; i < w - 6; i += 3) {
      const o = j * w + i, g = v[o]; if (g < 4 || g > 250) continue; let k = -1, d = 7; for (let q = 0; q < want.length; q++) if (Math.abs(want[q] - g) < d) d = Math.abs(want[k = q] - g); if (k < 0) continue;
      let r = 0; for (let y = -3; y <= 3 && r < best[k][0]; y++) for (let x = -3; x <= 3; x++) r = Math.max(r, Math.abs(v[o + y * w + x] - g)); if (r < best[k][0]) best[k] = [r, i, j, g];
    }
    return best.filter(b => b[0] < 7);
  }
  async function ask(C) {
    const L = await Promise.all(spots(C).map(async ([, i, j, g]) => { try { const r = await fetch(pic(C.t, C.w).replace("GetMap", "GetFeatureInfo") + `&query_layers=global_longwave_imagery_mosaic&info_format=application/json&i=${i}&j=${j}`), q = +(await r.json()).features[0].properties.Band1; return Number.isFinite(q) ? [q, g] : null; } catch { return null; } }));
    return L.filter(Boolean);
  }
  function unstretch(C, P) {
    const H = new Uint32Array(256), n = C.v.length; for (const x of C.v) H[x]++; if (P.length < 4) throw Error("cloud picture has no scale");
    let best = 1e9, m = 0, M = 255; for (let a = 0; a < 130; a++) for (let b = Math.max(a + 90, 190); b < 256; b++) {
      const E = P.map(([c, g]) => Math.abs(1 + (c - a) * 254 / (b - a) - g)).sort((x, y) => x - y); let s = 0; for (let i = 0; i < E.length - 1; i++) s += E[i]; if (s >= best) continue;
      const G = new Uint8Array(256); for (let c = a; c <= b; c++) { const x = 1 + (c - a) * 254 / (b - a); G[Math.round(x - 1e-6)] = G[Math.round(x + 1e-6)] = 1; } let bad = 0, gone = 0; for (let g = 8; g < 225; g++) if (!G[g]) bad += H[g]; else if (!H[g]) gone++; s += bad / n * 2e3 + gone; if (s < best) { best = s; m = a; M = b; }
    }
    if (best > 3 * P.length) throw Error("cloud picture has no clear scale"); C.m = m; C.M = M; C.fit = best;
    const back = new Uint8Array(256); for (let g = 0; g < 256; g++) { const c = Math.round(m + (g - 1) * (M - m) / 254); back[g] = c > 250 ? 255 : Math.max(c, m); }
    for (let i = 0; i < n; i++) C.v[i] = back[C.v[i]]; for (let j = 0; j < C.h; j++) { const o = j * C.w; if (C.v[o + C.w - 1] === 255) C.v[o + C.w - 1] = C.v[o + C.w - 2]; if (C.v[o] === 255) C.v[o] = C.v[o + 1]; } return C;
  }
  /* NOAA's scale for these pictures: 0 to 255, bright is cold */
  const kelvin = c => c === 255 ? null : c > 176 ? 418 - c : 330 - c / 2;
  /* how high the air is at each temperature, for every degree of the globe, from the weather model */
  const LEV = [1000, 925, 850, 700, 500, 400, 300, 250, 200, 150, 100], NT = 25, T0 = 178, DT = 5;
  const north = g => { const a = new Float32Array(NX * NY); for (let j = 0; j < NY; j++) a.set(g.values.subarray((g.dlat < 0 ? j : NY - 1 - j) * NX, (g.dlat < 0 ? j + 1 : NY - j) * NX), j * NX); return a; };
  async function air(t, base, pull) {
    const k = Math.floor((t - base) / 108e5) * 3, src = h => h >= 0 ? [base, h] : [base + Math.floor(h / 6) * 6 * HOUR, (h % 6 + 6) % 6], f = (t - base) / HOUR / 3 - k / 3, [a, b, p, ...T] = await Promise.all([pull(...src(k), "TMP:surface"), pull(...src(k + 3), "TMP:surface"), pull(...src(k), "PRMSL"), ...LEV.map(l => pull(...src(k), `TMP:${l} mb`))].map(q => q.then(north)));
    const skin = a.map((v, i) => v + (b[i] - v) * f), Z = new Float32Array(NX * NY * NT), z = new Float64Array(LEV.length), x = new Float64Array(LEV.length);
    for (let i = 0; i < NX * NY; i++) {
      for (let l = 0; l < LEV.length; l++) x[l] = T[l][i]; z[0] = 29.27 * x[0] * Math.log(p[i] / 1e5); for (let l = 1; l < LEV.length; l++) z[l] = z[l - 1] + 29.27 * (x[l] + x[l - 1]) / 2 * Math.log(LEV[l - 1] / LEV[l]);
      let c = 0; for (let l = 1; l < LEV.length; l++) if (x[l] < x[c]) c = l;
      /* from the coldest air down to the first height as warm as the cloud top */
      for (let n = 0; n < NT; n++) { const w = T0 + n * DT; let h = z[c]; if (w > x[c]) { let l = c; while (l > 0 && x[l - 1] < w) l--; h = l === 0 ? 0 : z[l] + (z[l - 1] - z[l]) * (w - x[l]) / (x[l - 1] - x[l]); } Z[i * NT + n] = Math.max(0, h); }
    }
    return { skin, Z };
  }
  const nap = () => new Promise(r => setTimeout(r));
  /* cloud-top height and amount for every point of the picture. A point counts as cloud when it is well below the ground's or the sea's temperature. */
  async function tops(C, A) {
    const { w: W, h: H, v } = C, z = new Float32Array(W * H), a = new Float32Array(W * H), out = new Uint8Array(W * H * 4);
    for (let j = 0; j < H; j++) {
      const lat = LAT - (j + .5) / H * 2 * LAT, y = 90 - lat, r = Math.min(NY - 2, y | 0), fy = y - r, edge = step(LAT, LAT - 3, Math.abs(lat));
      for (let i = 0; i < W; i++) {
        const x = ((i + .5) / W * 360 + 180) % 360, q = x | 0, fx = x - q, q1 = (q + 1) % NX, k = [r * NX + q, r * NX + q1, (r + 1) * NX + q, (r + 1) * NX + q1], o = j * W + i, K = v[o] === 255 ? 999 : kelvin(v[o]), g0 = (1 - fx) * (1 - fy), g1 = fx * (1 - fy), g2 = (1 - fx) * fy, g3 = fx * fy, ground = A.skin[k[0]] * g0 + A.skin[k[1]] * g1 + A.skin[k[2]] * g2 + A.skin[k[3]] * g3, cool = ground - K; if (cool < 5) continue;
        const u = clamp((K - T0) / DT, 0, NT - 1.001), n = u | 0, m = u - n, at = c => A.Z[c * NT + n] * (1 - m) + A.Z[c * NT + n + 1] * m, h = at(k[0]) * g0 + at(k[1]) * g1 + at(k[2]) * g2 + at(k[3]) * g3; z[o] = Math.min(1, h / TOP); a[o] = step(5, 19, cool) * step(200, 1100, h) * edge;
      }
      if (j % 96 === 95) await nap();
    }
    /* the slope of the cloud tops, so the sun can light them */
    for (let j = 0; j < H; j++) { const c = Math.max(.3, Math.cos((LAT - (j + .5) / H * 2 * LAT) * Math.PI / 180)), u = Math.max(0, j - 1) * W, d = Math.min(H - 1, j + 1) * W; for (let i = 0; i < W; i++) { const o = j * W + i, l = j * W + (i + W - 1) % W, r = j * W + (i + 1) % W, f = k => z[k] * a[k], e = (f(r) - f(l)) / c, n = f(u + i) - f(d + i); out[o * 4] = z[o] * 255; out[o * 4 + 1] = a[o] * 255; out[o * 4 + 2] = clamp(128 + e * 560, 0, 255); out[o * 4 + 3] = clamp(128 + n * 560, 0, 255); } if (j % 128 === 127) await nap(); }
    return { t: C.t, w: W, h: H, out, v };
  }
  /* where the sun is straight overhead (NOAA's solar formulas, good to a fraction of a degree) */
  function sun(t) { const r = Math.PI / 180, n = (t - Date.UTC(2000, 0, 1, 12)) / 864e5, L = (280.46 + .9856474 * n) % 360, g = (357.528 + .9856003 * n) * r, l = (L + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * r, e = 23.439 * r, ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / r, gm = 280.46061837 + 360.98564736629 * n; return { lat: Math.asin(Math.sin(e) * Math.sin(l)) / r, lon: ((ra - gm) % 360 + 540) % 360 - 180 }; }

  /* ---------- GDACS: the disaster alert system of the United Nations and the European Commission ---------- */
  const GD = "https://www.gdacs.org/gdacsapi/api/", utc = s => +new Date(s.length > 10 && !/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s + "Z" : s), day = t => new Date(t).toISOString().slice(0, 10);
  const search = async (kinds, from, to, levels) => { const r = await fetch(`${GD}events/geteventlist/SEARCH?eventlist=${kinds}&fromDate=${day(from)}&toDate=${day(to)}&alertlevel=${levels}`, { signal: AbortSignal.timeout(2e4) }); if (!r.ok) throw Error("GDACS " + r.status); const s = await r.text(); return s ? JSON.parse(s).features : []; };
  const cap = s => s.toLowerCase().replace(/(^|[\s-])[a-z]/g, m => m.toUpperCase()), tidy = f => { const p = f.properties, k = p.eventtype, land = (p.affectedcountries || []).map(c => c.countryname).filter(Boolean); return { id: p.eventid, ep: p.episodeid, kind: k, level: p.alertlevel, name: k === "TC" ? cap(p.eventname.replace(/-\d+$/, "")) : k === "DR" ? p.eventname.replace(/-\d+$/, "") : land[0] || p.country, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], a: utc(p.fromdate), b: utc(p.todate), kt: k === "TC" && p.severitydata?.severity ? p.severitydata.severity / 1.852 : null, km2: k === "DR" || k === "WF" ? p.severitydata?.severity : null, unit: p.severitydata?.severityunit, land, url: p.url?.report }; };
  const FRESH = { TC: 30, FL: 72, WF: 96, DR: 288 };
  async function events(now = Date.now()) { const L = (await Promise.all([search("TC", now - 5 * 864e5, now + 864e5, "Green;Orange;Red"), search("FL;DR;WF", now - 5 * 864e5, now + 864e5, "Orange;Red")])).flat().map(tidy), order = { Red: 0, Orange: 1, Green: 2 }, kind = { TC: 0, FL: 1, WF: 2, DR: 3 }; return L.filter(e => now - e.b < FRESH[e.kind] * HOUR).sort((a, b) => kind[a.kind] - kind[b.kind] || order[a.level] - order[b.level] || b.b - a.b); }
  /* the area an event covers, and a cyclone's path with its times */
  const shapes = {}; const shape = e => shapes[e.kind + e.id] ||= (async () => {
    const r = await fetch(`${GD}polygons/getgeometry?eventtype=${e.kind}&eventid=${e.id}&episodeid=${e.ep}`); if (!r.ok) throw Error("GDACS " + r.status); const F = (await r.json()).features, poly = [], path = [];
    for (const f of F) { const p = f.properties, c = p.Class || "", G = f.geometry; if (/^Point_Polygon_Point_/.test(c)) { const [x0, y0, x1, y1] = f.bbox, q = /(\d+)\/(\d+) (\d+):(\d+)/.exec(p.polygonlabel || ""); if (!q) continue; let y = new Date(e.a).getUTCFullYear(), t = Date.UTC(y, q[2] - 1, q[1], q[3], q[4]); if (t < e.a - 864e5 * 30) t = Date.UTC(y + 1, q[2] - 1, q[1], q[3], q[4]); path.push([t / 1000, (y0 + y1) / 2, (x0 + x1) / 2, null, null]); } else if (/Polygon/.test(G.type) && (c === "Poly_area" || /^Poly_(Green|Orange|Red)$/.test(c) && /km\/h/.test(p.polygonlabel || "") || c === "Poly_Cones")) poly.push({ c, R: G.type === "Polygon" ? [G.coordinates] : G.coordinates }); }
    path.sort((a, b) => a[0] - b[0]); return { poly, path };
  })().catch(x => { delete shapes[e.kind + e.id]; throw x; });
  /* the diary: tracks saved with the page, shown at once, plus any cyclone or flood GDACS has rated Red since then */
  async function diary(first, now = Date.now()) {
    const read = async f => { const r = await fetch(f, { cache: "no-cache" }); if (!r.ok) throw Error(f + " " + r.status); return r.json(); }, D = await read("clips/storms.json").catch(() => read("diary.json")), S = D.storms, have = new Set(S.map(s => s.id)); let fresh = true; S.sort((a, b) => b.a - a.a); first({ S: S.slice(), made: D.made, sea: D.sea });
    try { for (const f of await search("TC;FL", Date.parse(D.made) - 5 * 864e5, now + 864e5, "Red")) { const e = tidy(f); if (!have.has(e.id)) { have.add(e.id); S.push({ ...e, a: e.a / 1000, b: e.b / 1000, track: null }); } } } catch (x) { fresh = false; console.warn("diary", x.message); }
    return { S: S.sort((a, b) => b.a - a.a), made: D.made, fresh };
  }
  return { unstretch, ask, newest, counts, air, tops, sun, events, shape, diary, kelvin, pic, LAT, TOP };
})();
if (typeof module !== "undefined") module.exports = EARTH;
/* the same file works as the page's helper: it turns a cloud picture into heights off to the side */
if (typeof importScripts === "function") onmessage = async e => { const S = await EARTH.tops(e.data.C, e.data.A); postMessage({ id: e.data.id, S }, [S.out.buffer]); };
