"""Storms that made history: a short list picked by hand, played back with the same tools as this year's.

They were picked for what they were, not by a rule: the reason is in `why`, with the page it comes from.
Running this file reads the official records of the storms in history/picks.json again and writes history/history.json and the heat pictures next to it.
The watcher copies that list into its own on every run, and makes the satellite clips like any other storm's.

Run: python history.py            (only needed after changing picks.json)"""
import csv, datetime as D, io, json, pathlib, re, shutil, sys
import clips, heat, twisters, watch

HERE = pathlib.Path(__file__).resolve().parent / 'history'; UTC = D.timezone.utc; DAY = 86400
ALL = 'https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/ibtracs.since1980.list.v04r01.csv'
SPC = 'https://www.spc.noaa.gov/wcm/data/1950-2025_actual_tornadoes.csv'
at = lambda s: int(D.datetime.fromisoformat(s).replace(tzinfo=UTC).timestamp())
PICKS = json.loads((HERE / 'picks.json').read_text('utf8'))


def tracks(name, day):
    """One storm out of the 145 MB list of best tracks. The list is sorted by date, so the right part is found by halving and only that is read."""
    head = clips.web(ALL, (0, 5000)).decode().split('\n')[0]; size = int(clips.web(ALL, (0, 10), full=True).headers['Content-Range'].split('/')[1]); want = int(D.date.fromisoformat(day).strftime('%Y%j')) - 25
    def sid(o):
        for l in clips.web(ALL, (o, o + 4000)).decode('utf8', 'ignore').split('\n')[1:]:
            if re.match(r'\d{7}[NS]', l): return int(l[:7])
    lo, hi = 0, size
    while hi - lo > 200000:
        m = (lo + hi) // 2
        if sid(m) < want: lo = m
        else: hi = m
    t = clips.web(ALL, (lo, min(size - 1, lo + 2400000))).decode('utf8', 'ignore').split('\n', 1)[1]
    R = [r for r in csv.DictReader(io.StringIO(head + '\n' + t)) if name.upper() in (r['NAME'] or '').split(':') and abs(watch.utc(r['ISO_TIME']) - at(day)) < 30 * DAY]; return R


def final(a, b):
    """The Storm Prediction Center's final list of tornadoes: where each one began and ended, so the paths are straight lines. It gives no wind speed and no end time. Hours are Central Standard Time."""
    T = []
    for r in csv.DictReader(io.StringIO(clips.web(SPC).decode())):
        if r['date'][:4] != p_year(a) or r['tz'] != '3': continue
        t = at(r['date'] + 'T' + r['time']) + 6 * 3600; x0, y0, x1, y1 = (float(r[k]) for k in ('slon', 'slat', 'elon', 'elat'))
        if not a <= t < b: continue
        if not x1 or not y1: x1, y1 = x0, y0
        if abs(x1 - x0) + abs(y1 - y0) < .004: x1 += .004
        q = [round(v * 1000) for v in (x0, y0, x1, y1)]; ef = int(r['mag']); T.append([len(T) + 1, t, t, ef if ef >= 0 else -1, 0, round(float(r['len']), 1), int(float(r['wid'])), int(r['fat']), int(r['inj']), r['st'], [q[0], q[1], q[2] - q[0], q[3] - q[1]]])
    return sorted(T, key=lambda q: q[1])


p_year = lambda t: str(D.datetime.fromtimestamp(t, UTC).year)


