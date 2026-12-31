"""Finds big heat waves and cold waves in NOAA's daily temperature maps and packs each one into a small picture the page can draw.

The maps are the Climate Prediction Center's own: the day's high, the week's average high, and how far both were above normal,
for all land, drawn from weather stations. Only the rows needed are read, and nothing raw is kept.

What counts, by the week's average high:
  an area at least the size of Alaska that was 6 C (11 F) or more above normal and 32 C (90 F) or hotter, or
  an area at least the size of California that was 4.5 C (8 F) or more above normal and 40 C (104 F) or hotter, close to India's own official rule.
The area is counted inside a circle 1,250 km around its middle. Places with fewer than 20 station reports, or fewer than one per 75,000 km2, are left out, because the map there is mostly guesswork.
The numbers for the card come from land within 1,500 km of the middle.

Cold waves are found the same way in the maps of the day's low, by the week's average low:
  an area at least the size of Alaska that was 10 C (18 F) or more below normal and at 0 C (32 F) or colder, or
  an area at least the size of California that was at freezing or colder though its normal low is above freezing, and 4.5 C (8 F) or more below normal, India's own limit for a cold wave.
Only the colder part of the year counts, November to March north of the equator and May to September south of it, so that a late frost in spring is no cold wave.
The code turns the signs around, so that a cold wave is a "heat wave" of the cold. Only the finished event holds real temperatures."""
import concurrent.futures as F, datetime as D, functools, math, re, time
from types import SimpleNamespace as Kind
import numpy as np, urllib3
from PIL import Image
from scipy.spatial import cKDTree
import twisters

B = 'https://ftp.cpc.ncep.noaa.gov/GIS/JAWF/daily-geotiffs/'; STN = 'https://ftp.cpc.ncep.noaa.gov/precip/PEOPLE/wd52ws/global_temp/CPC_GLOBAL_T_V0.x_0.5deg.lnx.'
W = 1442; ALASKA, CALIFORNIA = 1.718e6, .424e6; NET = 75e3; EPOCH = D.date(2026, 1, 7); UA = {'User-Agent': 'storm-watch'}
POOL = urllib3.PoolManager(maxsize=8, timeout=45); ch = lambda km: 2 * math.sin(km / 6371 / 2); read = [0]
LAT = 89.75 - .5 * np.arange(360); LON = -179.75 + .5 * np.arange(720)


def get(url, a, b):
    for k in range(4):
        try:
            r = POOL.request('GET', url, headers={**UA, 'Range': f'bytes={a}-{b}'}); read[0] += len(r.data)
            if r.status == 206: return r.data
            if r.status == 404: return None
        except urllib3.exceptions.HTTPError: pass
        time.sleep(1 + 2 * k)
    raise RuntimeError('the temperature server did not answer')


