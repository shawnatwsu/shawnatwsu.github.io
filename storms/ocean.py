"""The Pacific and the rest of the ocean: how far from normal the surface has been, week by week, and what the forecast models expect.

  maps      NOAA Climate Prediction Center, weekly sea surface temperature departures (OISST), 1 degree, normal is 1991 to 2020
  number    the same center's weekly list for the Nino 3.4 region, since September 1981
  official  its relative index (RONI), which takes out the warming of the whole tropics, and the monthly El Nino statement
  forecast  North American Multi-Model Ensemble, monthly mean departures, newest run
Everything is small; about 160 KB a week and 16 MB once a month are read. Writes ocean.json and ocean.png: one map under the other, the weeks first, then the forecast months, then where there is water at all."""
import datetime as D, io, json, math, re, time, zipfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from scipy.io import netcdf_file
from scipy.ndimage import distance_transform_edt
from clips import web

UTC = D.timezone.utc; CPC = 'https://www.cpc.ncep.noaa.gov/data/indices/'; FTP = 'https://ftp.cpc.ncep.noaa.gov/'
TOP, LOW = 66, -60  # latitudes kept
MODELS = {'CFSv2': 'NOAA CFSv2', 'CanESM5': 'Canada CanESM5', 'GEM5.2_NEMO': 'Canada GEM5.2-NEMO', 'GFDL_SPEAR': 'NOAA GFDL SPEAR', 'NASA_GEOS_S2S': 'NASA GEOS', 'NCAR_CCSM4': 'CCSM4', 'NCAR_CESM1': 'CESM1'}


def week(d):
    b = web(FTP + f'GIS/sst_oiv2/sst_io.anom.{d:%Y%m%d}.tif.zip')
    if not b: return None
    z = zipfile.ZipFile(io.BytesIO(b)); n = next((n for n in z.namelist() if n.endswith('.tif')), None)
    if not n: return None  # some weeks NOAA's file holds only its description and no map
    a = np.array(Image.open(io.BytesIO(z.read(n))), 'f4'); return np.where(np.abs(a) > 50, np.nan, a)[90 - TOP:90 - LOW + 1, :360]  # one value on every whole degree, from 0 E on


def box34(a):
    """The mean over 5 S to 5 N, 170 to 120 W. Squares on the edge count half."""
    y = np.arange(TOP, LOW - 1, -1); r = (y <= 5) & (y >= -5); w = np.cos(np.radians(y[r]))[:, None] * np.where(np.abs(y[r]) == 5, .5, 1)[:, None] * np.where(np.isin(np.arange(190, 241), (190, 240)), .5, 1); q = a[r][:, 190:241]; ok = np.isfinite(q); return float((np.where(ok, q, 0) * w).sum() / (w * ok).sum())


def fill(a):
    """Land takes the value of the nearest water, so nothing bleeds in at the coast. The last map in the picture tells the page where there is water."""
    i = distance_transform_edt(~np.isfinite(np.hstack([a, a, a])), return_distances=False, return_indices=True); return np.hstack([a, a, a])[i[0], i[1]][:, 360:720]


def lists():
    T = web(CPC + 'wksst9120.for').decode(); L = []
    for l in T.split('\n'):
        m = re.match(r'\s*(\d\d[A-Z]{3}\d{4})(.*)', l)
        if m: v = [float(x) for x in re.findall(r'-?\d+\.\d', m[2])]; L.append((D.datetime.strptime(m[1], '%d%b%Y').date(), v[5]))
    R = [(s, int(y), float(v)) for s, y, v in re.findall(r'([A-Z]{3})\s+(\d{4})\s+(-?\d+\.\d+)', web(CPC + 'RONI.ascii.txt').decode())]; return L, R


def statement():
    t = re.sub(r'<[^>]*>', ' ', web('https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso_advisory/ensodisc.shtml').decode('utf8', 'ignore'))
    for a, b in (('&ntilde;', '\u00f1'), ('&deg;', '\u00b0'), ('&#37;', '%'), ('&nbsp;', ' ')): t = t.replace(a, b)
    t = re.sub(r'\s+', ' ', t); s = re.search(r'ENSO Alert System Status: (.{3,60}?) Synopsis', t); d = re.search(r'(\d{1,2} [A-Z][a-z]+ 20\d\d)', t); q = re.search(r'Synopsis:\s*(.{20,400}?\.)\s', t)
    return dict(status=s[1].strip(), date=d[1], says=q[1].strip()) if s and d and q else None


