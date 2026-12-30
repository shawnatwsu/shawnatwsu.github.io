/* Finds the deep storms outside the tropics on NOAA's six-hourly GFS analysis maps and follows each one from map to map.
   No agency keeps an official track for them, so path, pressure and wind are read from the maps themselves.
   Run: node lows.mjs <from, unix seconds> <to, unix seconds>. Prints JSON. Nothing is saved. */
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const here = path.dirname(fileURLToPath(import.meta.url)), GFS = new Function(fs.readFileSync(path.join(here, "../public/storm-train/gfs.js"), "utf8") + ";return GFS")();
const rad = Math.PI / 180, H6 = 216e5, miles = (la, lo, lb, lp) => Math.acos(Math.min(1, Math.sin(la * rad) * Math.sin(lb * rad) + Math.cos(la * rad) * Math.cos(lb * rad) * Math.cos((lo - lp) * rad))) * 3959;
/* deep enough to keep: 960 mb or lower on the West Coast's side of the Pacific, 945 mb or lower elsewhere north of the tropics */
const near = q => q.lo >= 175 && q.lo <= 240 && q.la <= 63, deep = q => q.v <= (near(q) ? 960 : 945), ice = (la, lo) => la > 59 && lo > 290 && lo < 340 && la > 59 + Math.abs(lo - 316) * .12 || la < 46 && lo > 65 && lo < 106;
const T = []; for (let t = Math.ceil(+process.argv[2] * 1000 / H6) * H6; t <= +process.argv[3] * 1000; t += H6) T.push(t);
const each = async (L, n, f) => { const Q = L.map((x, i) => [x, i]), o = []; await Promise.all([...Array(n)].map(async () => { while (Q.length) { const [x, i] = Q.shift(); for (let k = 0; ; k++) try { o[i] = await f(x); break; } catch (e) { if (k > 1) { o[i] = null; break; } } } })); return o; };
const P = await each(T, 8, t => GFS.field(t, 0, "PRMSL")), found = P.map(g => { const o = []; if (g) for (let la = 25; la <= 72; la++) for (let lo = 0; lo < 360; lo++) { const v = GFS.at(g, la, lo) / 100; if (v > 996 || ice(la, lo)) continue; let ok = true; for (let y = -4; ok && y <= 4; y++) for (let x = -6; x <= 6; x++) { const z = GFS.at(g, la + y, (lo + x + 360) % 360) / 100; if (z < v || z === v && (y < 0 || !y && x < 0)) { ok = false; break; } } if (ok) o.push({ la, lo, v }); } return o; });
const used = new Set(), S = [];
for (const [i, q] of found.flatMap((l, i) => l.map(q => [i, q])).filter(z => deep(z[1])).sort((a, b) => a[1].v - b[1].v)) {
  if (used.has(q)) continue; const got = { [i]: q }; used.add(q);
  for (const d of [-1, 1]) { let p = q, w = null; for (let k = i + d; k >= 0 && k < T.length; k += d) { const c = found[k].filter(z => !used.has(z) && miles(z.la, z.lo, p.la, p.lo) < 560 && Math.abs(z.v - p.v) < 26).map(z => { const gx = w ? p.la + w[0] : p.la, gy = w ? p.lo + w[1] : p.lo; return [miles(z.la, z.lo, gx, gy) + 9 * Math.abs(z.v - p.v), z]; }).sort((a, b) => a[0] - b[0])[0]; if (!c) break; const z = c[1]; w = [(z.la - p.la) * .6, (((z.lo - p.lo) % 360 + 540) % 360 - 180) * .6]; used.add(z); got[k] = p = z; } }
  const K = Object.keys(got).map(Number).sort((a, b) => a - b); if (K.length >= (K.at(-1) >= T.length - 2 ? 3 : 5)) S.push({ K, got });
}
const want = [...new Set(S.flatMap(s => s.K))], W = {}; (await each(want, 6, k => Promise.all([GFS.field(T[k], 0, "UGRD:10 m above ground"), GFS.field(T[k], 0, "VGRD:10 m above ground")]))).forEach((g, i) => { W[want[i]] = g; });
const wind = (k, q) => { if (!W[k]) return null; let m = 0; for (let y = -9; y <= 9; y++) for (let x = -20; x <= 20; x++) if (miles(q.la, q.lo, q.la + y, q.lo + x) < 600) m = Math.max(m, Math.hypot(GFS.at(W[k][0], q.la + y, (q.lo + x + 360) % 360), GFS.at(W[k][1], q.la + y, (q.lo + x + 360) % 360))); return Math.round(m * 1.943844); };
console.log(JSON.stringify({ last: T.findLast((t, i) => P[i]) / 1000, storms: S.map(({ K, got }) => K.map(k => { const q = got[k]; return [T[k] / 1000, q.la, q.lo > 180 ? q.lo - 360 : q.lo, wind(k, q), Math.round(q.v)]; })) }));
