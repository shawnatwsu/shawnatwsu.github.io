"""Looks for big storms, follows them, and makes or refreshes their satellite clips. The robot on GitHub runs this every six hours.

What counts as big, always by the same rules:
  cyclones   every tropical cyclone GDACS rated Orange or Red, and every one that reached Category 4 (113 knots) even if it stayed at sea
  Atlantic   every hurricane, and every named storm that crossed a coast with winds of 34 knots or more
  floods     every flood GDACS rated Red; in the United States every flash flood emergency, and flash flood warnings inside the highest flood risk of the day (flash.py)
  tornadoes  days in the United States with 30 or more surveyed tornadoes, one rated EF4 or EF5, three or more people killed, or 20 or more injured (twisters.py)
  heat       a week with highs far above normal over an area at least the size of Alaska, or California where it reached 104 F (heat.py)
  cold       a week with lows far below normal over an area at least the size of Alaska, or California where it doesn't normally freeze (heat.py)
  ocean      the El Nino region of the Pacific and the rest of the sea, week by week, and the forecast (ocean.py)
  land       a wind, rain or snow storm, or a cold wave, with warnings of the highest level in two neighbouring states or countries, or severe ones in six (alarms.py)
  history    a few storms of earlier years, picked by hand (history.py)
  deep lows  storms outside the tropics at 960 mb or lower on the West Coast's side of the Pacific, 945 mb or lower elsewhere north of the tropics (lows.mjs)
Next to that list, now.json has a ping for every place with severe or extreme official warnings at this moment (alarms.py), and gauges.json what the
gauges in those places say (gauges.py).
Tracks, winds and pressures of cyclones are the US agencies' numbers in NOAA's IBTrACS. Positions newer than that come from GDACS, without a wind.

Run: python watch.py <folder> [--since 2026-01-01] [--lows 2026-12-20] [--minutes 45] [--only name,name]
<folder> ends up with storms.json and the clips. Whatever doesn't fit in the time is picked up by the next run.
A storm whose clip fails is tried again on every run, and after three failures once a day, until it works."""
import argparse, csv, datetime as D, io, json, math, os, pathlib, re, subprocess, time
import alarms, clips, flash, gauges, heat, little, ocean, twisters

HERE = pathlib.Path(__file__).resolve().parent; DAY = 86400; UTC = D.timezone.utc; NOW = time.time(); LIMIT = 450e6
IB = 'https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/ibtracs.last3years.list.v04r01.csv'
GD = 'https://www.gdacs.org/gdacsapi/api/'
utc = lambda s: int(D.datetime.fromisoformat(s.replace(' ', 'T')).replace(tzinfo=UTC).timestamp())
say = lambda t: D.datetime.fromtimestamp(t, UTC).strftime('%d %b %H:%M')
num = lambda v: float(v) if v and v.strip() else None
turn = lambda a, b: (a - b + 540) % 360 - 180


def gdacs(kind, level, since):
    """GDACS gives at most 100 events an answer, so long spans are asked in pieces."""
    out = {}; a = since
    while a < NOW:
        b = min(NOW + DAY, a + 60 * DAY); q = web(GD + 'events/geteventlist/SEARCH', eventlist=kind, fromDate=D.date.fromtimestamp(a).isoformat(), toDate=D.date.fromtimestamp(b).isoformat(), alertlevel=level)
        for f in (json.loads(q)['features'] if q else []):
            p = f['properties']; k = p['eventid']
            if k not in out or p['episodeid'] > out[k]['properties']['episodeid']: out[k] = f
        a = b
    return list(out.values())


web = clips.web


def besttracks(since):
    """The end of NOAA's best-track list. It is long and sorted by time, so only the last part is read."""
    head = web(IB, (0, 5000)).decode().split('\n')[0]; size = int(web(IB, (0, 10), full=True).headers['Content-Range'].split('/')[1])
    text = web(IB, (max(0, size - (3200000 if NOW - since > 60 * DAY else 900000)), size - 1)).decode('utf8', 'ignore').split('\n', 1)[1]; S = {}
    for r in csv.DictReader(io.StringIO(head + '\n' + text)):
        if r['ISO_TIME'][:4].isdigit() and utc(r['ISO_TIME']) > since - 20 * DAY: S.setdefault(r['SID'], []).append(r)
    return S