def ahead():
    """The newest run of the forecast models: the mean map of every month, and each model's own number."""
    runs = sorted(re.findall(r'href="(\d{10})/"', web(FTP + 'NMME/realtime_anom/ENSMEAN/').decode()))
    for run in reversed(runs[-3:]):
        have = re.findall(r'href="([^"]+)\.tmpsfc\.\d{6}\.ENSMEAN\.anom\.nc"', web(FTP + f'NMME/realtime_anom/ENSMEAN/{run}/').decode())
        if 'NMME' not in have: continue
        def one(m):
            f = netcdf_file(io.BytesIO(web(FTP + f'NMME/realtime_anom/ENSMEAN/{run}/{m}.tmpsfc.{run[:6]}.ENSMEAN.anom.nc', wait=90)), 'r', mmap=False).variables; v = f['fcst'][:].astype('f4'); v = np.where(np.abs(v) > 50, np.nan, v); lat = f['lat'][:]
            if int(f['target'][0]) != (int(run[:4]) - 1960) * 12 + int(run[4:6]) - 1 or f['lon'][0] != 0: raise RuntimeError(m + ' starts in another month or place')
            return m, (v if lat[0] > lat[-1] else v[:, ::-1])[:, 90 - TOP:90 - LOW + 1, :360]
        with ThreadPoolExecutor(3) as X: G = dict(X.map(one, have))
        y, mo = int(run[:4]), int(run[4:6]); n = min(len(v) for v in G.values()); months = [D.date(y + (mo - 1 + k) // 12, (mo - 1 + k) % 12 + 1, 15) for k in range(n)]; return run, months, G
    raise RuntimeError('no forecast run')


def make(out):
    """True when something changed."""
    L, R = lists(); last = L[-1][0]; P = out / 'ocean.png'; J = out / 'ocean.json'; old = json.loads(J.read_text('utf8')) if J.exists() and P.exists() else {}
    say = statement(); run = max(re.findall(r'href="(\d{10})/"', web(FTP + 'NMME/realtime_anom/ENSMEAN/').decode()))
    if old and old['last'] == str(last) and old.get('run', '') >= run[:6] and (not say or old.get('say') == say): return False
    W = [d for d, _ in L if d > last - D.timedelta(52 * 7)]
    with ThreadPoolExecutor(6) as X: M = [m for m in zip(W, X.map(week, W)) if m[1] is not None]
    if not M or M[-1][0] != last or len(M) < 36: raise RuntimeError(f'only {len(M)} weekly maps')
    num = dict(L); off = [box34(a) - num[d] for d, a in M]
    if max(map(abs, off)) > .4: raise RuntimeError('the maps do not match the weekly numbers')
    land = ~np.isfinite(M[-1][1]); rn, months, G = ahead(); ahead_ = [(d, np.where(land, np.nan, G['NMME'][k])) for k, d in enumerate(months) if d > last + D.timedelta(10)]
    e8 = lambda a: np.clip(np.round((fill(a) + 6) * 10), 0, 255).astype('u1')  # tenths of a degree, from -6 C
    pic = np.vstack([e8(a) for _, a in M + ahead_] + [np.where(land, 0, 255).astype('u1')]); stamp = lambda d: int(D.datetime(d.year, d.month, d.day, 12, tzinfo=UTC).timestamp())
    y0 = (last - D.timedelta(183)).year; past = {}
    for y in (1982, 1997, 2015):
        s = D.date(y0, 1, 1); q = [((d - D.date(y, 1, 1)).days, v) for d, v in L if D.date(y, 1, 1) <= d < D.date(y + 1, 9, 1)]; past[y] = [[stamp(s) + k * 86400, v] for k, v in q]
    before = max((q for q in L if q[0].year < y0), key=lambda q: q[1]); peak = max((q for q in L if q[0] >= M[0][0]), key=lambda q: q[1]); ss, sy, sv = R[-1]
    new = json.dumps(dict(last=str(last), gaps=[stamp(d) for d in W if d not in [q[0] for q in M]], run=rn[:6], w=360, h=TOP - LOW + 1, top=TOP, weeks=[stamp(d) for d, _ in M], months=[stamp(d) for d, _ in ahead_], idx=[[stamp(d), num[d]] for d in W],
        fc=[[stamp(d), round(box34(G['NMME'][k]), 2)] for k, d in enumerate(months) if d > last + D.timedelta(10)], models={MODELS.get(m, m): [[stamp(d), round(box34(v[k]), 2)] for k, d in enumerate(months) if d > last + D.timedelta(10)] for m, v in G.items() if m != 'NMME'},
        past=past, since=stamp(L[0][0]), now=num[last], peak=[stamp(peak[0]), peak[1]], before=[stamp(before[0]), before[1]], roni=dict(season=ss, year=sy, v=sv, past=sorted([[y, v] for s, y, v in R if s == ss and y != sy], key=lambda q: -abs(q[1]) if sv < 0 else -q[1])[:3]), say=say, off=round(max(map(abs, off)), 2)), separators=(',', ':'), ensure_ascii=False)
    if old and new == J.read_text('utf8'): return False
    J.write_text(new, 'utf8'); Image.fromarray(pic).save(P, optimize=True)
    print('  ocean:', len(M), 'weeks to', last, '+', len(ahead_), 'months ahead, map and list differ by at most', round(max(map(abs, off)), 2), 'C;', round(P.stat().st_size / 1e6, 2), 'MB', flush=True); return True


if __name__ == '__main__':
    import pathlib, sys; t = time.time(); print(make(pathlib.Path(sys.argv[1])), round(time.time() - t), 's')
