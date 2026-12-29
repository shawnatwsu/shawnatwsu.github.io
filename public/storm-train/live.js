/* Storm Train, the live parts. Everything here is read by the visitor's own browser from public NOAA, National Weather Service and ACIS services.
   Each part stands alone: if one service is down, that part says so and the rest carries on. */
"use strict";
const $ = id => document.getElementById(id), TZ = "America/Los_Angeles";
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const when = (d, o = { weekday: "short", hour: "numeric", minute: "2-digit" }) => new Intl.DateTimeFormat("en-US", { timeZone: TZ, ...o }).format(d);
const get = async (u, kind = "json") => { const c = new AbortController(), t = setTimeout(() => c.abort(), 20000); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw Error(r.status); return await r[kind](); } finally { clearTimeout(t); } };
const ft = m => m * 3.28084, sign = (x, n = 1) => (x < 0 ? "−" : "+") + Math.abs(x).toFixed(n);
const part = (id, f) => f().catch(e => { console.warn(id, e.message); const s = $(id + "-when"); if (s) s.textContent = "This source isn't answering right now. Try again in a few minutes."; if (id === "map" && !map.frames) { $("map-time").textContent = "Thursday, Dec 24, 10 AM"; $("map-kind").textContent = "Still picture"; const i = el("img"); i.src = "map-still.jpg"; i.alt = "Storm map of the North Pacific on 24 December 2026, with a stream of moisture reaching Washington"; i.style.cssText = "display:block;width:100%;height:auto"; $("map").replaceWith(i); document.querySelector(".ctl").hidden = true; s.textContent = "The live storm map can't be reached from here. This is the storm of 24 December, from NOAA's GFS model."; } if (id === "warnings") $("warn-n").textContent = "not available"; });

/* waits until something is nearly on screen, so a quick visit doesn't download the whole forecast */
const near = e => new Promise(ok => { const o = new IntersectionObserver(q => { if (q.some(x => x.isIntersecting)) { o.disconnect(); ok(); } }, { rootMargin: "500px" }); o.observe(e); });

/* 1. The satellite picture behind the title: GOES-West, a new one about every ten minutes */
function satellite() {
  const u = "https://cdn.star.nesdis.noaa.gov/GOES18/ABI/SECTOR/np/GEOCOLOR/" + (innerWidth * (devicePixelRatio || 1) > 1900 ? "3600x2160" : "1800x1080") + ".jpg?t=" + Math.floor(Date.now() / 6e5), i = new Image();
  i.onload = () => { $("sat").src = u; fetch(u, { method: "HEAD" }).then(r => { const d = new Date(r.headers.get("last-modified")); if (+d) $("sat-when").textContent = `Live view from the GOES-West satellite, ${when(d, { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })} Pacific`; }).catch(() => { }); }; i.src = u;
}

/* 2. Water at the coast now */
const GAUGES = [["9442396", "La Push"], ["9440910", "Toke Point"], ["9447130", "Seattle"], ["9432780", "Charleston, Oregon"], ["9414290", "San Francisco"]];
async function water() {
  const B = "https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?units=metric&format=json&application=page&datum=MHHW&time_zone=gmt&station=", iso = s => new Date(s.replace(" ", "T") + "Z"), d8 = d => d.toISOString().slice(0, 10).replace(/-/g, "");
  const rows = await Promise.all(GAUGES.map(async ([id, name]) => { try {
    const a = d8(new Date(Date.now() - 864e5)), b = d8(new Date(Date.now() + 2 * 864e5)), [o, p, h] = await Promise.all([get(B + id + "&product=water_level&date=latest"), get(B + id + `&product=predictions&interval=6&begin_date=${a}&end_date=${b}`), get(B + id + `&product=predictions&interval=hilo&begin_date=${d8(new Date())}&end_date=${b}`)]);
    const t = iso(o.data[0].t), v = +o.data[0].v, q = +p.predictions.find(z => z.t === o.data[0].t).v, n = h.predictions.find(z => z.type[0] === "H" && iso(z.t) > Date.now() && +z.v > -.6); return { name, t, v, x: v - q, n: n && { t: iso(n.t), v: +n.v } };
  } catch { return null; } })), ok = rows.filter(Boolean); if (!ok.length) throw Error("no gauges");
  const box = $("water"); box.replaceChildren(...ok.map(r => { const li = el("li"), a = el("b", "", r.name), b = el("span", "big", sign(ft(r.x)) + " ft"), c = el("span", "cap", r.n ? `Next higher tide ${when(r.n.t)}` : ""); li.append(a, b, c); return li; }));
  $("water-when").textContent = `Water compared with the predicted tide, ${when(new Date(Math.max(...ok.map(r => +r.t))))} Pacific. NOAA tide gauges, preliminary.`;
}

