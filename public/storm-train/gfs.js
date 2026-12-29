/* Reads NOAA's GFS weather model straight from its public archive, one field at a time (about 80 KB), in a browser or in Node.
   Handles the packing NOAA uses for these files: GRIB2 data templates 5.3 (complex packing with spatial differences) and 5.2/5.0. */
const GFS = (() => {
  const ROOT = "https://noaa-gfs-bdp-pds.s3.amazonaws.com", p2 = n => String(n).padStart(2, "0");
  const parts = (run, h) => { const d = new Date(run); return [`${d.getUTCFullYear()}${p2(d.getUTCMonth() + 1)}${p2(d.getUTCDate())}`, p2(d.getUTCHours()), String(h).padStart(3, "0")]; };
  const file = (run, h) => { const [day, z, f] = parts(run, h); return `${ROOT}/gfs.${day}/${z}/atmos/gfs.t${z}z.pgrb2.1p00.f${f}`; };
  /* GEFS, the same model run 31 times: how far the runs typically are from their average (points half a degree apart) */
  const spread = (run, h) => { const [day, z, f] = parts(run, h); return `https://noaa-gefs-pds.s3.amazonaws.com/gefs.${day}/${z}/atmos/pgrb2ap5/gespr.t${z}z.pgrb2a.0p50.f${f}`; };
  function decode(buf) {
    const b = new Uint8Array(buf), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    if (String.fromCharCode(...b.subarray(0, 4)) !== "GRIB" || b[7] !== 2) throw Error("not a GRIB2 message");
    const sgn = (o, n) => { let x = b[o] & 127; for (let i = 1; i < n; i++) x = x * 256 + b[o + i]; return b[o] & 128 ? -x : x; };
    let o = 16, nx, ny, la1, lo1, la2, S5, S7, bitmap = 255, dLen;
    while (o < b.length - 4) { const len = v.getUint32(o), s = b[o + 4]; if (s === 3) { nx = v.getUint32(o + 30); ny = v.getUint32(o + 34); la1 = sgn(o + 46, 4) / 1e6; lo1 = v.getUint32(o + 50) / 1e6; la2 = sgn(o + 55, 4) / 1e6; } if (s === 5) S5 = o; if (s === 6) bitmap = b[o + 5]; if (s === 7) { S7 = o + 5; dLen = len - 5; } o += len; }
    if (bitmap !== 255) throw Error("field with gaps is not supported");
    const n = v.getUint32(S5 + 5), T = v.getUint16(S5 + 9), R = v.getFloat32(S5 + 11), E = 2 ** sgn(S5 + 15, 2), D = 10 ** -sgn(S5 + 17, 2), bits = b[S5 + 19]; if (n !== nx * ny) throw Error("size mismatch");
    let pos = S7 * 8; const get = k => { let x = 0; while (k > 0) { const free = 8 - (pos & 7), t = Math.min(free, k); x = x * 2 ** t + (b[pos >> 3] >> free - t & (1 << t) - 1); pos += t; k -= t; } return x; }, align = () => pos = pos + 7 & ~7;
    const X = new Float64Array(n);
    if (T === 0) for (let i = 0; i < n; i++) X[i] = get(bits);
    else if (T === 2 || T === 3) {
      if (b[S5 + 22]) throw Error("missing-value packing is not supported");
      const NG = v.getUint32(S5 + 31), wRef = b[S5 + 35], wBits = b[S5 + 36], lRef = v.getUint32(S5 + 37), lInc = b[S5 + 41], lLast = v.getUint32(S5 + 42), lBits = b[S5 + 46], ord = T === 3 ? b[S5 + 47] : 0, eb = T === 3 ? b[S5 + 48] : 0, first = []; let min = 0;
      if (ord) { for (let i = 0; i < ord; i++) { first.push(sgn(pos >> 3, eb)); pos += eb * 8; } min = sgn(pos >> 3, eb); pos += eb * 8; }
      const ref = [], wid = [], len = []; for (let i = 0; i < NG; i++) ref.push(get(bits)); align(); for (let i = 0; i < NG; i++) wid.push(wRef + get(wBits)); align(); for (let i = 0; i < NG; i++) len.push(lRef + lInc * get(lBits)); align(); len[NG - 1] = lLast;
      let k = 0; for (let g = 0; g < NG; g++) for (let i = 0; i < len[g]; i++) X[k++] = ref[g] + (wid[g] ? get(wid[g]) : 0); if (k !== n) throw Error("group lengths do not add up");
      if (ord === 1) { X[0] = first[0]; for (let i = 1; i < n; i++) X[i] += min + X[i - 1]; } else if (ord === 2) { X[0] = first[0]; X[1] = first[1]; for (let i = 2; i < n; i++) X[i] += min + 2 * X[i - 1] - X[i - 2]; }
    } else throw Error("packing " + T + " is not supported");
    const out = new Float32Array(n); for (let i = 0; i < n; i++) out[i] = (R + X[i] * E) * D; return { nx, ny, lat0: la1, lon0: lo1, dlat: (la2 - la1) / (ny - 1), dlon: 360 / nx, values: out };
  }
  const index = {};
  async function field(run, h, name, src = file) {
    const f = src(run, h), I = await (index[f] ||= fetch(f + ".idx").then(r => r.ok ? r.text() : Promise.reject(Error("not out yet: " + f.slice(-30)))).then(t => t.trim().split("\n").map(l => l.split(":"))).catch(e => { delete index[f]; throw e; })), i = I.findIndex(q => name === q[3] + ":" + q[4] || name === q[3]);
    if (i < 0) throw Error(name + " is not in this file"); const r = await fetch(f, { cache: "no-store", headers: { Range: `bytes=${I[i][1]}-${I[i + 1] ? I[i + 1][1] - 1 : ""}` } }); if (r.status !== 206) throw Error("the archive did not send part of the file"); return decode(await r.arrayBuffer());
  }
  /* the newest run whose last wanted hour has been published */
  async function latest(lastHour = 120, now = Date.now(), src = file) { for (let t = Math.floor(now / 216e5) * 216e5, i = 0; i < 6; i++, t -= 216e5) { const r = await fetch(src(t, lastHour) + ".idx", { method: "GET" }).catch(() => null); if (r?.ok) return t; } throw Error("no recent model run"); }
  /* moisture flow (integrated water vapor transport), eastward and northward, in kilograms per meter per second:
     humidity times wind, added up from the ground (ps, in pascals) to the top level. L is in millibars, ground first; q, u and v hold one map per level. */
  function flow(ps, L, q, u, v) {
    const n = ps.length, E = new Float32Array(n), N = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const P = ps[i] / 100; let e = 0, m = 0, pe = 0, pm = 0, pl = 0;
      for (let k = 0; k < L.length; k++) {
        const l = L[k], ce = q[k][i] * u[k][i], cm = q[k][i] * v[k][i];
        if (l < P) {
          if (!pl) { e += (P - l) * ce; m += (P - l) * cm; }
          else if (pl > P) { const f = (pl - P) / (pl - l); e += (P - l) * (pe + (ce - pe) * f + ce) / 2; m += (P - l) * (pm + (cm - pm) * f + cm) / 2; }
          else { e += (pl - l) * (pe + ce) / 2; m += (pl - l) * (pm + cm) / 2; }
        }
        pe = ce; pm = cm; pl = l;
      }
      E[i] = e * 100 / 9.80665; N[i] = m * 100 / 9.80665;
    }
    return { E, N };
  }
  const at = (g, lat, lon) => { const y = (lat - g.lat0) / g.dlat, x = ((lon - g.lon0) % 360 + 360) % 360 / g.dlon, i = Math.min(g.ny - 2, Math.floor(y)), j = Math.floor(x), a = y - i, c = x - j, q = (r, s) => g.values[r * g.nx + s % g.nx]; return (1 - a) * ((1 - c) * q(i, j) + c * q(i, j + 1)) + a * ((1 - c) * q(i + 1, j) + c * q(i + 1, j + 1)); };
  return { file, spread, decode, field, latest, flow, at };
})();
if (typeof module !== "undefined") module.exports = GFS;