def build(p):
    k = p['kind']; e = dict(id='past-' + p['id'], past=True, why=p['why'], src2=p['src'], land=p.get('land', []))
    if k == 'TC':
        R = tracks(p['name'], p['day']); T = watch.points(R); pk = max((q for q in T if q[3]), key=lambda q: q[3]); e |= dict(name=p['name'], kind='TC', sid=R[0]['SID'], sea=watch.basin(R), a=T[0][0], b=T[-1][0], kt=pk[3], at=pk[0], mb=min(q[4] for q in T if q[4]), track=T)
    if k == 'LOW':
        keep, watch.NOW = watch.NOW, at(p['to']); L = watch.deeplows(at(p['from']), []); watch.NOW = keep; q = min(L, key=lambda q: abs(q['at'] - at(p['day']))); e |= {**{z: q[z] for z in ('kind', 'a', 'b', 'kt', 'at', 'mb', 'track')}, 'src': 'gfs', 'name': p['name']}
    if k == 'TO':
        T = final(at(p['from']), at(p['to'])); e |= {**twisters.summary('x', T), 'id': e['id'], 'src': 'spc', 'title': p['name'], **({'box': p['box']} if p.get('box') else {})}; return e, T
    if k == 'HW':
        off = p.get('late', 0); d = D.date.fromisoformat(p['day']) - D.timedelta(off); heat.X = heat.F.ThreadPoolExecutor(6); W = {d: heat.pair(heat.HOT, d, '7day', 70, -60, 4)}; heat.NETS[heat.HOT.net, d] = heat.np.ones((360, 720)); C = heat.spots(heat.HOT, W); la, lo = p['near']  # NOAA keeps no quick list of station counts for older years, so the card leaves that number out
        c = min(C, key=lambda c: abs(heat.math.degrees(heat.math.asin(c[2][2])) - la) + abs(heat.math.degrees(heat.math.atan2(c[2][1], c[2][0])) - lo)); r = heat.math.radians; c = (c[0], c[1], heat.np.array([heat.math.cos(r(la)) * heat.math.cos(r(lo)), heat.math.cos(r(la)) * heat.math.sin(r(lo)), heat.math.sin(r(la))]), *c[3:]); e |= {**heat.pack(heat.HOT, c, HERE, 'past-' + p['id'], d + D.timedelta(9)), 'kind': 'HW', 'src': 'cpc', 'name': p['name'], 'title': p['title']}; del e['stn']
        for k in ('a', 'b', 'at'): e[k] += off * DAY  # NOAA's folders for June 2021 are labeled four days early: they match the airports of Portland, Spokane, Boise and Pasco only when moved four days, to within a degree or two
    return e, None


def merge(S, out):
    """Puts the list into the watcher's own. A clip made earlier is kept."""
    F = HERE / 'history.json'
    if not F.exists(): return
    J = json.loads(F.read_text('utf8')); new = {e['id'] for e in J['storms']}
    for k in [k for k, e in S.items() if e.get('past') and k not in new]: del S[k]
    for e in J['storms']:
        S[e['id']] = {**e, **{q: v for q, v in S.get(e['id'], {}).items() if q in ('clip', 'miss', 'again')}}
        if e.get('pic') and not (out / (e['pic'] + '.png')).exists(): shutil.copy(HERE / (e['pic'] + '.png'), out)
    T = out / 'twisters.json'; W = json.loads(T.read_text('utf8')) if T.exists() else dict(years={})
    if W.get('past') != J['paths']: T.write_text(json.dumps({**W, 'past': J['paths']}, separators=(',', ':')), 'utf8')


if __name__ == '__main__':
    F = HERE / 'history.json'; J = json.loads(F.read_text('utf8')) if F.exists() else dict(storms=[], paths={}); O = {e['id']: e for e in J['storms']}
    for p in PICKS:
        if sys.argv[1:] and p['id'] not in sys.argv[1:]: continue
        e, T = build(p); O[e['id']] = e
        if T: J['paths'][e['id']] = T
        print(e['id'], {k: v for k, v in e.items() if k not in ('track', 'why', 'tops', 'area', 'd')}, flush=True)
    J['storms'] = [O['past-' + p['id']] for p in PICKS if 'past-' + p['id'] in O]; J['paths'] = {k: v for k, v in J['paths'].items() if k in O}; F.write_text(json.dumps(J, separators=(',', ':'), ensure_ascii=False), 'utf8')