/* 3. Warnings in force */
const COAST = /flood|storm|wind|gale|surf|tsunami|winter|blizzard|avalanche|hydrologic|marine/i;
async function warnings() {
  const d = await get("https://api.weather.gov/alerts/active?area=WA,OR,CA"), W = d.features.map(f => f.properties).filter(p => p.status === "Actual" && COAST.test(p.event)), by = {}; for (const p of W) (by[p.event] ||= []).push(p);
  const N = [["WA", "Washington"], ["OR", "Oregon"], ["CA", "California"]], where = k => { const c = new Set(by[k].flatMap(p => (p.geocode?.UGC || []).map(u => u.slice(0, 2)))); return N.filter(n => c.has(n[0])).map(n => n[1]); };
  const weight = e => (/warning/i.test(e) ? 0 : /watch/i.test(e) ? 1 : 2) + (where(e)[0] === "Washington" ? 0 : 3), K = Object.keys(by).sort((a, b) => weight(a) - weight(b) || by[b].length - by[a].length);
  $("warn-n").textContent = W.length; $("warnings").replaceChildren(...(K.length ? K.slice(0, 6).map(k => { const li = el("li"); li.append(el("b", "", k), el("span", "cap", where(k).join(", ") || "Offshore")); return li; }) : [el("li", "cap", "No storm, wind or flood alerts at the moment.")]));
  $("warnings-when").textContent = `${K.length > 6 ? `And ${K.length - 6} other kinds. ` : ""}Washington, Oregon and California. National Weather Service, ${when(new Date(d.updated || Date.now()))} Pacific`;
}

/* 4. Rain this month against normal */
const RAIN = [["BLI", "Bellingham"], ["HQM", "Hoquiam"], ["SEA", "Sea-Tac"], ["OLM", "Olympia"], ["PDX", "Portland"], ["EKA", "Eureka"], ["SFO", "San Francisco"], ["LAX", "Los Angeles"], ["SAN", "San Diego"]];
async function rain() {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(Date.now() - 864e5)).split("-"), name = when(new Date(Date.now() - 864e5), { month: "long" });
  const R = (await Promise.all(RAIN.map(async ([sid, n]) => { try { const q = await get("https://data.rcc-acis.org/StnData?params=" + encodeURIComponent(JSON.stringify({ sid, sdate: `${y}-${m}-01`, edate: `${y}-${m}-${d}`, elems: [{ name: "pcpn" }, { name: "pcpn", normal: "1" }] }))); let a = 0, b = 0, k = 0; for (const r of q.data) if (r[1] !== "M") { a += r[1] === "T" ? 0 : parseFloat(r[1]); b += +r[2]; k++; } return k > q.data.length * .8 && b > 0 ? { n, a, p: a / b } : null; } catch { return null; } }))).filter(Boolean); if (!R.length) throw Error("no stations");
  const top = Math.max(2, ...R.map(r => r.p)); $("rain").replaceChildren(...R.map(r => { const li = el("li"), t = el("div", "track"), f = el("i", r.p >= 1 ? "" : "less"), z = el("u"); f.style.width = r.p / top * 100 + "%"; z.style.left = 100 / top + "%"; t.append(f, z); li.append(el("b", "", r.n), t, el("span", "val", Math.round(r.p * 100) + "%"), el("span", "cap", r.a.toFixed(1) + " in")); return li; }));
  $("rain-when").textContent = `${name} 1 to ${+d}, percent of normal to date. The line marks normal. Airport records from ACIS, preliminary.`;
}