def grid(day, name, n, s):
    """Rows from latitude n down to s of one map, on half-degree squares. Degrees C, nan where there is no land."""
    r0, r1 = (round((90 - v) * 4) + 1 for v in (n, s)); q = get(f'{B}{day:%Y/%m/%d}/temperature_{name}.tif', 8 + r0 * W * 4, 8 + r1 * W * 4 - 1)
    if q is None: return None
    a = np.frombuffer(q, '<f4').reshape(r1 - r0, W)[:, 1:1441]; a = np.where((a > -900) & np.isfinite(a), a, np.nan).reshape((r1 - r0) // 2, 2, 720, 2)
    with np.errstate(all='ignore'): return np.nanmean(a, axis=(1, 3)) if np.isfinite(a).any() else a[:, 0, :, 0]


def clean(up, hi, most):
    """A square that disagrees with the middle value of the squares around it is a broken report, and takes that middle value."""
    P = np.pad(up, 3, constant_values=np.nan); V = np.lib.stride_tricks.sliding_window_view(P, (7, 7)).reshape(*up.shape, 49); ok = np.isfinite(up); m = np.full(up.shape, np.nan); m[ok] = np.nanmedian(V[ok], 1)
    bad = np.abs(up - m) > most; hi = np.where(bad, hi - up + m, hi); return np.where(bad, m, up), hi


def pair(Q, day, span, n, s, most):
    up = grid(day, f'{span}_{Q.map}-anomaly', n, s); hi = grid(day, f'{span}_{Q.map}', n, s) if up is not None else None
    return None if hi is None else clean(Q.sign * up, Q.sign * hi, most)


def stations(Q, day):
    """How many station reports of the high, or of the low, went into each half-degree square that day, north first and from 180 W on."""
    k = (day - D.date(day.year, 1, 1)).days * 4 + Q.net; q = get(STN + str(day.year), k * 1036800, (k + 1) * 1036800 - 1)
    a = np.frombuffer(q, '<f4').reshape(360, 720)[::-1]; return np.maximum(np.roll(a, 360, 1), 0)


PLACES = [  # broad boxes: south, west, north, east
    (57, -170, 72, -50, 'Northern Canada and Alaska'), (46, -127, 57, -85, 'northern United States and Canada'), (46, -85, 57, -50, 'Eastern Canada'), (30, -127, 49, -106, 'western United States'), (30, -106, 49, -89, 'central United States'), (24, -89, 49, -60, 'eastern United States'), (14, -118, 30, -86, 'Mexico'),
    (-12, -82, 14, -34, 'Northern South America'), (-28, -56, -12, -34, 'Brazil'), (-28, -75, -12, -56, 'Central South America'), (-56, -76, -28, -48, 'Argentina'),
    (43, -11, 72, 5, 'Western Europe'), (43, 5, 60, 40, 'Europe'), (35, -11, 43, 45, 'Southern Europe'), (60, 5, 72, 40, 'Northern Europe'), (55, 40, 75, 180, 'Russia'), (36, 45, 55, 90, 'Central Asia'), (38, 90, 55, 145, 'Mongolia and northern China'), (20, 98, 38, 123, 'China'), (30, 123, 46, 150, 'Japan and Korea'),
    (5, 62, 36, 98, 'India and Pakistan'), (12, 35, 40, 62, 'Middle East'), (-11, 92, 20, 160, 'Southeast Asia'), (18, -18, 38, 35, 'North Africa'), (4, -18, 18, 52, 'Sahel'), (-10, 8, 4, 45, 'Central Africa'), (-36, 8, -10, 52, 'Southern Africa'), (-40, 112, -11, 129, 'Western Australia'), (-45, 129, -11, 155, 'Australia'), (-48, 165, -34, 180, 'New Zealand')]


COLDER = [(24, -107, 31, -93, 'Texas and northern Mexico'), (36, 27, 42, 44, 'Turkey'), (28, 50, 38, 70, 'Iran and Afghanistan'), (50, 28, 65, 48, 'western Russia'), (48, 48, 57, 80, 'Kazakhstan and southern Russia'), (50, 60, 75, 180, 'Siberia')]  # cold waves sit in other places


def place(la, lo, more=()): return next((p[4] for p in [*more, *PLACES] if p[0] <= la <= p[2] and p[1] <= lo <= p[3]), 'the far north' if la > 55 else 'around ' + f'{abs(la):.0f}{"N" if la >= 0 else "S"}, {abs(lo):.0f}{"E" if lo >= 0 else "W"}')


# net: which of the four maps of a day holds the station counts; low, span: how the temperature is packed into the green of the picture
HOT = Kind(kind='HW', id='hw-', pic='heat-', map='maximum', sign=1, net=1, low=-10, span=65, more=(), test=lambda up, hi, la: ((up >= 6) & (hi >= 32), (up >= 4.5) & (hi >= 40)), when=lambda day, la: True)
COLD = Kind(kind='CS', id='cs-', pic='cold-', map='minimum', sign=-1, net=3, low=-20, span=90, more=COLDER, test=lambda up, hi, la: ((up >= 10) & (hi >= 0), (up >= 4.5) & (hi >= 0) & (up > hi)), when=lambda day, la: np.where(la > 0, day.month in (11, 12, 1, 2, 3), day.month in (5, 6, 7, 8, 9)))


def spots(Q, weeks):
    """Every place where hot (or cold) land is packed closely enough, biggest first: week, area, middle, squares."""
    la, lo = np.meshgrid(LAT[40:300], LON, indexing='ij'); r = np.radians; V = np.stack([np.cos(r(la)) * np.cos(r(lo)), np.cos(r(la)) * np.sin(r(lo)), np.sin(r(la))], -1); km = 55.6 ** 2 * np.cos(r(la)); out = []
    for need, which in ((ALASKA, 0), (CALIFORNIA, 1)):
        C = []
        for d, (up, hi) in weeks.items():
            y, x = np.where(Q.test(up, hi, la)[which] & Q.when(d, la)); w = km[y, x]
            if w.sum() < need: continue
            p = np.arange(0, len(y), 5); N = cKDTree(V[y, x]).query_ball_point(V[y[p], x[p]], ch(1250)); s = np.array([w[n].sum() for n in N])
            for j in np.argsort(-s)[:500]:
                if s[j] < need: break
                n = N[j]; m = (V[y[n], x[n]] * w[n][:, None]).sum(0); C.append((s[j], d, m / np.linalg.norm(m), y[n] + 40, x[n]))
        C.sort(key=lambda c: -c[0]); mine = []
        for c in C:
            if any(abs((c[1] - e[1]).days) <= 28 and np.linalg.norm(c[2] - e[2]) < ch(2400) for e in out + mine): continue
            if (Q.net, c[1]) not in NETS: NETS[Q.net, c[1]] = stations(Q, c[1])
            n = NETS[Q.net, c[1]][c[3], c[4]].sum()
            if n < 20 or n * NET < c[0]: continue
            mine.append((*c, int(n), which))
        out += mine
    return out


NETS = {}


@functools.lru_cache(None)
def us(x, y): return next((twisters.NAMES.get(k) for k, R in twisters.SHAPES.items() if twisters.inside(R, x, y)), None) if -125 < x < -66 and 24 < y < 50 else None


def unpack(Q, P, n):
    P = P.reshape(n, -1, P.shape[1], 3).astype(float); g = P[..., 2] > 0; return np.where(g, P[..., 0] / 255 * 45 - 15, np.nan), np.where(g, P[..., 1] / 255 * Q.span + Q.low, np.nan)


def finish(Q, P, K, la, lo, box, out, f, which=0):
    """Cuts off the quiet days at both ends, saves the picture, and reads the numbers for the card from it. Only land within 1,500 km of the middle counts, and for a cold wave only where the rule that found it holds."""
    U, H = unpack(Q, P, len(K)); ny, nx = U.shape[1:]; y = box[3] - .25 - .5 * np.arange(ny)[:, None]; x = box[0] + .25 + .5 * np.arange(nx)[None]; r = np.radians
    near = np.arccos(np.clip(np.sin(r(y)) * math.sin(r(la)) + np.cos(r(y)) * math.cos(r(la)) * np.cos(r(x - lo)), -1, 1)) * 6371 < 1500; km = 55.6 ** 2 * np.cos(r(y)) * np.ones(nx); T = Q.test(U, H, y); M = (np.logical_or(*T) if Q is HOT else T[which]) & near; area = [float((m * km).sum()) for m in M]
    a, b = 0, len(K); need = .15 * max(area); least = 7 if Q is HOT else 5
    while b - a > least and area[a] < need: a += 1
    while b - a > least and area[b - 1] < need: b -= 1
    if Q is COLD:  # cold comes and goes: three quiet days in a row before or after the coldest day are where this one starts or ends
        top = int(np.argmax(area)); quiet = lambda i: all(v < need for v in area[i:i + 3])
        a = max(a, min(b - least, max([i + 3 for i in range(a, top - 2) if quiet(i)], default=a))); b = min(b, max(a + least, min([i for i in range(top + 1, b - 2) if quiet(i)], default=b)))
    K, area, U, H, M = K[a:b], area[a:b], U[a:b], H[a:b], M[a:b]; Image.fromarray(P.reshape(-1, ny, nx, 3)[a:b].reshape(-1, nx, 3)).save(out / (f + '.png'), optimize=True); tops = []; ups = []; S = {}
    for u, h, m in zip(U, H, M):  # three squares may be hotter, so one odd report can't set a number
        m = m if m.sum() > 3 else near & np.isfinite(u) & ((u > h) | (which == 0)); i, j = np.unravel_index(np.argsort(np.where(m, h, -99), axis=None)[-4], h.shape); tops.append([round((x[0, j] + 540) % 360 - 180, 2), round(y[i, 0], 2), round(Q.sign * float(h[i, j]), 1)]); ups.append(float(np.sort(u[m])[-4]))
        for i, j in np.argwhere(m):
            k = us((x[0, j] + 540) % 360 - 180, y[i, 0]); S[k] = S.get(k, 0) + 1
    n = S.pop(None, 0); big = max(S.values(), default=0); t = lambda q: int(D.datetime(q.year, q.month, q.day, 12, tzinfo=D.timezone.utc).timestamp()); pk = int(np.argmax(area))
    return dict(a=t(K[0]), b=t(K[-1]), at=t(K[pk]), d=[(k - K[0]).days for k in K], area=[round(v / 1e4) for v in area], tops=tops, **(dict(hi=max(q[2] for q in tops), up=round(max(ups), 1)) if Q is HOT else dict(lo=min(q[2] for q in tops), dn=round(max(ups), 1))), land=[k for k, v in sorted(S.items(), key=lambda q: -q[1]) if v > .15 * big] if big and sum(S.values()) > .1 * n else [])


def pack(Q, c, out, key, last):
    """The days around the hottest week, cut to the area, as one picture: red is degrees above normal, green the day's high, blue where there is land. For cold: degrees below normal, and the low with its sign turned around."""
    s, d, m, y, x, n, which = c; la, lo = math.degrees(math.asin(m[2])), math.degrees(math.atan2(m[1], m[0])); dx = (LON[x] - lo + 540) % 360 - 180
    x0, x1 = lo + dx.min() - 9, lo + dx.max() + 9; y0, y1 = max(-58, LAT[y].min() - 7), min(72, LAT[y].max() + 7); i0, i1 = round((90 - y1) * 2), round((90 - y0) * 2); j0 = round((x0 + 180) * 2); J = np.arange(j0, j0 + round((x1 - x0) * 2)) % 720
    D_ = [d + D.timedelta(k) for k in range(-12, 7) if d + D.timedelta(k) <= last]; G = {k: v for k, v in zip(D_, X.map(lambda q: pair(Q, q, '1day', 90 - i0 / 2, 90 - i1 / 2, 6), D_)) if v}; K = sorted(G)
    e8 = lambda a, lo_, span: np.clip(np.round((np.nan_to_num(a, nan=lo_) - lo_) / span * 255), 0, 255).astype('u1'); P = np.concatenate([np.stack([e8(G[k][0][:, J], -15, 45), e8(G[k][1][:, J], Q.low, Q.span), np.isfinite(G[k][0][:, J]) * np.uint8(255)], -1) for k in K])
    box = [round(j0 / 2 - 180, 1), round(90 - i1 / 2, 1), round(j0 / 2 - 180 + len(J) / 2, 1), round(90 - i0 / 2, 1)]; f = Q.pic + key
    return dict(name=place(la, lo, Q.more), lat=round(la, 1), lon=round(lo, 1), box=box, stn=n, pic=f, week=round(s / 1e4), **finish(Q, P, K, la, lo, box, out, f, which))


def newest():
    d = D.datetime.now(D.timezone.utc).date()
    for k in range(1, 9):
        q = d - D.timedelta(k)
        if grid(q, '7day_maximum-anomaly', 0, -.5) is not None and grid(q, '1day_maximum', 0, -.5) is not None: return q
    raise RuntimeError('no recent temperature maps')


def doubled(day, la, lo, e):
    """The same cold wave, listed because of its warnings: within ten days and 1,500 km."""
    return e['kind'] == 'CW' and e['a'] / 86400 - 10 <= (day - D.date(1970, 1, 1)).days <= e['b'] / 86400 + 10 and math.hypot(e['lat'] - la, ((e['lon'] - lo + 540) % 360 - 180) * math.cos(math.radians(la))) < 13.5


def waves(out, since, old, seen=None, Q=HOT, others=()):
    """New and changed heat waves since a moment, and the newest day read. Those already listed are only made again while they grow or go on. A cold wave that the warnings already put on the list (alarms.py) is left out."""
    global X
    X = F.ThreadPoolExecutor(6); last = newest(); have = [e for e in old if e['kind'] == Q.kind]; res = []
    if seen == str(last): return res, seen
    d = EPOCH + D.timedelta(7 * math.ceil((D.datetime.fromtimestamp(since, D.timezone.utc).date() - EPOCH).days / 7)); days = []
    while d <= last: days.append(d); d += D.timedelta(7)
    if last not in days: days.append(last)
    def week(d):  # a missing map: the one a day before or after
        for j in (0, -1, 1):
            q = d + D.timedelta(j)
            if q <= last:
                g = pair(Q, q, '7day', 70, -60, 4)
                if g: return q, g
    weeks = dict(g for g in X.map(week, days) if g); print(' ', Q.pic[:-1] + ':', len(weeks), 'weekly maps,', round(read[0] / 1e6), 'MB', flush=True)
    for c in spots(Q, weeks):
        la, lo = math.degrees(math.asin(c[2][2])), math.degrees(math.atan2(c[2][1], c[2][0])); near = lambda e: abs(e['at'] / 86400 - (c[1] - D.date(1970, 1, 1)).days) <= 31 and math.hypot(e['lat'] - la, ((e['lon'] - lo + 540) % 360 - 180) * math.cos(math.radians(la))) < 22
        if any(doubled(c[1], la, lo, e) for e in others): continue
        o = next((e for e in have if near(e)), None); live = (last - c[1]).days < 3
        if o and not o.get('live') and round(c[0] / 1e4) <= o['week']: continue
        key = o['id'][3:] if o else f'{c[1]:%Y%m%d}-' + re.sub(r'[^a-z]+', '-', place(la, lo, Q.more).lower()); e = dict(id=Q.id + key, kind=Q.kind, src='cpc', **pack(Q, c, out, key, last))
        if Q is COLD: live = e['b'] // 86400 == (last - D.date(1970, 1, 1)).days  # the newest map still shows it
        if live: e['live'] = True
        res.append(e); print('  ', key, f'{c[0] / 1e6:.2f}M km2', c[5], 'stations, off by', e.get('up') or e['dn'], 'most', e.get('hi') or e['lo'], len(e['d']), 'days', round(read[0] / 1e6), 'MB', flush=True)
    return res, str(last)