def points(R):
    T = []
    for r in R:
        t = utc(r['ISO_TIME'])
        if t % 21600 or 'spur' in r['TRACK_TYPE']: continue
        T.append([t, round(float(r['LAT']), 1), round(turn(float(r['LON']), 0), 1), num(r['USA_WIND']), num(r['USA_PRES']) or num(r['WMO_PRES'])])
    return T


def basin(R):
    """The ocean a storm was in when it was strongest: NA, EP, WP, NI, SI, SP or SA."""
    return max(R, key=lambda r: num(r['USA_WIND']) or 0)['BASIN']


def ashore(R):
    return any(num(r['DIST2LAND']) == 0 and (num(r['USA_WIND']) or 0) >= 34 for r in R)


def gdacs_path(e):
    q = web(GD + 'polygons/getgeometry', eventtype='TC', eventid=e['id'], episodeid=e['ep'])
    if not q: return []
    y = D.datetime.fromtimestamp(e['a'], UTC).year; P = []
    for f in json.loads(q)['features']:
        c = f['properties'].get('Class') or ''; m = re.search(r'(\d+)/(\d+) (\d+):(\d+)', f['properties'].get('polygonlabel') or '')
        if not c.startswith('Point_Polygon_Point_') or not m: continue
        d, mo, h, mi = map(int, m.groups()); t = D.datetime(y, mo, d, h, mi, tzinfo=UTC).timestamp()
        if t < e['a'] - 30 * DAY: t = D.datetime(y + 1, mo, d, h, mi, tzinfo=UTC).timestamp()
        x0, y0, x1, y1 = f['bbox']; P.append([int(t), round((y0 + y1) / 2, 1), round((x0 + x1) / 2, 1), None, None])
    return [p for p in sorted(P) if p[0] <= NOW]


def cyclones(since, old=()):
    F = gdacs('TC', 'Orange;Red', since)
    S = besttracks(since); out = []; used = {o['sid'] for o in old if o.get('sid') and str(o['id']) != o['sid']}  # storms GDACS already named in an earlier run
    for f in F:
        p = f['properties']; nm = re.sub(r'-\d+$', '', p['eventname']).upper(); a, b = utc(p['fromdate']), utc(p['todate']); lon, lat = f['geometry']['coordinates']
        e = dict(id=p['eventid'], ep=p['episodeid'], name=nm.capitalize(), kind='TC', level=p['alertlevel'], a=a, b=b, land=[c['countryname'] for c in p.get('affectedcountries') or [] if c.get('countryname')])
        near = [(sid, R) for sid, R in S.items() if utc(R[-1]['ISO_TIME']) > a - DAY and utc(R[0]['ISO_TIME']) < b + DAY]
        mine = [(sid, R) for sid, R in near if nm in {n for r in R for n in r['NAME'].split(':')}]  # a storm that faded and came back can have two entries
        if not mine:
            end = lambda R: min(R, key=lambda r: abs(utc(r['ISO_TIME']) - b)); far = lambda q: math.hypot(turn(float(end(q[1])['LON']), lon), float(end(q[1])['LAT']) - lat); mine = [q for q in sorted(near, key=far)[:1] if far(q) < 2]
        used |= {sid for sid, _ in mine}; T = sorted({q[0]: q for _, R in mine for q in points(R)}.values())
        live = NOW - b < DAY
        if live or not T:
            try: T += [q for q in gdacs_path(e) if not T or q[0] > T[-1][0] + 9000]
            except Exception as x: print('  no GDACS path', nm, x)
        if len(T) < 2: print('  no track yet for', nm); continue
        W = [q for q in T if q[3]]; M = [q for q in T if q[4]]; pk = max(W, key=lambda q: q[3]) if W else None
        e.update(a=T[0][0], b=T[-1][0], kt=pk[3] if pk else round((p.get('severitydata') or {}).get('severity', 0) / 1.852) or None, track=T)
        if pk: e['at'] = pk[0]
        if M: e['mb'] = min(q[4] for q in M)
        if mine: e['sid'] = mine[0][0]; e['sea'] = basin(mine[0][1])
        if live: e['live'] = True
        out.append(e)
    for sid, R in S.items():  # the strongest ones that stayed out at sea, and the Atlantic ones
        T = points(R); W = [q for q in T if q[3]]; nm = R[-1]['NAME'].split(':')[-1]
        if sid in used or not W or T[-1][0] < since or nm in ('UNNAMED', 'NOT_NAMED'): continue
        if max(q[3] for q in W) < (64 if basin(R) == 'NA' else 113) and not (basin(R) == 'NA' and ashore(R)): continue
        pk = max(W, key=lambda q: q[3]); M = [q[4] for q in T if q[4]]; out.append(dict(id=sid, name=nm.capitalize(), kind='TC', land=[], sid=sid, sea=basin(R), a=T[0][0], b=T[-1][0], kt=pk[3], at=pk[0], track=T, **({'mb': min(M)} if M else {}), **({'live': True} if NOW - T[-1][0] < DAY else {})))
    return out


