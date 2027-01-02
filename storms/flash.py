"""Flash floods in the United States, from the National Weather Service's own warnings. watch.py calls this.

A state joins the list when the Weather Service declares a flash flood emergency there, its very highest level, or when it has flash flood warnings out
inside an area where NOAA's Weather Prediction Center sees the highest flood risk of the day, 4 out of 4. Both are the agencies' own calls, not a count of ours.
The event runs from the first to the last flash flood warning around that moment, as long as no more than a day passes without one. Neighbouring states that
have it at the same time are one event.

Both lists come from the archive of Iowa State University. It keeps every warning with its outline, and every risk map."""
import collections, datetime as D, io, math, struct, time, zipfile
from clips import web
from twisters import NAMES, state, inside

DAY = 86400; UTC = D.timezone.utc; IEM = 'https://mesonet.agron.iastate.edu/cgi-bin/request/gis/'
when = lambda s: int(D.datetime.strptime(s[:12], '%Y%m%d%H%M').replace(tzinfo=UTC).timestamp())
iso = lambda t: D.datetime.fromtimestamp(t, UTC).strftime('%Y-%m-%dT%H:%MZ')
km = lambda p, q: 6371 * math.acos(max(-1, min(1, math.sin(math.radians(p[0])) * math.sin(math.radians(q[0])) + math.cos(math.radians(p[0])) * math.cos(math.radians(q[0])) * math.cos(math.radians(p[1] - q[1])))))


def shapes(data):
    """The rows of a zipped shapefile of areas: what each says, and its outlines."""
    if not data or data[:2] != b'PK': return
    z = zipfile.ZipFile(io.BytesIO(data)); get = lambda x: z.read(next(n for n in z.namelist() if n.endswith(x))); d, s = get('.dbf'), get('.shp'); n, head, size = struct.unpack('<IHH', d[4:12]); F = []; i = 32; at = 100
    while d[i] != 13: F.append((d[i:i + 11].split(b'\0')[0].decode(), d[i + 16])); i += 32
    for k in range(n):
        o = head + k * size + 1; r = {}
        for name, w in F: r[name] = d[o:o + w].decode('latin-1').strip(); o += w
        L = struct.unpack('>I', s[at + 4:at + 8])[0] * 2; b = s[at + 8:at + 8 + L]; at += 8 + L; R = []
        if struct.unpack('<I', b[:4])[0]:
            parts, points = struct.unpack('<II', b[36:44]); P = [*struct.unpack(f'<{parts}I', b[44:44 + 4 * parts]), points]; c = struct.unpack(f'<{points * 2}d', b[44 + 4 * parts:44 + 4 * parts + 16 * points]); R = [[(c[2 * j], c[2 * j + 1]) for j in range(P[m], P[m + 1])] for m in range(parts)]
        yield r, R


def warnings(a, b):
    """Every flash flood and tornado warning that began between two times: kind, start, end, level (0, 1 considerable, 2 emergency), place, state."""
    W = {}
    for s in range(int(a), int(b), 60 * DAY):  # asked in pieces, a whole year at once is too much for one answer
        for r, R in shapes(web(IEM + 'watchwarn.py', wait=100, accept='shapefile', sts=iso(s), ets=iso(min(b, s + 60 * DAY)), limit1='yes', limitps='yes', phenomena='FF,TO', significance='W,W')):
            if r['GTYPE'] != 'P' or not R: continue
            k = (r['WFO'], r['PHENOM'], r['ETN'], r['ISSUED'][:4]); x = [p for q in R for p in q]; lo, la = sum(p[0] for p in x) / len(x), sum(p[1] for p in x) / len(x); w = W.get(k)
            lv = 2 if r.get('EMERGENC') in ('T', 'True', 'Y', '1') or r.get('DAMAGTAG') == 'CATASTROPHIC' else 1 if r.get('DAMAGTAG') == 'CONSIDERABLE' else 0
            if w: w['lv'] = max(w['lv'], lv); w['b'] = max(w['b'], when(r['EXPIRED'])); continue
            W[k] = dict(p=r['PHENOM'], a=when(r['ISSUED']), b=when(r['EXPIRED']), lv=lv, lat=la, lon=lo, s=state(lo, la))
    return [w for w in W.values() if w['s']]


