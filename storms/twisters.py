"""Tornadoes in the United States: every path surveyed by the National Weather Service, from its Damage Assessment Toolkit. watch.py calls this.

The toolkit is preliminary: surveys arrive days or weeks after a storm and can be corrected later, so each run reads the last 200 days again.
A day in the list is the Storm Prediction Center's day, 12:00 UTC to 12:00 UTC, which keeps an evening of storms together. A day gets its own replay when
  30 or more tornadoes were surveyed, or one was rated EF4 or EF5, or three or more people were killed, or 20 or more were injured.

twisters.json: {made, years: {"2026": [[id, start, end, EF (-1 = unknown), wind mph (0 = unknown), miles, yards, deaths, injured, state, [lon, lat, steps to the next points…]], …]}}, times in seconds, places in thousandths of a degree."""
import collections, datetime as D, json, math, pathlib, time
from clips import web

HERE = pathlib.Path(__file__).resolve().parent; DAY = 86400; UTC = D.timezone.utc; NOON = 43200
DAT = 'https://services.dat.noaa.gov/arcgis/rest/services/nws_damageassessmenttoolkit/DamageViewer/FeatureServer/1/query'
NAMES = dict(AL='Alabama', AK='Alaska', AZ='Arizona', AR='Arkansas', CA='California', CO='Colorado', CT='Connecticut', DE='Delaware', FL='Florida', GA='Georgia', HI='Hawaii', ID='Idaho', IL='Illinois', IN='Indiana', IA='Iowa', KS='Kansas', KY='Kentucky', LA='Louisiana', ME='Maine', MD='Maryland', MA='Massachusetts', MI='Michigan', MN='Minnesota', MS='Mississippi', MO='Missouri', MT='Montana', NE='Nebraska', NV='Nevada', NH='New Hampshire', NJ='New Jersey', NM='New Mexico', NY='New York', NC='North Carolina', ND='North Dakota', OH='Ohio', OK='Oklahoma', OR='Oregon', PA='Pennsylvania', RI='Rhode Island', SC='South Carolina', SD='South Dakota', TN='Tennessee', TX='Texas', UT='Utah', VT='Vermont', VA='Virginia', WA='Washington', WV='West Virginia', WI='Wisconsin', WY='Wyoming', DC='Washington, D.C.', PR='Puerto Rico')
SHAPES = {k: [[(q[i] / 100, q[i + 1] / 100) for i in range(0, len(q), 2)] for q in R] for k, R in json.loads((HERE.parent / 'src/home/states.json').read_text('utf8')).items()}


def inside(R, x, y):
    c = False
    for r in R:
        for (x0, y0), (x1, y1) in zip(r, r[-1:] + r[:-1]):
            if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0: c = not c
    return c


def state(x, y):
    """The state of a point; just off a simplified coast or border, the nearest one."""
    for k, R in SHAPES.items():
        if inside(R, x, y): return k
    d, k = min((min(math.hypot((px - x) * .8, py - y) for r in R for px, py in r) if R else 99, k) for k, R in SHAPES.items()); return k if d < 1 else ''


def thin(P, tol=.003):
    """Drops points that don't change the shape of a path by more than about 300 meters."""
    if len(P) < 3: return P
    (x0, y0), (x1, y1) = P[0], P[-1]; L = math.hypot(x1 - x0, y1 - y0); far = [math.hypot(x - x0, y - y0) if L < 1e-9 else abs((x1 - x0) * (y0 - y) - (x0 - x) * (y1 - y0)) / L for x, y in P]; i = max(range(len(P)), key=far.__getitem__)
    return [P[0], P[-1]] if far[i] <= tol else thin(P[:i + 1], tol)[:-1] + thin(P[i:], tol)