def floods(since):
    out = []
    for f in gdacs('FL', 'Red', since):
        p = f['properties']; lon, lat = f['geometry']['coordinates']; L = [c['countryname'] for c in p.get('affectedcountries') or [] if c.get('countryname')]
        out.append(dict(id=p['eventid'], ep=p['episodeid'], name=L[0] if L else p['country'], kind='FL', level=p['alertlevel'], a=utc(p['fromdate']), b=utc(p['todate']), lon=round(lon, 2), lat=round(lat, 2), land=L, **({'live': True} if NOW - utc(p['todate']) < 2 * DAY else {})))
    return out


def sea(la, lo):
    if la >= 52 and -160 <= lo <= -130: return 'Gulf of Alaska'
    if la >= 53 and (lo > 162 or lo < -160): return 'Bering Sea'
    if lo > 120 or lo < -100: return 'North Pacific'
    return 'Norwegian Sea' if la > 62 and -12 < lo < 25 else 'North Atlantic'


def deeplows(since, old):
    r = subprocess.run(['node', str(HERE / 'lows.mjs'), str(int(since)), str(int(NOW))], capture_output=True, text=True, timeout=600)
    if r.returncode: raise RuntimeError(r.stderr[-300:])
    J = json.loads(r.stdout); out = []
    for T in J['storms']:
        for o in old:  # the same storm, seen again by a later run
            if o['kind'] != 'LOW': continue
            P = {q[0]: q for q in o['track']}; same = [q for q in T if q[0] in P and math.hypot(q[1] - P[q[0]][1], turn(q[2], P[q[0]][2]) * math.cos(math.radians(q[1]))) < 4]
            if len(same) >= 2: T = sorted({**P, **{q[0]: q for q in T}}.values()); key = o['id']; break
        else: key = None
        m = min(T, key=lambda q: q[4]); w = max(T, key=lambda q: q[3] or 0)
        while len(T) > 5 and T[-1][4] > 992 and T[-1][0] > m[0]: T = T[:-1]
        e = dict(id=key or 'low-' + D.datetime.fromtimestamp(m[0], UTC).strftime('%Y%m%d%H'), name=sea(m[1], m[2]) + ' storm', kind='LOW', src='gfs', a=T[0][0], b=T[-1][0], kt=w[3], at=m[0], mb=m[4], land=[], track=T)
        if T[-1][0] >= J['last'] and T[-1][4] <= 975: e['live'] = True
        out.append(e)
    return out


def window(e):
    """The days a clip shows: up to five and a half, around the storm's peak, or up to now while it is still going."""
    if e['kind'] == 'FL' and not e.get('us'): a, b = e['a'] - DAY, min(e['b'], e['a'] + 4 * DAY)
    elif e['kind'] in ('WX', 'CW') or e.get('us'):  # with the half day before it, at least two days long
        b = NOW if e.get('live') else e['b'] + DAY / 2; a = min(e['a'] - DAY / 2, b - 2 * DAY)
        if b - a > 5.5 * DAY: a, b = (b - 5.5 * DAY, b) if e.get('live') else ((a + b) / 2 - 2.75 * DAY, (a + b) / 2 + 2.75 * DAY)
    elif e.get('live'): b = NOW; a = max(e['a'], b - 5.5 * DAY)
    else:
        mid = e.get('at') or (e['a'] + e['b']) / 2; k = 2.5 if e['kind'] == 'LOW' else 3; a, b = max(e['a'], mid - k * DAY), min(e['b'], mid + 2.5 * DAY)
        if e['kind'] == 'LOW': a, b = a - DAY / 4, b + DAY / 4
    b = min(b, NOW - 2700); return a, max(b, a + DAY / 2)