def risk(a, b):
    """The areas with the highest flood risk of the day, each with the hours it was valid."""
    out = []
    for s in range(int(a - DAY), int(b), 90 * DAY):
        for r, R in shapes(web(IEM + 'spc_outlooks.py', wait=100, sts=iso(s), ets=iso(min(b + DAY, s + 90 * DAY)), type='E', d=1)):
            if r.get('THRESHOL', r.get('THRESHOLD')) == 'HIGH': out.append((when(r['ISSUE']), when(r['EXPIRE']), R, r))
    return out


def floods(since, t, old=()):
    W = warnings(since - 3 * DAY, t); H = risk(since - 3 * DAY, t); E = []; FF = sorted((w for w in W if w['p'] == 'FF'), key=lambda w: w['a'])
    for w in FF: w['hi'] = any(a <= w['a'] < b and inside(R, w['lon'], w['lat']) for a, b, R, _ in H); w['on'] = w['lv'] == 2 or w['hi']
    for s in sorted({w['s'] for w in FF if w['on']}):  # state by state: runs of warnings with no day without one
        run = []
        for w in [w for w in FF if w['s'] == s] + [None]:
            if run and (not w or w['a'] - max(q['b'] for q in run) > DAY):
                on = [q for q in run if q['on']]
                if on:  # a long wet spell counts from a day and a half before its worst part to a day and a half after it
                    a, b = on[0]['a'] - 1.5 * DAY, max(q['b'] for q in on) + 1.5 * DAY; E.append(dict(S=[s], run=[q for q in run if q['a'] >= a and q['b'] <= max(b, on[-1]['b'])]))
                run = []
            if w: run.append(w)
    for e in E: e['a'] = min(w['a'] for w in e['run']); e['b'] = max(w['b'] for w in e['run']); on = [w for w in e['run'] if w['on']]; e['at'] = (sum(w['lat'] for w in on) / len(on), sum(w['lon'] for w in on) / len(on)); e['on'] = (on[0]['a'], on[-1]['b'])
    E.sort(key=lambda e: e['a']); J = []
    for e in E:  # neighbours at the same time are one event
        j = next((j for j in J if min(km(e['at'], q['at']) for q in j) < 700 and any(e['on'][0] <= q['on'][1] + DAY / 2 and q['on'][0] <= e['on'][1] + DAY / 2 for q in j)), None)
        if j: j.append(e)
        else: J.append([e])
    out = []
    for j in J:
        R = [w for e in j for w in e['run']]; a = min(w['a'] for w in R); b = max(w['b'] for w in R); on = [w for w in R if w['on']]; L = [s for s, _ in collections.Counter(w['s'] for w in on).most_common()]
        if b < since: continue
        la, lo = (sum(w[k] for w in on) / len(on) for k in ('lat', 'lon')); tor = sum(w['p'] == 'TO' and w['s'] in L and a <= w['a'] <= b for w in W)
        o = next((o for o in old if o['kind'] == 'FL' and o.get('us') and o['a'] <= b and o['b'] >= a and set(o['land'][:3]) & {NAMES[s] for s in L}), None)
        e = dict(id=o['id'] if o else f'FF-US-{a}', kind='FL', us=1, src='nws', name=' and '.join(NAMES[s] for s in L[:2]), land=[NAMES[s] for s in L], a=a, b=min(b, int(t)), at=on[len(on) // 2]['a'], lat=round(la, 1), lon=round(lo, 1), n=len(R), big=sum(w['lv'] > 0 for w in R), em=sum(w['lv'] == 2 for w in R))
        if o and o['a'] < a: e['a'] = o['a']; e.update({k: max(e[k], o.get(k, 0)) for k in ('n', 'big', 'em')})  # a long one that began before the days read again
        if tor: e['tor'] = tor
        if any(w['hi'] for w in on): e['top'] = 1
        if b > t - DAY / 4: e['live'] = True
        out.append(e)
    return out


if __name__ == '__main__':
    import sys; t = time.time(); d0 = D.datetime.strptime(sys.argv[1], '%Y-%m-%d').replace(tzinfo=UTC).timestamp() if len(sys.argv) > 1 else t - 9 * DAY
    for e in floods(d0, t): print(iso(e['a'])[5:13], iso(e['b'])[5:13], e)
