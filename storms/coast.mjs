/* Where the low off the East Coast of the United States was, on NOAA's six-hourly GFS analysis maps. alarms.py uses it to tell a nor'easter from any other storm.
   Run: node coast.mjs <from, unix seconds> <to, unix seconds>. Prints [latitude, longitude, pressure, is it a real low there] for every map; null where a map is missing. */
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const here = path.dirname(fileURLToPath(import.meta.url)), GFS = new Function(fs.readFileSync(path.join(here, "../public/storm-train/gfs.js"), "utf8") + ";return GFS")(), H6 = 216e5;
const T = []; for (let t = Math.ceil(+process.argv[2] * 1000 / H6) * H6; t <= +process.argv[3] * 1000; t += H6) T.push(t);
/* the sea and shore from Cape Hatteras to Maine; a real low is lower than everything within about 4 degrees around it, and below 1005 mb */
const one = async t => { let g = null; for (let k = 0; k < 3 && !g; k++) g = await GFS.field(t, 0, "PRMSL").catch(() => null); if (!g) return null; let b = [0, 0, 9e9]; for (let la = 33; la <= 46; la += .5) for (let lo = 282; lo <= 296; lo += .5) { const v = GFS.at(g, la, lo) / 100; if (v < b[2]) b = [la, lo - 360, v]; }
  let low = b[2] < 1005; for (let y = -4; low && y <= 4; y++) for (let x = -5; x <= 5; x++) if (GFS.at(g, b[0] + y, b[1] + 360 + x) / 100 < b[2] - .5) { low = false; break; } return [b[0], b[1], Math.round(b[2] * 10) / 10, low]; };
console.log(JSON.stringify(await Promise.all(T.map(one))));