def surveys(a, b):
    """Every surveyed path that starts between two times."""
    out = {}; day = lambda t: D.datetime.fromtimestamp(t, UTC).strftime('%Y-%m-%d'); t = a
    while t < b:
        e = min(b, t + 30 * DAY); skip = 0
        while True:
            q = json.loads(web(DAT, wait=60, where=f"stormdate >= DATE '{day(t)}' AND stormdate < DATE '{day(e + DAY)}'", outFields='objectid,wfo,starttime,endtime,stormdate,efscale,efnum,maxwind,length,width,fatalities,injuries', returnGeometry='true', outSR=4326, geometryPrecision=4, orderByFields='objectid', resultOffset=skip, resultRecordCount=2000, f='json'))
            if 'error' in q: raise RuntimeError(str(q['error'])[:200])
            for f in q['features']: out[f['attributes']['objectid']] = f
            skip += len(q['features'])
            if not q.get('exceededTransferLimit') or not q['features']: break
        t = e
    T = []; seen = set()
    for f in out.values():
        p = f['attributes']; paths = (f.get('geometry') or {}).get('paths') or []
        if not (p['efscale'] or '').startswith('EF') or not paths or len(paths[0]) < 2: continue  # the toolkit also holds straight-line wind damage
        P = thin([(q[0], q[1]) for q in paths[0]]); s = (p['starttime'] or p['stormdate']) // 1000; e = max(s, (p['endtime'] or 0) // 1000); e = e if e - s < 6 * 3600 else s; key = (s // 60, round(P[0][0], 2), round(P[0][1], 2))
        if key in seen: continue
        seen.add(key); Q = [(round(x * 1000), round(y * 1000)) for x, y in P]; line = [*Q[0]]
        for u, v in zip(Q, Q[1:]): line += [v[0] - u[0], v[1] - u[1]]
        ef = p['efscale'][2:3]; T.append([p['objectid'], s, e, int(ef) if ef.isdigit() else -1, p['maxwind'] or 0, round(p['length'] or 0, 1), round(p['width'] or 0), p['fatalities'] or 0, p['injuries'] or 0, state(*P[len(P) // 2]), line])
    return sorted(T, key=lambda q: q[1])


def summary(id_, T, **more):
    """One line of the list: how many, how strong, where."""
    by = collections.Counter(q[9] for q in T if q[9]); X = [q[10][0] / 1000 for q in T]; Y = [q[10][1] / 1000 for q in T]; X2, Y2 = sorted(X), sorted(Y); n = len(T); cut = n // 12  # the box leaves out the few that were far from the rest
    top = max(T, key=lambda q: (q[3], q[4])); far = max(T, key=lambda q: q[5]); ef = collections.Counter(q[3] for q in T)
    return dict(id=id_, name='Tornadoes', kind='TO', src='nws', n=n, ef=top[3], mph=top[4], long=far[5], dead=sum(q[7] for q in T), hurt=sum(q[8] for q in T), by=[ef[k] for k in range(-1, 6)], land=[NAMES[k] for k, _ in by.most_common()], a=T[0][1], b=max(q[2] for q in T), lon=round(X2[n // 2], 2), lat=round(Y2[n // 2], 2), box=[round(v, 1) for v in (X2[cut], Y2[cut], X2[-1 - cut], Y2[-1 - cut])], **more)


def outbreaks(out, since):
    """Reads the surveys, writes twisters.json, and gives the entries for the list."""
    now = time.time(); F = out / 'twisters.json'; J = json.loads(F.read_text('utf8')) if F.exists() else dict(years={}); year = lambda t: str(D.datetime.fromtimestamp(t, UTC).year); a = since // DAY * DAY
    T = [q for y in J['years'].values() for q in y if q[1] < a] + [q for q in surveys(a, now + DAY) if q[1] >= a]; Y = collections.defaultdict(list)
    for q in sorted({q[0]: q for q in T}.values(), key=lambda q: q[1]): Y[year(q[1])].append(q)
    if sum(map(len, Y.values())) < .8 * sum(map(len, J['years'].values())): raise RuntimeError('far fewer surveys than last time; keeping the old list')
    if Y != J['years']: F.write_text(json.dumps(dict(made=D.datetime.now(UTC).isoformat()[:16] + 'Z', years=Y), separators=(',', ':')), 'utf8')
    L = []
    for y, T in Y.items():
        L.append(summary(f'to-{y}', T, year=int(y))); G = collections.defaultdict(list)
        for q in T: G[(q[1] - NOON) // DAY].append(q)
        for d, q in G.items():
            if len(q) >= 30 or max(z[3] for z in q) >= 4 or sum(z[7] for z in q) >= 3 or sum(z[8] for z in q) >= 20: L.append(summary('to-' + D.datetime.fromtimestamp(d * DAY + NOON, UTC).strftime('%Y%m%d'), q))
    return L
