/* The Storm Train: the newest big weather events as a train that rolls by, one car for each event, with the event itself turning above it.
   The home page and the globe both use this file, so both say the same thing. Every number comes from clips/storms.json and clips/ocean.json,
   which storms/watch.py makes from NOAA, National Weather Service and GDACS data. The little pictures are cut from the same data by storms/little.py. */
window.TRAIN = (() => {
  const DAY = 86400, F = c => Math.round(c * 1.8 + 32), dF = c => (c * 1.8).toFixed(1).replace(/\.0$/, ""), mph = kt => Math.round(kt * 1.15078 / 5) * 5, cat = kt => kt >= 137 ? 5 : kt >= 113 ? 4 : kt >= 96 ? 3 : kt >= 83 ? 2 : kt >= 64 ? 1 : 0;
  const md = t => new Date(t * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }), day = t => new Date(t * 1000).getUTCDate(), month = t => new Date(t * 1000).getUTCMonth();
  const dates = e => { const a = e.kind === "TO" ? e.a - 43200 : e.a, b = e.kind === "TO" ? a : e.b; return md(a) === md(b) ? md(a) : `${md(a)} to ${month(a) === month(b) ? day(b) : md(b)}`; };
  const COLOR = { LOW: "#cfe6ff", TC: "#ff8f6b", HW: "#ffa04f", TO: "#ee8fe4", FL: "#6fd0e6", EN: "#ff7a45" };
  /* where an event was at its strongest, and the last place it was seen */
  const spot = e => { if (e.kind === "EN") return { lon: -145, lat: 0 }; const T = e.track; if (!T?.length) return { lon: e.lon, lat: e.lat }; const t = e.live ? T.at(-1)[0] : e.at || T.at(-1)[0]; let i = 0; while (i < T.length - 2 && T[i + 1][0] <= t) i++; const a = T[i], b = T[i + 1] || a, f = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0] || 1))), d = ((b[2] - a[2]) % 360 + 540) % 360 - 180; return { lat: a[1] + (b[1] - a[1]) * f, lon: ((a[2] + d * f) % 360 + 540) % 360 - 180 }; };
  const name = e => { if (e.title) return e.title; if (e.kind === "EN") return "El Niño"; if (e.kind === "HW") return `Heat wave, ${e.name}`; if (e.kind === "TO") return `${e.n} tornadoes`; if (e.kind === "FL") return `Floods in ${e.land?.[0] || e.name}`; if (e.kind === "LOW") return e.name; const p = spot({ ...e, live: 0 }), big = (e.kt || 0) >= 64; return `${!big ? "Tropical storm" : p.lat > 0 && p.lon > 100 ? "Typhoon" : p.lat > 0 && p.lon < 0 ? "Hurricane" : "Cyclone"} ${e.name}`; };
  /* the few words on a car */
  const line = e => e.kind === "EN" ? `Pacific ${dF(e.now)} °F above normal` : e.kind === "HW" ? `Up to ${F(e.hi)} °F` : e.kind === "TO" ? `Strongest EF${e.ef}` : e.kind === "FL" ? "Red alert from GDACS" : [e.kt && `${mph(e.kt)} mph`, e.mb && `${Math.round(e.mb)} mb`].filter(Boolean).join(", ");
  /* one or two sentences, and who says so */
  const say = e => {
    if (e.kind === "EN") return `The central Pacific was ${dF(e.now)} °F warmer than normal in the week of ${md(e.idx.at(-1)[0])}.${e.say?.status ? ` NOAA has an ${e.say.status} out.` : ""} It can tilt the odds for months, but no single storm is put down to it.`;
    if (e.kind === "HW") return `The hottest spot on NOAA's daily maps reached about ${F(e.hi)} °F. In places it was ${Math.round(e.up * 1.8)} °F above normal for the date.`;
    if (e.kind === "TO") return `${e.n} tornadoes in ${e.land.slice(0, 3).join(", ")}${e.land.length > 3 ? ` and ${e.land.length - 3} more states` : ""}. The strongest was rated EF${e.ef}.${e.dead ? ` ${e.dead} ${e.dead === 1 ? "person" : "people"} died.` : ""} Surveys can still change the count.`;
    if (e.kind === "FL") return `GDACS, the disaster alert system of the United Nations and the European Commission, gave these floods its highest alert${e.land?.length > 1 ? `, in ${e.land.slice(0, 4).join(", ")}` : ""}.`;
    if (e.kind === "LOW") return `Its pressure dropped to about ${Math.round(e.mb)} millibars, with winds near ${mph(e.kt)} mph, going by NOAA's weather model.`;
    const c = cat(e.kt || 0); return `Winds reached about ${mph(e.kt)} mph${c ? `, category ${c} strength` : ", below hurricane strength"}.${e.land?.length ? ` On its path: ${e.land.slice(0, 4).join(", ")}${e.land.length > 4 ? ` and ${e.land.length - 4} more` : ""}.` : ""}`;
  };
  const from = e => ({ EN: ["NOAA Climate Prediction Center", "https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso_advisory/ensodisc.shtml"], HW: ["NOAA Climate Prediction Center", "https://www.cpc.ncep.noaa.gov/products/JAWF_Monitoring/"], TO: ["National Weather Service surveys", "https://apps.dat.noaa.gov/stormdamage/damageviewer/"], FL: ["GDACS", "https://www.gdacs.org/"], LOW: ["NOAA GFS model", "https://www.nco.ncep.noaa.gov/pmb/products/gfs/"], TC: e.sid ? ["IBTrACS, NOAA", "https://www.ncei.noaa.gov/products/international-best-track-archive"] : ["GDACS", "https://www.gdacs.org/"] })[e.kind];
  /* new: it started in the last day and a half. The list is remade every six hours */
  const state = (e, now) => e.kind === "EN" ? "Ongoing" : e.live ? e.a > now - 1.5 * DAY ? "New" : "Going on now" : dates(e);
  const real = L => L.filter(e => !e.past && !e.year && COLOR[e.kind]);
  /* what rides today: everything still going on, then what ended in the last days. A quiet spell goes back further, and says so */
  function today(J, sea, now = Date.now() / 1000) {
    const L = real(J.storms), on = L.filter(e => e.live).sort((a, b) => b.a - a.a), off = L.filter(e => !e.live && e.b <= now + DAY).sort((a, b) => b.b - a.b), near = d => off.filter(e => e.b > now - d * DAY); let M = [...on, ...near(3)]; if (M.length < 4) M = [...on, ...near(7)].slice(0, 4); const quiet = !M.length; if (M.length < 2) M = [...on, ...off].slice(0, 3);
    M = M.slice(0, 7); if (sea) M.push(sea); return { L: M, quiet, fresh: now - Date.parse(J.made) / 1000 < 1.5 * DAY, made: J.made };
  }
  /* weeks run from Sunday to Saturday, in universal time like the rest of the list */
  const WEEK = 7 * DAY, sunday = t => Math.floor((t + 4 * DAY) / WEEK) * WEEK - 4 * DAY, within = (J, w) => real(J.storms).filter(e => e.a < w + WEEK && e.b >= w).sort((a, b) => (b.at || b.b) - (a.at || a.b));
  async function load(at = "/storm-train/clips/") { const get = async f => { const r = await fetch(at + f, { cache: "no-cache" }); if (!r.ok) throw Error(f + " " + r.status); return r.json(); }; const [J, O] = await Promise.all([get("storms.json"), get("ocean.json").catch(() => null)]); return { J, sea: O && O.idx?.length ? ocean(O, J.sea) : null }; }
  const ocean = (O, t) => ({ kind: "EN", id: "ocean", a: O.idx[0][0], b: O.idx.at(-1)[0], idx: O.idx, now: O.now, say: O.say, t });

  const STOP = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M7 5h3.500v14H7zM13.500 5H17v14h-3.500z" fill="currentColor"/></svg>', GO = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg>', esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

  /* ---------- the train ---------- */
  function build(host, { L, head, sub, href, calm = false, saver = false, at = "/storm-train/clips/", pick, arrive, now = Date.now() / 1000, speed = 26 }) {
    host.classList.add("train"); host.classList.toggle("still", calm); host.replaceChildren(); const N = 20, W = 176, H = 114;
    const one = copy => `<ol${copy ? ' aria-hidden="true"' : ""}><li><a class="eng" href="${href}"${copy ? ' tabindex="-1"' : ""} draggable="false"><span><b>${esc(head)}</b><small>${esc(sub)}</small></span></a></li>${L.map((e, i) => `<li><button type="button" class="car" data-i="${i}"${copy ? ' tabindex="-1"' : ""} style="--c:${COLOR[e.kind]}"><canvas width="${W}" height="${H}"></canvas><span class="box"><b>${esc(name(e))}</b><small><em>${esc(state(e, now))}</em> ${esc(line(e))}</small></span></button></li>`).join("")}</ol>`;
    host.insertAdjacentHTML("beforeend", `<div class="line"><div class="set">${one(0)}</div></div><div class="rail"></div><button type="button" class="stay" aria-label="Stop the train">${STOP}</button>`);
    const line_ = host.querySelector(".line"), set = host.querySelector(".set"), first = set.firstElementChild, stay = host.querySelector(".stay"); let span = 1, x = 0, v = 0, off = false, over = false, held = null, gone = false, cars = [], turn = [], here = null, last = 0, slow = 0, hush = 0, was = null;
    const film = L.map(e => { if (saver || !e.t) return null; const i = new Image(); i.decoding = "async"; i.fetchPriority = "high"; i.src = `${at}${e.t[0]}-t.webp?${encodeURIComponent(e.t[1])}`; return i; }); film.forEach((i, n) => { if (i) i.onload = () => { i.ok = true; if (calm) paint(1); }; });
    function lay() { if (gone) return; span = first.offsetWidth; const need = calm ? 1 : Math.ceil(line_.clientWidth / Math.max(1, span)) + 1; while (set.children.length > need) set.lastElementChild.remove(); while (set.children.length < need) set.insertAdjacentHTML("beforeend", one(set.children.length));
      cars = [...set.querySelectorAll(".eng,.car")].map(b => ({ b, i: b.dataset.i == null ? -1 : +b.dataset.i, l: b.offsetLeft + b.closest("ol").offsetLeft, w: b.offsetWidth, g: b.querySelector("canvas")?.getContext("2d") })); turn = turn.length ? turn : L.map(() => 0); mark(here); }
    /* the real pictures, one melting into the next. After the last one it fades out and starts over, so a storm never turns backward */
    function paint(t) { const S = 5.6; for (const c of cars) { if (!c.g || !film[c.i]?.ok || !calm && (c.l + x > line_.clientWidth || c.l + c.w + x < 0)) continue; const q = calm ? .999 : ((t + c.i * 1.7) % S) / S, f = Math.min(N - 1.001, q * N * 1.02), n = f | 0, m = f - n, a = calm ? 1 : Math.min(1, q / .06, (1 - q) / .07), g = c.g; g.clearRect(0, 0, W, H); g.globalCompositeOperation = "lighter"; g.globalAlpha = a * (1 - m); g.drawImage(film[c.i], n * W, 0, W, H, 0, 0, W, H); g.globalAlpha = a * m; g.drawImage(film[c.i], (n + 1) * W, 0, W, H, 0, 0, W, H); if (!c.lit) { c.lit = true; c.b.classList.add("lit"); } } }
    function frame(ms) {
      if (gone) return; requestAnimationFrame(frame); const dt = Math.min(.05, (ms - last) / 1000 || 0); last = ms; if (document.hidden || !line_.clientWidth) return; const want = off || over || held || ms < hush ? 0 : speed; v += (want - v) * (1 - Math.exp(-dt * 2.2)); if (!held) x -= v * dt; x = ((x % span) - span) % span; set.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
      if ((slow += dt) > .045) { slow = 0; paint(ms / 1000); station(); }
    }
    /* the car in front of the station, a third of the way in, is the one the globe looks at */
    function station() { if (!arrive || held) return; const s = line_.clientWidth * .36, c = cars.find(c => c.l + x <= s && c.l + c.w + 12 + x > s); if (c && c.b !== was && arrive(c.i < 0 ? null : L[c.i]) !== false) was = c.b; }
    const mark = e => { here = e; const i = e ? L.indexOf(e) : -9; for (const c of cars) c.b.classList.toggle("sel", c.i === i); };
    const show = e => { const i = L.indexOf(e), w = line_.clientWidth, c = cars.filter(c => c.i === i).sort((a, b) => Math.abs(a.l + x + a.w / 2 - w / 2) - Math.abs(b.l + x + b.w / 2 - w / 2))[0]; if (!c || c.l + x > 10 && c.l + x + c.w < w - 10) return; if (calm) line_.scrollLeft = c.l - 40; else x = (w - c.w) / 2 - c.l; };
    if (!calm) {
      line_.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") over = true; }); line_.addEventListener("pointerleave", () => { over = false; });
      line_.addEventListener("pointerdown", e => { if (e.button) return; held = { id: e.pointerId, x: e.clientX, x0: x, far: 0 }; }); addEventListener("pointermove", e => { if (!held || e.pointerId !== held.id || gone) return; const d = e.clientX - held.x; held.far = Math.max(held.far, Math.abs(d)); if (held.far > 5) { line_.classList.add("drag"); x = held.x0 + d; hush = performance.now() + 2500; } });
      const up = e => { if (!held || e.pointerId !== held.id) return; setTimeout(() => { held = null; }); line_.classList.remove("drag"); }; addEventListener("pointerup", up); addEventListener("pointercancel", up); line_.addEventListener("dragstart", e => e.preventDefault());
      line_.addEventListener("wheel", e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); x -= e.deltaX; hush = performance.now() + 1500; } }, { passive: false });
    }
    line_.addEventListener("click", e => { if (held?.far > 5) { e.preventDefault(); return; } const b = e.target.closest(".car"); if (b) pick?.(L[+b.dataset.i]); }); line_.addEventListener("scroll", () => { if (!calm) line_.scrollLeft = 0; });
    line_.addEventListener("focusin", e => { const c = cars.find(c => c.b === e.target); if (!c || !e.target.matches(":focus-visible")) return; hush = performance.now() + 6e4; const w = line_.clientWidth; if (!calm && (c.l + x < 10 || c.l + x + c.w > w - 10)) x = Math.min(40, (w - c.w) / 2) - c.l; }); line_.addEventListener("focusout", () => { hush = 0; });
    const hold = on => { off = on; stay.innerHTML = on ? GO : STOP; stay.setAttribute("aria-label", on ? "Start the train" : "Stop the train"); }; stay.addEventListener("click", () => hold(!off));
    lay(); document.fonts?.ready.then(lay); const ro = new ResizeObserver(lay); ro.observe(line_); if (!calm) { x = -span + (line_.clientWidth > 760 ? 130 : 56); hush = performance.now() + 2600; requestAnimationFrame(frame); }
    return { mark, show, hold, film, L, stop() { gone = true; ro.disconnect(); } };
  }
  /* the same moving picture, larger, for a card */
  function reel(canvas, img, calm) { canvas.width = 176; canvas.height = 114; const g = canvas.getContext("2d"); let seen = false; const go = ms => { if (seen && !canvas.isConnected) return; seen = canvas.isConnected; if (!calm) requestAnimationFrame(go); if (!img?.ok) return; const q = calm ? .999 : (ms / 5600) % 1, f = Math.min(18.999, q * 20.4), n = f | 0, m = f - n, a = calm ? 1 : Math.min(1, q / .06, (1 - q) / .07); g.clearRect(0, 0, 176, 114); g.globalCompositeOperation = "lighter"; g.globalAlpha = a * (1 - m); g.drawImage(img, n * 176, 0, 176, 114, 0, 0, 176, 114); g.globalAlpha = a * m; g.drawImage(img, (n + 1) * 176, 0, 176, 114, 0, 0, 176, 114); }; requestAnimationFrame(go); }
  return { load, today, within, sunday, WEEK, build, reel, name, line, say, from, state, dates, spot, color: e => COLOR[e.kind], ocean, md };
})();
