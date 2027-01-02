/* The live alarm: dangerous storms in the United States at this moment, straight from the National Weather Service to the visitor's browser.
   It asks again every two minutes, so it doesn't wait for the six-hourly list. The home page and Storm Train both use this file.
   A state gets an alarm when the Weather Service itself says it is bad:
     an emergency        a tornado or flash flood warning marked "catastrophic", its highest level
     a tornado           one that was seen or is throwing debris, or a warning marked "considerable"; or four tornado warnings at once
     flash floods        three warnings marked "considerable"; or one of them together with a tornado warning; or any flash flood warning inside the area where
                         NOAA's Weather Prediction Center has the highest flood risk of the day, 4 out of 4
     the rest            any hurricane, extreme wind, storm surge or tsunami warning, or a thunderstorm warning marked "destructive"
   If the Weather Service doesn't answer, the last answer stays for ten minutes and then goes: an old alarm is worse than none. */
window.ALARM = (() => {
  const KIND = { "Tornado Warning": ["tornado", "#ff4d5e"], "Flash Flood Warning": ["flash flood", "#38e07b"], "Extreme Wind Warning": ["extreme wind", "#ff9d2e"], "Hurricane Warning": ["hurricane", "#ff5fb0"], "Storm Surge Warning": ["storm surge", "#c58bff"], "Tsunami Warning": ["tsunami", "#ff7a45"], "Severe Thunderstorm Warning": ["destructive thunderstorm", "#ffc93d"] };
  const DO = { tornado: ["Go to the lowest floor, in a room without windows.", "https://www.weather.gov/safety/tornado-during"], "flash flood": ["Get to higher ground. Never walk or drive through flood water.", "https://www.weather.gov/safety/flood-turn-around-dont-drown"], "extreme wind": ["Get inside, in a room without windows, now.", "https://www.weather.gov/safety/wind-during"], hurricane: ["Follow local evacuation orders.", "https://www.weather.gov/safety/hurricane"], "storm surge": ["Follow local evacuation orders.", "https://www.weather.gov/safety/hurricane"], tsunami: ["Leave the shore for high ground now.", "https://www.weather.gov/safety/tsunami-during"], "destructive thunderstorm": ["Get inside and stay away from windows.", "https://www.weather.gov/safety/thunderstorm-during"] };
  const NAME = { AL: ["Alabama", 32.8, -86.8], AK: ["Alaska", 61, -150], AZ: ["Arizona", 34.3, -111.7], AR: ["Arkansas", 34.8, -92.4], CA: ["California", 37.2, -119.6], CO: ["Colorado", 39, -105.5], CT: ["Connecticut", 41.6, -72.7], DE: ["Delaware", 39, -75.5], FL: ["Florida", 28.3, -82], GA: ["Georgia", 32.7, -83.4], HI: ["Hawaii", 20.8, -156.9], ID: ["Idaho", 44.3, -114.6], IL: ["Illinois", 40, -89.2], IN: ["Indiana", 39.9, -86.3], IA: ["Iowa", 42, -93.5], KS: ["Kansas", 38.5, -98.4], KY: ["Kentucky", 37.5, -85.3], LA: ["Louisiana", 30.9, -91.9], ME: ["Maine", 45.3, -69.2], MD: ["Maryland", 39, -76.8], MA: ["Massachusetts", 42.3, -71.8], MI: ["Michigan", 43.6, -84.6], MN: ["Minnesota", 46.3, -94.3], MS: ["Mississippi", 32.7, -89.7], MO: ["Missouri", 38.4, -92.5], MT: ["Montana", 47, -109.6], NE: ["Nebraska", 41.5, -99.8], NV: ["Nevada", 39.3, -116.6], NH: ["New Hampshire", 43.7, -71.6], NJ: ["New Jersey", 40.2, -74.7], NM: ["New Mexico", 34.4, -106.1], NY: ["New York", 42.9, -75.5], NC: ["North Carolina", 35.5, -79.4], ND: ["North Dakota", 47.4, -100.5], OH: ["Ohio", 40.3, -82.8], OK: ["Oklahoma", 35.6, -97.5], OR: ["Oregon", 43.9, -120.6], PA: ["Pennsylvania", 40.9, -77.8], RI: ["Rhode Island", 41.7, -71.6], SC: ["South Carolina", 33.9, -80.9], SD: ["South Dakota", 44.4, -100.2], TN: ["Tennessee", 35.8, -86.3], TX: ["Texas", 31.5, -99.3], UT: ["Utah", 39.3, -111.7], VT: ["Vermont", 44.1, -72.7], VA: ["Virginia", 37.5, -78.8], WA: ["Washington", 47.4, -120.4], WV: ["West Virginia", 38.6, -80.6], WI: ["Wisconsin", 44.6, -89.9], WY: ["Wyoming", 43, -107.6], DC: ["Washington, D.C.", 38.9, -77], PR: ["Puerto Rico", 18.2, -66.4], VI: ["US Virgin Islands", 18, -64.8], GU: ["Guam", 13.4, 144.8], AS: ["American Samoa", -14.3, -170.7], MP: ["Northern Mariana Islands", 15.2, 145.7] };
  const NWS = "https://api.weather.gov/alerts/active?status=actual&event=" + encodeURIComponent(Object.keys(KIND).join(","));
  const WPC = "https://mapservices.weather.noaa.gov/vector/rest/services/hazards/wpc_precip_hazards/MapServer/0/query?where=dn%3D4&outFields=dn,start_time,end_time&returnGeometry=true&outSR=4326&geometryPrecision=2&f=geojson";
  const list = L => L.length < 2 ? L[0] || "" : L.slice(0, -1).join(", ") + " and " + L.at(-1), up = s => s[0].toUpperCase() + s.slice(1), many = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const inside = (R, x, y) => { let c = false; for (const r of R) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  const get = async u => { const c = new AbortController(), t = setTimeout(() => c.abort(), 2e4); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw Error(r.status); return await r.json(); } finally { clearTimeout(t); } };

  /* one warning, as the page uses it. lv: 0 a warning, 1 "considerable", 2 "catastrophic" */
  function read(f, now) {
    const p = f.properties, K = KIND[p.event], q = k => p.parameters?.[k]?.[0] || "", end = Date.parse(p.ends || p.expires); if (!K || p.messageType === "Cancel" || !(end > now)) return null;
    const threat = q("flashFloodDamageThreat") || q("tornadoDamageThreat") || q("thunderstormDamageThreat"), lv = threat === "CATASTROPHIC" ? 2 : /CONSIDERABLE|DESTRUCTIVE/.test(threat) ? 1 : 0; if (p.event === "Severe Thunderstorm Warning" && threat !== "DESTRUCTIVE") return null;
    const g = f.geometry, R = !g ? [] : g.type === "Polygon" ? [g.coordinates[0]] : g.type === "MultiPolygon" ? g.coordinates.map(c => c[0]) : [], P = R.flat();
    return { id: p.id, e: p.event, what: K[0], color: lv > 1 ? "#ff2f47" : K[1], lv, seen: /OBSERVED/.test(q("tornadoDetection")) || /OBSERVED/.test(q("flashFloodDetection")), Z: p.areaDesc.split(";").map(s => s.trim().match(/^(.*?)(?:, ([A-Z]{2}))?$/).slice(1)), county: !!p.geocode?.UGC?.length && p.geocode.UGC.every(u => u[2] === "C"), near: nearby(q("NWSheadline")), from: Date.parse(p.onset || p.sent), till: end, by: p.senderName, office: (q("VTEC").split(".")[2] || "").slice(1).toLowerCase(), S: [...new Set((p.geocode?.UGC || []).map(u => u.slice(0, 2)))].filter(s => NAME[s]), R, at: P.length ? [P.reduce((a, c) => a + c[0], 0) / P.length, P.reduce((a, c) => a + c[1], 0) / P.length] : null };
  }
  /* where an emergency is, in the Weather Service's own headline: "FLASH FLOOD EMERGENCY FOR HESPERIA, VICTORVILLE, AND ..." */
  const nearby = h => { const m = /EMERGENCY FOR (?:THE )?(.+)/i.exec(h); return m ? m[1].toLowerCase().replace(/[.\s]+$/, "").replace(/[a-z']+/g, (w, i) => i && /^(and|along|near|the|of|in|for|to|from|areas?|portions?|parts?|surrounding|downstream|upstream|immediate|immediately|including|north|south|east|west|northern|southern|eastern|western|central|just|other)$/.test(w) ? w : up(w)) : ""; };
  function judge(W, H) {
    const by = {}; for (const w of W) { w.top = w.what === "flash flood" && !!w.at && H.some(R => inside(R, ...w.at)); for (const s of w.S) { const own = w.Z.filter(z => !z[1] || z[1] === s); (by[s] ||= []).push({ ...w, s, where: [...new Set((own.length ? own : w.Z).map(z => z[0]))] }); } } /* a warning can cross a state line: each state gets its own part of the names */ const out = [];
    for (const [s, L] of Object.entries(by)) {
      const of = k => L.filter(w => w.what === k), T = of("tornado"), F = of("flash flood"), big = F.filter(w => w.lv), em = L.filter(w => w.lv > 1), other = L.filter(w => w.what !== "tornado" && w.what !== "flash flood");
      if (!(em.length || T.some(w => w.seen || w.lv) || T.length > 3 || big.length > 2 || big.length && T.length || F.some(w => w.top) || other.length)) continue;
      const kinds = [...new Set(L.map(w => w.what))].sort((a, b) => of(b).length - of(a).length), P = L.filter(w => w.at), worst = [...L].sort((a, b) => b.lv - a.lv || (b.what === "tornado") - (a.what === "tornado") || b.seen - a.seen || b.till - a.till), n = NAME[s];
      out.push({ id: "NOW-" + s, kind: "NOW", s, place: n[0], lv: em.length ? 5 : 4, W: worst, kinds, T, F, big, em, top: F.some(w => w.top), lat: P.length ? P.reduce((a, w) => a + w.at[1], 0) / P.length : n[1], lon: P.length ? P.reduce((a, w) => a + w.at[0], 0) / P.length : n[2], color: em.length ? "#ff2f47" : worst[0].what === "tornado" ? KIND["Tornado Warning"][1] : "#ff5a3d",
        title: em.length ? `${up(em[0].what)} emergency` : up(list(kinds.slice(0, 3).map(k => k === "flash flood" ? "flash floods" : k === "tornado" ? T.some(w => w.seen) ? "a tornado" : "tornado warnings" : k))) });
    }
    return out.sort((a, b) => b.lv - a.lv || b.W.length - a.W.length);
  }
  /* what the card says, in the Weather Service's own terms */
  function say(a) {
    const c = a.kinds.map(k => many(a.W.filter(w => w.what === k).length, `${k} warning`)), S = [`The National Weather Service has ${list(c)} out here right now.`];
    if (a.em.length) S.push(`${a.em.length === 1 ? "One is an emergency" : `${up(String(a.em.length))} are emergencies`}, its highest level.`); else if (a.big.length) S.push(`${a.big.length === 1 ? "One flash flood warning is" : `${a.big.length} of ${a.kinds.length === 1 ? "them" : "the flash flood warnings"} are`} marked “considerable”, one step below an emergency.`);
    const t = a.T.filter(w => w.seen).length; if (t) S.push(t === 1 ? "One tornado has been confirmed." : `${t} tornadoes have been confirmed.`); else if (a.T.length) S.push(`${a.T.length === 1 ? "The tornado warning is" : "The tornado warnings are"} based on rotation seen on radar.`);
    if (a.top) S.push("NOAA has its highest flood risk of the day here, 4 out of 4."); return S.join(" ");
  }
  /* "San Bernardino County", not "San Bernardino", which is also a city */
  const PLAIN = ["AK", "VA", "DC", "PR", "VI", "GU", "AS", "MP"];
  function names(L, w, n = 3) { const k = !w.county || PLAIN.includes(w.s) || L.some(x => /\bCity$/.test(x)) ? null : w.s === "LA" ? ["Parish", "parishes"] : ["County", "counties"], m = L.length > n + 1 ? L.length - n : 0; return (m ? `${L.slice(0, n).join(", ")} and ${m} more` : list(L)) + (k ? " " + (L.length > 1 ? k[1] : k[0]) : m ? " areas" : ""); }
  const areas = a => { if (a.em.length && a.em[0].near) return a.em[0].near; const C = {}, Q = a.em.length ? a.em : a.W; for (const w of Q) for (const x of w.where) C[x] = (C[x] || 0) + 1; return names(Object.entries(C).sort((p, q) => q[1] - p[1]).map(p => p[0]), { ...Q[0], county: Q.every(w => w.county) }); };
  const safety = a => [...new Set(a.W.map(w => w.what))].sort((x, y) => (y === "tornado") - (x === "tornado")).slice(0, 2).map(k => [up(k), ...DO[k]]);

  let H = [], Hat = 0, L = [], good = 0, tell = [];
  async function look() {
    if (document.hidden && good) return; const now = Date.now();
    try {
      const W = (await get(NWS)).features.map(f => read(f, now)).filter(Boolean);
      if (W.some(w => w.what === "flash flood") && now - Hat > 18e5) try { const Q = await get(WPC); H = Q.features.filter(f => f.geometry && (!f.properties.end_time || Date.parse(f.properties.end_time.replace(" ", "T") + "Z") > now && Date.parse(f.properties.start_time.replace(" ", "T") + "Z") <= now)).map(f => f.geometry.type === "Polygon" ? f.geometry.coordinates : f.geometry.coordinates.flat()); Hat = now; } catch { }
      L = judge(W, H); good = now;
    } catch (x) { console.warn("alarm", x.message); if (now - good > 6e5) L = []; }
    for (const f of tell) f(L, good);
  }
  function watch(f) { tell.push(f); if (tell.length > 1) return f(L, good); look(); setInterval(look, 12e4); document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - good > 9e4) look(); }); }

  /* the bar itself: one line, the worst first. pick(alarm) opens it; without pick it is a link to the home page's globe */
  let shut = ""; try { shut = sessionStorage.getItem("alarm-shut") || ""; } catch { }
  function bar(host, A, { pick, href = "/#alert" } = {}) {
    const key = A.map(a => a.id + a.lv).join(), root = document.documentElement, on = A.length > 0 && key !== shut; host.hidden = !on; root.classList.toggle("alarmed", on); if (!on) { host.replaceChildren(); bar.key = ""; return; }
    const a = A[0], t = a.place ? `${a.title}, ${a.place}` : a.title, more = A.length - 1, far = a.far ?? areas(a), num = (a.num ?? `${many(a.W.length, "warning")} now`) + (more ? `, and ${more} more` : ""), say_ = key + t + far + num; if (bar.key === say_) return; bar.key = say_; host.style.setProperty("--c", a.color); host.setAttribute("role", "status");
    const b = document.createElement(pick ? "button" : "a"), x = document.createElement("button"), el = (k, c, s) => { const e = document.createElement(k); e.className = c; e.textContent = s; return e; }; b.className = "go3"; const b3 = el("b", "", a.title), num3 = el("span", "num", num); if (a.place) { b3.append(el("span", "st", `, ${a.place}`)); num3.prepend(el("span", "st2", `${a.place}, `)); } if (pick) { b.type = "button"; b.addEventListener("click", () => pick(a)); } else b.href = href;
    b.append(el("i", "", ""), el("span", "tag3", "Live alert"), b3, el("span", "far", far), num3, el("span", "see", "See it")); x.type = "button"; x.className = "off3"; x.setAttribute("aria-label", "Hide this alert"); x.textContent = "×"; x.addEventListener("click", () => { shut = key; try { sessionStorage.setItem("alarm-shut", key); } catch { } bar(host, A, { pick, href }); dispatchEvent(new Event("resize")); });
    host.replaceChildren(b, x);
  }
  return { watch, bar, say, areas, names, safety, look, KIND, up, many, get list() { return L; }, get good() { return good; } };
})();