/* 5. The storm map: two days back, five days ahead, read field by field from NOAA's GFS model */
async function map() {
  const cv = $("map"), g = cv.getContext("2d"), cap = $("map-when"), bar = $("map-bar"), btn = $("map-play"), H6 = 216e5; let W, H, S, C, gw, gh, La, Lo, cur = 0, playing = false, base, frames = [];
  const D = Math.PI / 180, CELL = 4;
  const inv = (x, y) => { const r = Math.hypot(x, y); if (r > .999) return null; const c = Math.asin(r), s = Math.sin(c), k = Math.cos(c), a = C[0] * D; return r < 1e-9 ? [...C] : [Math.asin(k * Math.sin(a) + y * s * Math.cos(a) / r) / D, C[1] + Math.atan2(x * s, r * k * Math.cos(a) - y * s * Math.sin(a)) / D]; };
  const fwd = (lat, lon) => { const p = lat * D, l = (lon - C[1]) * D, a = C[0] * D, z = Math.sin(a) * Math.sin(p) + Math.cos(a) * Math.cos(p) * Math.cos(l); let x = Math.cos(p) * Math.sin(l), y = Math.cos(a) * Math.sin(p) - Math.sin(a) * Math.cos(p) * Math.cos(l); if (z < 0) { const r = Math.hypot(x, y) || 1; x /= r; y /= r; } return [W * .5 + x * S, H * .5 - y * S, z]; };
  function size() {
    const r = cv.getBoundingClientRect(), q = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; cv.width = W * q; cv.height = H * q; g.setTransform(q, 0, 0, q, 0, 0); const tall = W < 640; C = tall ? [45, -139] : [44, -152]; S = tall ? W * 1.15 : W * .82; gw = Math.ceil(W / CELL) + 1; gh = Math.ceil(H / CELL) + 1; La = new Float32Array(gw * gh); Lo = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const q = inv((i * CELL - W / 2) / S, (H / 2 - j * CELL) / S); La[j * gw + i] = q ? q[0] : NaN; Lo[j * gw + i] = q ? q[1] : 0; }
    for (const [src, k, key] of [[LAND.land, 10, "l"], [LAND.wa, 100, "w"]]) { const P = new Path2D(); for (const s of src) { let any = 0; const pts = []; for (let i = 0; i < s.length; i += 2) { const q = fwd(s[i + 1] / k, s[i] / k); any |= q[2] > 0; pts.push(q); } if (any) { pts.forEach((q, i) => i ? P.lineTo(q[0], q[1]) : P.moveTo(q[0], q[1])); P.closePath(); } } size[key] = P; } frames.forEach(f => f.p = null);
  }
  const soft = G => { const { nx, ny, values: v } = G, o = new Float32Array(v.length); for (let k = 0; k < 2; k++) { const a = k ? o.slice() : v; for (let i = 0; i < ny; i++) for (let j = 0; j < nx; j++) { let s = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) s += a[Math.min(ny - 1, Math.max(0, i + y)) * nx + (j + x + nx) % nx] * (2 - Math.abs(y)) * (2 - Math.abs(x)); o[i * nx + j] = s / 16; } } return { ...G, values: o }; };
  const sample = f => { if (f.p || !f.P) return; f.S ||= soft(f.P); f.p = new Float32Array(gw * gh); f.w = new Float32Array(gw * gh); for (let i = 0; i < gw * gh; i++) if (La[i] === La[i]) { f.p[i] = GFS.at(f.S, La[i], Lo[i]) / 100; f.w[i] = GFS.at(f.Q, La[i], Lo[i]); } else f.p[i] = f.w[i] = NaN; };
  const RAMP = [[10, 8, 20, 27, 0], [18, 16, 58, 74, .75], [27, 45, 128, 152, .9], [36, 146, 212, 228, .95], [46, 246, 253, 255, 1]], shade = v => { if (!(v > 10)) return [8, 20, 27, 0]; let i = 1; while (i < 4 && v > RAMP[i][0]) i++; const a = RAMP[i - 1], b = RAMP[i], t = Math.min(1, (v - a[0]) / (b[0] - a[0])); return [1, 2, 3, 4].map(k => a[k] + (b[k] - a[k]) * t); };
  const TAB = Array.from({ length: 501 }, (_, i) => shade(i / 10)), low = document.createElement("canvas"), lg = low.getContext("2d");
  function draw() {
    const a = frames[Math.floor(cur)], b = frames[Math.min(frames.length - 1, Math.ceil(cur))]; if (!a?.P || !b?.P) return; sample(a); sample(b); const t = cur % 1, n = gw * gh, p = new Float32Array(n), w = new Float32Array(n); for (let i = 0; i < n; i++) { p[i] = a.p[i] + (b.p[i] - a.p[i]) * t; w[i] = a.w[i] + (b.w[i] - a.w[i]) * t; }
    g.clearRect(0, 0, W, H); g.fillStyle = "#07151c"; g.beginPath(); g.arc(W / 2, H / 2, S, 0, 7); g.fill(); g.fillStyle = "#1d2527"; g.fill(size.l);
    if (low.width !== gw || low.height !== gh) { low.width = gw; low.height = gh; } const im = lg.createImageData(gw, gh); for (let i = 0; i < n; i++) if (w[i] === w[i]) { const c = TAB[Math.min(500, Math.max(0, Math.round(w[i] * 10)))]; im.data[i * 4] = c[0]; im.data[i * 4 + 1] = c[1]; im.data[i * 4 + 2] = c[2]; im.data[i * 4 + 3] = c[3] * 255; } lg.putImageData(im, 0, 0); g.imageSmoothingQuality = "high"; g.drawImage(low, -CELL / 2, -CELL / 2, gw * CELL, gh * CELL);
    g.strokeStyle = "#93a5a899"; g.lineWidth = .8; g.stroke(size.l); g.fillStyle = "#f4946b55"; g.fill(size.w); g.strokeStyle = "#f4946b"; g.lineWidth = 1.2; g.stroke(size.w);
    const iso = new Path2D(); for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) { const k = j * gw + i, A = p[k], B = p[k + 1], E = p[k + gw + 1], F = p[k + gw], lo = Math.min(A, B, E, F), hi = Math.max(A, B, E, F); if (!(hi > lo)) continue; for (let L = Math.ceil(lo / 4) * 4; L < hi; L += 4) { const q = []; if (A < L !== B < L) q.push([i + (L - A) / (B - A), j]); if (B < L !== E < L) q.push([i + 1, j + (L - B) / (E - B)]); if (F < L !== E < L) q.push([i + (L - F) / (E - F), j + 1]); if (A < L !== F < L) q.push([i, j + (L - A) / (F - A)]); for (let z = 0; z + 1 < q.length; z += 2) { iso.moveTo(q[z][0] * CELL, q[z][1] * CELL); iso.lineTo(q[z + 1][0] * CELL, q[z + 1][1] * CELL); } } } g.lineWidth = 1; g.strokeStyle = "#ffffff30"; g.stroke(iso); g.save(); const sea = new Path2D(); sea.rect(0, 0, W, H); sea.addPath(size.l); g.clip(sea, "evenodd"); g.strokeStyle = "#ffffff9c"; g.stroke(iso); g.restore();
    const seen = [], R = Math.round(W < 640 ? 9 : 14); g.textAlign = "center"; g.lineJoin = "round"; g.strokeStyle = "#030506"; g.lineWidth = 4; for (let j = R; j < gh - R; j += 1) for (let i = R; i < gw - R; i += 1) { const v = p[j * gw + i]; if (!(v < 1000)) continue; let ok = true; for (let y = -R; ok && y <= R; y += 2) for (let x = -R; x <= R; x += 2) if (p[(j + y) * gw + i + x] < v) { ok = false; break; } const X = i * CELL, Y = j * CELL, k = j * gw + i; if (!ok || seen.some(q => Math.hypot(q[0] - X, q[1] - Y) < R * CELL)) continue; seen.push([X, Y]); let m = 2e3; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const la = Math.round(La[k]) + y, lo = Math.round(Lo[k]) + x; m = Math.min(m, (GFS.at(a.P, la, lo) * (1 - t) + GFS.at(b.P, la, lo) * t) / 100); } g.font = "600 17px 'Hanken Grotesk','Segoe UI',sans-serif"; g.fillStyle = "#fff"; g.strokeText(Math.round(m), X, Y + 6); g.fillText(Math.round(m), X, Y + 6); }
    const s = fwd(47.4, -120.4); g.font = "500 14px 'Hanken Grotesk','Segoe UI',sans-serif"; g.textAlign = "left"; g.fillStyle = "#fff"; if (s[0] + 90 < W) { g.strokeText("Washington", s[0] + 16, s[1] + 4); g.fillText("Washington", s[0] + 16, s[1] + 4); }
    const T = base + (a.h + (b.h - a.h) * t) * 36e5, past = T <= Date.now(); $("map-kind").textContent = past ? "Past" : "Forecast"; $("map-kind").className = past ? "" : "f"; $("map-time").textContent = when(new Date(Math.round(T / 36e5) * 36e5), { weekday: "long", month: "short", day: "numeric", hour: "numeric" }); if (document.activeElement !== bar || playing) bar.value = cur;
  }
  size(); base = await GFS.latest(120); const hours = [], few = innerWidth < 760 || navigator.connection?.saveData; for (let h = few ? -24 : -48; h <= (few ? 72 : 120); h += 6) hours.push(h); frames = hours.map(h => ({ h })); const now = Math.min(hours.length - 1, Math.max(0, (Date.now() - base) / H6 - hours[0] / 6)); bar.max = frames.length - 1; bar.value = cur = Math.round(now); $("map-now").style.left = now / (frames.length - 1) * 100 + "%";
  const load = async f => { const run = f.h < 0 ? base + f.h * 36e5 : base, h = Math.max(0, f.h); [f.P, f.Q] = await Promise.all([GFS.field(run, h, "PRMSL"), GFS.field(run, h, "PWAT")]); }, order = frames.map((f, i) => i).sort((a, b) => Math.abs(a - now) - Math.abs(b - now)); await load(frames[order[0]]); cur = order[0]; draw();
  const f0 = frames[order[0]]; let m = [2e3]; for (let la = 36; la <= 62; la++) for (let lo = 175; lo <= 236; lo++) { const v = GFS.at(f0.P, la, lo) / 100; if (v < m[0]) m = [v, la, lo]; } const c = Math.acos(Math.sin(m[1] * D) * Math.sin(47.5 * D) + Math.cos(m[1] * D) * Math.cos(47.5 * D) * Math.cos((m[2] - 235.3) * D)) * 3959; $("low").textContent = `${Math.round(m[0])} millibars`; $("low-line").hidden = false; $("low-cap").textContent = `about ${(Math.round(c / 50) * 50).toLocaleString("en-US")} miles from the Washington coast`;
  cap.textContent = ""; await near(cv); let done = 1, bad = 0; const Q = order.slice(1); await Promise.all([0, 1, 2, 3].map(async () => { while (Q.length) { const i = Q.shift(); try { await load(frames[i]); } catch { bad++; } done++; cap.textContent = done < frames.length ? `Loading the forecast, ${Math.round(done / frames.length * 100)}%` : ""; } })); frames = frames.filter(f => f.P); bar.max = frames.length - 1; cur = Math.min(cur, frames.length - 1); draw();
  cap.textContent = `NOAA's GFS model, run of ${when(new Date(base), { weekday: "short", hour: "numeric" })} Pacific. Lines are air pressure, every 4 millibars. Numbers mark the centers of storms.`; btn.disabled = bar.disabled = false;
  const icon = () => { btn.textContent = playing ? "Pause" : "Play"; }; let last = 0; const tick = n => { if (!playing) return; const dt = Math.min(.1, (n - last) / 1000 || 0); last = n; cur += dt * 2.2; if (cur >= frames.length - 1) cur = 0; draw(); requestAnimationFrame(tick); }; btn.onclick = () => { playing = !playing; last = performance.now(); icon(); if (playing) requestAnimationFrame(tick); }; bar.oninput = () => { playing = false; icon(); cur = +bar.value; draw(); };
  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { size(); draw(); }, 150); }); map.draw = v => { cur = v; draw(); }; map.frames = frames;
}

satellite(); part("water", water); part("warnings", warnings); part("rain", rain);
part("map", map);
setInterval(() => { if (!document.hidden) { satellite(); part("water", water); part("warnings", warnings); } }, 6e5);