def frame_box(e, a, b):
    """The part of the map a clip shows: the storm's path in those days, with room around it."""
    if e['kind'] in ('WX', 'CW'): return e['box'], [(e['lat'], e['lon'])]
    if e['kind'] == 'FL': P = [(e['lat'], e['lon'])]
    else: P = [(q[1], q[2]) for q in e['track'] if a - 21600 <= q[0] <= b + 21600] or [(e['track'][-1][1], e['track'][-1][2])]
    x0 = P[len(P) // 2][1]; X = [x0 + turn(p[1], x0) for p in P]; Y = [p[0] for p in P]; mx, my = (18, 9) if e['kind'] == 'LOW' else (13, 9)
    x = [min(X) - mx, max(X) + mx]; y = [min(Y) - my, max(Y) + my]
    for v, most in ((x, 58), (y, 34)):  # a very long path is cut to what the middle of it needs
        if v[1] - v[0] > most: c = (v[0] + v[1]) / 2; v[:] = [c - most / 2, c + most / 2]
    y = [max(-72, y[0]), min(72, y[1])]; return [round(x[0]), round(y[0]), round(x[1]), round(y[1])], P


def stale(e, a, b, box):
    c = e.get('clip')
    if not c: return True
    end = c['t0'] + (c['n'] - 1) * c['step']; return b - end > 9 * 3600 or c['t0'] - a > 9 * 3600 or a - c['t0'] > 1.5 * DAY and not e.get('live')


def main():
    import history  # reads this file too, so not at the top
    ap = argparse.ArgumentParser(); ap.add_argument('folder'); ap.add_argument('--since'); ap.add_argument('--lows'); ap.add_argument('--minutes', type=float, default=45); ap.add_argument('--only', default=''); o = ap.parse_args()
    out = pathlib.Path(o.folder); out.mkdir(parents=True, exist_ok=True); J = out / 'storms.json'; have = json.loads(J.read_text('utf8')) if J.exists() else {}; every = have.get('storms', []); old = [e for e in every if not e.get('past')]; at = lambda s, d: utc(s) if s else NOW - d * DAY
    before = json.loads(json.dumps(every)); S = {str(e['id']): e for e in every}; bad = 0
    def tornadoes(since):  # surveys get corrected, so the days read again replace the old ones
        new = twisters.outbreaks(out, since)
        for k in [k for k, e in S.items() if e['kind'] == 'TO' and not e.get('past') and (e.get('year') or e['a'] >= since // DAY * DAY)]: del S[k]
        return new

    def hot(since):
        new, have['heat'] = heat.waves(out, since, old, have.get('heat')); return new

    def cold(since):  # the first time, back to New Year's Day
        first = not any(e['kind'] == 'CS' for e in old); new, have['cold'] = heat.waves(out, min(since, utc('2026-01-01')) if first else since, old, None if first else have.get('cold'), heat.COLD, list(S.values())); return new

    pings = out / 'now.json'; was = pings.read_text('utf8') if pings.exists() else ''
    def land():
        """The first time, the United States are read back to New Year's Day. Other countries are only known from the day this began."""
        W = alarms.now(out, NOW)[1]; mine = [e for e in old if e['kind'] in ('WX', 'CW')]; new = alarms.storms(at(o.since, 9) if any(e.get('us') for e in mine) else min(utc('2026-01-01'), NOW - 9 * DAY), NOW, W, mine); ids = {e['id'] for e in new}
        for e in mine:
            if e['id'] in ids or W is None and not e.get('us'): continue
            if e['b'] == e['a']: del S[str(e['id'])]  # seen in one check only
            else: S[str(e['id'])].pop('live', None)
        return new

    flood = lambda: flash.floods(at(o.since, 9) if any(e['kind'] == 'FL' and e.get('us') for e in old) else min(utc('2026-01-01'), NOW - 9 * DAY), NOW, old)  # the first time, back to New Year's Day of 2026
    for find in (land, flood, lambda: cyclones(at(o.since, 21), old), lambda: floods(at(o.since, 21)), lambda: deeplows(at(o.lows, 9), old), lambda: tornadoes(at(o.since, 200)), lambda: hot(at(o.since, 45)), lambda: cold(at(o.since, 45))):
        try:
            for e in find():
                k = str(e['id']); S[k] = {**e, **{q: v for q, v in S.get(k, {}).items() if q in ('clip', 'miss', 'again', 't')}}
        except Exception as x: bad += 1; print('  one source did not answer:', type(x).__name__, str(x)[:200])
    if bad == 8: raise SystemExit('nothing answered; the last list stays up')
    try: gauges.save(out, json.loads(pings.read_text('utf8'))['L'], time.time())
    except Exception as x: print('  no new gauge readings:', type(x).__name__, str(x)[:200])
    history.merge(S, out); sea_new = False
    try: sea_new = ocean.make(out)
    except Exception as x: print('  no new ocean maps:', type(x).__name__, str(x)[:200])
    twin = {e['sid']: str(e['id']) for e in S.values() if e.get('sid') and str(e['id']) != e['sid']}  # one that GDACS picked up later keeps its clip
    for sid, k in twin.items():
        if sid in S:
            c = S.pop(sid).get('clip')
            if c: S[k].setdefault('clip', c)
    for e in S.values():
        if e.get('live') and NOW - e['b'] > (4.5 if e['kind'] in ('HW', 'CS') else 1.5) * DAY: del e['live']  # temperature maps come out two or three days late

    def save(): J.write_text(json.dumps(dict(heat=have.get('heat'), cold=have.get('cold'), sea=have.get('sea'), made=D.datetime.now(UTC).isoformat()[:16] + 'Z', storms=sorted(S.values(), key=lambda e: e['a'])), separators=(',', ':')), 'utf8')
    def tell(new):  # the workflow only publishes when something changed; said after every clip, so a run that is cut short still counts
        if os.environ.get('GITHUB_OUTPUT'): open(os.environ['GITHUB_OUTPUT'], 'a').write('changed=' + ('true' if new else 'false') + '\n')
    fresh = pings.exists() and pings.read_text('utf8') != was; save(); tell(sea_new or fresh); print(len(S), 'events,', sum(bool(e.get('live')) for e in S.values()), 'going on now')
    for e in sorted(S.values(), key=lambda e: (not e.get('live'), bool(e.get('past')), -(e.get('kt') or 0))):
        if o.only and e['name'].lower() not in o.only.lower().split(','): continue
        if e['kind'] in ('TO', 'HW', 'CS'): continue  # shown without a satellite clip
        a, b = window(e); box, P = frame_box(e, a, b)
        if not stale(e, a, b, box) or NOW < e.get('again', 0): continue
        if time.time() - NOW > o.minutes * 60: print('out of time; the rest waits for the next run'); break
        name = re.sub(r'[^a-z0-9]+', '-', f"{e['name']}-{D.datetime.fromtimestamp(e['a'], UTC):%Y%m%d}".lower()); print(e['name'], say(a), 'to', say(b), box, flush=True)
        try: e['clip'] = {**clips.clip(name, box, a, b, P, str(out)), 'f': name, 'v': int(NOW // 60)}; e.pop('miss', None); e.pop('again', None); save(); tell(True)
        except Exception as x: e['miss'] = e.get('miss', 0) + 1; e['again'] = int(NOW + (.9 * DAY if e['miss'] > 2 else 0)); print('  no clip:', type(x).__name__, str(x)[:200])
    keep = {e['clip']['f'] for e in S.values() if e.get('clip')}
    for f in [*out.glob('heat-*.png'), *out.glob('cold-*.png')]:
        if f.stem not in {e.get('pic') for e in S.values()}: f.unlink()
    for f in out.glob('*.mp4'):  # clips nobody points to any more
        if re.sub(r'(-s)?\.mp4$', '', f.name) not in keep: f.unlink()
    for e in sorted((e for e in S.values() if e.get('clip')), key=lambda e: (bool(e.get('past')), e['a'])):  # the free host has room for about a gigabyte; the oldest storms of the list then keep only their small clip, the ones that made history last
        if sum(f.stat().st_size for f in out.glob('*.mp4')) < LIMIT: break
        (out / (e['clip']['f'] + '.mp4')).unlink(missing_ok=True); e['clip']['small'] = True
    try: have['sea'] = little.make(list(S.values()), out, {**{str(e['id']): e.get('t') for e in before}, 'ocean': have.get('sea')})  # the small moving pictures that ride above the train
    except Exception as x: print('  no little pictures:', type(x).__name__, str(x)[:200])
    save(); print('done,', round(sum(f.stat().st_size for f in out.glob('*.mp4')) / 1e6), 'MB of clips,', round((time.time() - NOW) / 60, 1), 'minutes')
    same = lambda L: json.dumps(sorted(L, key=lambda e: str(e['id'])), sort_keys=True)
    tell(sea_new or fresh or same(before) != same(list(S.values()))); left = [e['name'] for e in S.values() if e['kind'] not in ('TO', 'HW', 'CS') and not e.get('clip')]; print('every storm and flood has its clip' if not left else f'{len(left)} still without a clip: ' + ', '.join(left))


if __name__ == '__main__': main()
