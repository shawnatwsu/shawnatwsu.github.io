"""Official weather warnings, all over the world. watch.py calls this every six hours.

Two things come out of it:
  now     a ping for every country (in the United States: every state) whose own weather service has severe or extreme warnings out right now, and for every
          drought, flood and wildfire GDACS rates Orange or Red. Saved as now.json
  storms  a wind, rain or snow storm, or a cold wave, joins the list when two neighbouring states or countries have warnings of the highest level out at the
          same time, or six have severe ones. In the United States it has to last through two six-hourly checks

Where it is read:
  world   the World Meteorological Organization's Severe Weather Information Centre, one list of what the weather services themselves send out. It says which
          country and which places by name, not where they are on a map, so a ping sits in the middle of its country. "Free for re-use", with the services named
  India   its National Disaster Management Authority, which that list leaves out
  US now  the National Weather Service
  US past the Iowa State University archive of the Weather Service's warnings, so the dates of a storm are exact even between two runs"""
import collections, concurrent.futures as F, csv, datetime as D, html, io, json, math, pathlib, re, subprocess, time
from clips import web
from twisters import NAMES, SHAPES

HERE = pathlib.Path(__file__).resolve().parent; DAY = 86400; UTC = D.timezone.utc; H6 = 21600
WMO = 'https://severeweather.wmo.int/json/'; NDMA = 'https://sachet.ndma.gov.in/cap_public_website/'; NWS = 'https://api.weather.gov/alerts/active'
IEM = 'https://mesonet.agron.iastate.edu/cgi-bin/request/gis/watchwarn.py'; GD = 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH'
"""What each warning is about, in the languages the list comes in. The first line that fits counts."""
KINDS = [(k, re.compile(v, re.I)) for k, v in dict(
    no='stampede|festival|earthquake|tsunami|volcan|\\btest\\b|tornado|hurricane warning|hurricane watch|typhoon|tropical|ciclon|cyclon', avalanche='avalanch|avalancha|aludes', slide='landslide|mudslide|deslizamiento|debris', fire='fire|incendio|incêndio|red flag',
    dust='dust|sand|polvo', fog='fog|haze|niebla|nevoeiro|brouillard|nebbia|neblina', heat='heat|high temp|calor|chaleur|calore|temperaturas máximas', cold='cold|low temp|frost|freeze (warn|watch)|frío|frio|froid|heladas|bajas temp|temperaturas mínimas|wind chill|ground frost',
    snow='snow|blizzard|\\bice\\b|icing|freezing rain|winter|nieve|neve|neige|verglas|nevada|glaze|sleet', coast='coast|surf|wave|surge|coste|marejad|swell|high sea|lakeshore|agitação', thunder='thunder|lightning|hail|tormenta|trovoada|orage|granizo|rayos|convecti',
    rain='rain|flood|lluvia|chuva|pluie|precipit|inunda|inond|hydro|crecida|torrential', wind='wind|gale|gust|storm|monsoon signal|viento|vento|zonda|squall').items()]
STORM = {'wind', 'snow', 'rain', 'thunder', 'coast'}; WIDE = {'ru', 'cn', 'ca', 'br', 'au', 'in', 'kz', 'ar', 'us'}  # so big that the middle of the country says nothing about where a storm is: they get a ping, but no storm of their own from this list
MOVED = {'ba': (43.9, 17.7), 'ir': (32.4, 53.7)}  # the source list has these two in the wrong place
kind = lambda e: next((k for k, r in KINDS if r.search(e)), None)
stamp = lambda s: D.datetime.fromisoformat(s.strip().replace(' ', 'T').replace('Z', '+00:00'))
sec = lambda s: int((lambda d: d if d.tzinfo else d.replace(tzinfo=UTC))(stamp(s)).timestamp())
km = lambda p, q: 6371 * math.acos(max(-1, min(1, math.sin(math.radians(p[0])) * math.sin(math.radians(q[0])) + math.cos(math.radians(p[0])) * math.cos(math.radians(q[0])) * math.cos(math.radians(p[1] - q[1])))))


def middle(R):
    """The middle of a state's largest piece: latitude, longitude."""
    def part(r): c = [(x0 * y1 - x1 * y0, x0 + x1, y0 + y1) for (x0, y0), (x1, y1) in zip(r, r[1:] + r[:1])]; a = sum(q[0] for q in c); return abs(a), sum(q[0] * q[2] for q in c) / (3 * a), sum(q[0] * q[1] for q in c) / (3 * a)
    return max(part(r) for r in R if len(r) > 3)[1:]


MID = {k: tuple(round(v, 2) for v in middle(R)) for k, R in SHAPES.items() if R and k in NAMES}


# ---------- right now ----------
def world(t):
    """{country code: ping} from the World Meteorological Organization's list."""
    src = {s['source']['sourceId']: s['source'] for s in json.loads(web(WMO + 'sources.json'))['sources']}; J = json.loads(web(WMO + 'wmo_all.json')); C = {}
    if t - sec(J['lastUpdated']) > DAY: raise RuntimeError('the world list is from ' + J['lastUpdated'])
    for i in J['items']:
        s = src.get((i.get('url') or i.get('capURL') or '').split('/')[0]); k = kind(i['event'])
        if not s or s['authorityCountry'] == 'us' or i['s'] < 3 or not i.get('expires') or sec(i['expires']) < t or k in (None, 'no') or re.search(r'\bwatch\b', i['event'], re.I) or s['sourceId'].startswith('no-met') and i['event'] == 'Icing': continue  # a watch says what may come; Norway's icing is about ships at sea
        nm = re.sub(r'\s*\(.*?\)|,.*', '', s['countryName']).strip(); nm = {'Russian Federation': 'Russia', 'Republic of Korea': 'South Korea', 'Viet Nam': 'Vietnam', 'United Kingdom of Great Britain and Northern Ireland': 'United Kingdom'}.get(nm, nm)
        la, lo = MOVED.get(s['authorityCountry']) or map(float, s['latlng'].split(','))
        c = C.setdefault(s['authorityCountry'], dict(id='AL-' + s['authorityCountry'], kind='AL', name=nm, lat=round(la, 2), lon=round(lo, 2), by=s['byLanguage'][0]['name'].split(':', 1)[-1].strip(), url=s['metLink'] if re.match(r'https?://[\w.-]+', s.get('metLink') or '') else 'https://severeweather.wmo.int/', K={}))
        put(c, k, i['s'], re.sub(r'\s+', ' ', i['areaDesc']).strip() or i['id'], sec(i['sent']), sec(i['expires']))
    return C


def put(c, k, lv, where, a, b): q = c['K'].setdefault(k, [0, set()]); q[0] = max(q[0], lv); q[1].add(where); c['a'] = min(a, c.get('a', a)); c['b'] = max(b, c.get('b', b))


def india(t):
    I = list(dict.fromkeys(re.findall(r'identifier=(\d+)', web(NDMA + 'rss/rss_india.xml').decode('utf8', 'ignore'))))[:120]; c = dict(id='AL-in', kind='AL', name='India', lat=22.0, lon=79.0, by='National Disaster Management Authority, India', url='https://sachet.ndma.gov.in/', K={})
    def one(i):
        try: return web(NDMA + 'FetchXMLFile', identifier=i, tries=2, wait=20).decode('utf8', 'ignore')
        except Exception: return ''
    with F.ThreadPoolExecutor(5) as ex: G = list(ex.map(one, I))
    if sum(not s for s in G) > len(G) / 2: raise RuntimeError('India: most files did not open')
    for s in G:
        g = lambda k: html.unescape((re.findall(rf'<(?:cap:)?{k}>([^<]*)', s) or [''])[0]).strip(); lv = {'Severe': 3, 'Extreme': 4}.get(g('severity')); k = kind(g('event'))
        if lv and g('status') == 'Actual' and g('msgType') != 'Cancel' and k not in (None, 'no') and g('expires') and t < sec(g('expires')) < t + 10 * DAY and sec(g('onset') or g('sent')) < t + DAY: put(c, k, lv, g('areaDesc'), sec(g('sent')), sec(g('expires')))
    return {'in': c} if c['K'] else {}


def states(t):
    """The same for each of the United States. Watches are left out: they say what may come, not what is there."""
    C = {}
    for f in json.loads(web(NWS, status='actual', severity='Extreme,Severe'))['features']:
        p = f['properties']; k = kind(p['event']); b = sec(p.get('ends') or p['expires'])
        if 'Watch' in p['event'] or k in (None, 'no') or b < t or p.get('messageType') == 'Cancel': continue
        for u in p.get('geocode', {}).get('UGC') or []:
            s = u[:2]
            if s in MID: put(C.setdefault(s, dict(id='AL-us-' + s, kind='AL', name=NAMES[s], lat=MID[s][0], lon=MID[s][1], by='National Weather Service', url='https://www.weather.gov/', K={})), k, {'Extreme': 4}.get(p['severity'], 3), u, sec(p['sent']), b)
    return C


def disasters(t):
    out = []; d = lambda s: D.datetime.fromtimestamp(s, UTC).strftime('%Y-%m-%d')
    for f in json.loads(web(GD, eventlist='FL;DR;WF', fromDate=d(t - 5 * DAY), toDate=d(t + DAY), alertlevel='Orange;Red') or '{"features":[]}')['features']:
        p = f['properties']; k = p['eventtype']; b = sec(p['todate']); L = [c['countryname'] for c in p.get('affectedcountries') or [] if c.get('countryname')]
        if t - b > {'DR': 12, 'FL': 2, 'WF': 2}[k] * DAY: continue
        out.append(dict(id=f"AL-{k}{p['eventid']}", kind='AL', name=re.sub(r'-\d{4}$', '', p['eventname']) if k == 'DR' and p.get('eventname') else L[0] if L else p['country'], land=L, lat=round(f['geometry']['coordinates'][1], 2), lon=round(f['geometry']['coordinates'][0], 2), by='GDACS, United Nations and European Commission', url=f"https://www.gdacs.org/report.aspx?eventid={p['eventid']}&episodeid={p['episodeid']}&eventtype={k}",
                        a=sec(p['fromdate']), b=b, lv={'Orange': 3, 'Red': 4}[p['alertlevel']], f=[[{'DR': 'drought', 'FL': 'rain', 'WF': 'fire'}[k], {'Orange': 3, 'Red': 4}[p['alertlevel']], 0]], gd=1))
    return out


def now(out, t):
    """Writes now.json. A source that does not answer keeps nothing of its old pings: an old warning is worse than none. Returns the list and what the world list said."""
    P, miss, W = [], [], None
    for name, f in dict(world=world, India=india, US=states).items():
        try:
            C = f(t); P += C.values()
            if f is world: W = C
        except Exception as x: miss.append(name); print('  no warnings from', name, type(x).__name__, str(x)[:160])
    for c in P: K = c.pop('K'); c['f'] = sorted(([k, lv, len(w)] for k, (lv, w) in K.items()), key=lambda q: (-q[1], -q[2])); c['lv'] = c['f'][0][1]
    try: P += disasters(t)
    except Exception as x: miss.append('GDACS'); print('  no disasters from GDACS', type(x).__name__, str(x)[:160])
    if len(miss) < 4: (pathlib.Path(out) / 'now.json').write_text(json.dumps(dict(made=D.datetime.fromtimestamp(t, UTC).isoformat()[:16] + 'Z', miss=miss, L=P), ensure_ascii=False, separators=(',', ':')), 'utf8')
    print(' ', len(P), 'places with severe warnings right now,', sum(c['lv'] == 4 for c in P), 'at the highest level', '(no answer from ' + ', '.join(miss) + ')' if miss else '', flush=True); return P, W


# ---------- storms and cold waves ----------
def groups(U, reach, at):
    """Neighbours: places joined by steps shorter than `reach` km from middle to middle."""
    left = set(U)
    while left:
        q = [left.pop()]; g = set(q)
        while q:
            x = q.pop()
            for y in [y for y in left if km(at[x], at[y]) < reach]: left.discard(y); g.add(y); q.append(y)
        yield g


TOP = {'BZ', 'IS', 'EW'}; WORDS = dict(BZ='blizzard', IS='ice storm', WS='winter storm', HW='high wind', EW='extreme wind', EC='extreme cold')


def american(since, t):
    """Storms and cold waves of the United States from the archive of warnings, checked every six hours."""
    d = lambda s: D.datetime.fromtimestamp(s, UTC).strftime('%Y-%m-%dT%H:%MZ'); R = []; m = lambda s: int(D.datetime.strptime(s, '%Y-%m-%d %H:%M').replace(tzinfo=UTC).timestamp())
    A = range(int(since - 3 * DAY), int(t), 120 * DAY); seen = set()  # the archive answers at most a year at a time
    for r in (r for x in A for r in csv.DictReader(io.StringIO(web(IEM, accept='csv', sts=d(x), ets=d(min(t, x + 120 * DAY)), limitps='yes', phenomena='BZ,IS,WS,HW,EW,EC', significance='W,W,W,W,W,W').decode('utf8')))):
        s = (r['ugc'] or '')[:2]; key = tuple(r[k] for k in ('wfo', 'phenomena', 'eventid', 'ugc', 'utc_issue', 'utc_expire'))
        if key in seen: continue
        seen.add(key)
        if s in MID and s not in ('AK', 'HI') and r['utc_issue'] and r['utc_expire'] and m(r['utc_expire']) > m(r['utc_issue']): R.append((m(r['utc_issue']), m(r['utc_expire']), s, r['phenomena'], float(r['area2d'] or 0)))
    out = []
    for cold in (False, True):
        Q = [r for r in R if (r[3] == 'EC') == cold]; E = []
        for k in range(math.ceil((since - 3 * DAY) / H6), int(t // H6) + 2):
            s = min(k * H6, int(t)); U = collections.defaultdict(collections.Counter)
            for a, b, w, p, n in Q:
                if a <= s < b: U[w][p] += n
            for g in groups(U, 700, MID):
                if sum(bool(TOP & set(U[w])) for w in g) < 2 and len(g) < 6: continue
                e = next((e for e in E if s - e['b'] <= DAY and any(km(MID[x], MID[y]) < 700 for x in e['last'] for y in g)), None)
                if not e: e = dict(a=s, b=s, S=collections.Counter(), P=collections.Counter(), n=0); E.append(e)
                e['b'] = s; e['last'] = g; e['n'] += 1
                for w in g: e['S'][w] += sum(U[w].values()); e['P'].update(U[w])
        for e in E:
            live = t - e['b'] < H6
            if e['b'] < since or e['b'] == e['a'] and not live: continue
            L = [w for w, _ in e['S'].most_common()]; snow = sum(e['P'][p] for p in ('BZ', 'IS', 'WS')); all_ = sum(e['P'].values())
            out.append(dict(id=f"WX-US-{'c' if cold else 's'}{e['a']}", kind='CW' if cold else 'WX', us=1, name=both([NAMES[w] for w in L]), land=[NAMES[w] for w in L], a=e['a'], b=e['b'], what='cold' if cold else 'winter' if snow > all_ / 4 else 'wind', why_=[WORDS[p] for p, _ in e['P'].most_common()], **spot([(MID[w], e['S'][w]) for w in L]), **({'live': True} if live else {})))
    return out


both = lambda L: L[0] if len(L) == 1 else f'{L[0]} and {L[1]}'


def spot(P):
    """The middle of a storm, weighted by how much of each place was warned, and the box its clip shows."""
    n = sum(w for _, w in P) or 1; la = sum(p[0] * w for p, w in P) / n; lo = sum(p[1] * w for p, w in P) / n; near = [p for p, w in P if w > n * .04 or len(P) < 3] or [p for p, _ in P]
    x = [min(p[1] for p in near) - 8, max(p[1] for p in near) + 8]; y = [min(p[0] for p in near) - 6, max(p[0] for p in near) + 6]
    for v, least, most, c in ((x, 30, 58, lo), (y, 17, 34, la)):
        if v[1] - v[0] > most: v[:] = [c - most / 2, c + most / 2]
        elif v[1] - v[0] < least: m = (v[0] + v[1]) / 2; v[:] = [m - least / 2, m + least / 2]
    return dict(lat=round(la, 1), lon=round(lo, 1), box=[round(x[0]), round(max(-72, y[0])), round(x[1]), round(min(72, y[1]))])


def abroad(W, t, old):
    """The same rule for every other country, from what the world list says at this moment. What an earlier run found goes on while it still fits."""
    out = []
    for what, K in (('storm', STORM), ('cold', {'cold'})):
        U = {}
        for c, p in W.items():
            f = [q for q in p['f'] if q[0] in K]
            if f and c not in WIDE: U[c] = max(q[1] for q in f), f
        at = {c: (W[c]['lat'], W[c]['lon']) for c in U}
        for g in groups(U, 900, at):
            if sum(U[c][0] == 4 for c in g) < 2 and len(g) < 6: continue
            L = sorted(g, key=lambda c: (-U[c][0], -sum(q[2] for q in U[c][1]))); names = [W[c]['name'] for c in L]; q = spot([(at[c], 1) for c in g]); kinds = collections.Counter(k for c in g for k, *_ in U[c][1]); snow = kinds['snow'] > len(g) / 4
            e = next((e for e in old if e['kind'] == ('CW' if what == 'cold' else 'WX') and not e.get('us') and t - e['b'] < 1.2 * DAY and km((e['lat'], e['lon']), (q['lat'], q['lon'])) < 2000), None)
            if e: names = e['land'] + [n for n in names if n not in e['land']]
            a = e['a'] if e else int(t); out.append(dict(id=e['id'] if e else f'WX-{L[0]}-{what[0]}{a}', kind='CW' if what == 'cold' else 'WX', name=e['name'] if e else region(q['lat'], q['lon'], len(g)) or both(names), land=names, a=a, b=int(t), live=True, what='cold' if what == 'cold' else 'winter' if snow else 'storm', why_=[k for k, _ in kinds.most_common()], **(dict(lat=e['lat'], lon=e['lon'], box=e['box']) if e else q)))
    return out


def region(la, lo, n):
    """Six countries or more are called by their part of the world."""
    if n < 6: return None
    return next((nm for a, b, c, d, nm in ((34, -25, 72, 45, 'Europe'), (0, 90, 30, 130, 'Southeast Asia'), (5, 60, 38, 90, 'South Asia'), (12, 35, 42, 62, 'the Middle East'), (-1, -20, 20, 16, 'West Africa'), (-12, 16, 18, 52, 'East Africa'), (-36, 8, -12, 52, 'Southern Africa'), (7, -118, 30, -58, 'Central America and the Caribbean'), (-56, -82, 13, -34, 'South America')) if a <= la <= c and b <= lo <= d), None)


def easter(e):
    """A nor'easter: a low that sat just off the East Coast for at least half of the storm, on NOAA's own maps, while three or more coastal states had warnings out and snow or ice was a good part of it. Gives its lowest pressure, or None."""
    if len({'Maine', 'New Hampshire', 'Massachusetts', 'Rhode Island', 'Connecticut', 'New York', 'New Jersey', 'Delaware', 'Maryland', 'Virginia', 'North Carolina'} & set(e['land'])) < 3 or e['what'] != 'winter': return None
    r = subprocess.run(['node', str(HERE / 'coast.mjs'), str(e['a']), str(e['b'])], capture_output=True, text=True, timeout=240)
    if r.returncode: raise RuntimeError(r.stderr[-200:])
    P = json.loads(r.stdout); on = [q for q in P if q and q[3]]; return min(q[2] for q in on) if len(on) * 2 >= len(P) and on else None


def storms(since, t, W, old):
    """What watch.py adds to its list. A storm that began before the days read again keeps its first day and its name."""
    out = []
    for e in american(since, t):
        o = next((o for o in old if o['kind'] == e['kind'] and o.get('us') and o['a'] <= e['b'] and o['b'] + DAY >= e['a'] and len(set(o['land'][:6]) & set(e['land'])) > 1), None)
        if o:
            e['id'] = o['id']; e['a'] = min(o['a'], e['a'])
            if o.get('b') == e['b']: e.update({k: o[k] for k in ('title', 'mb') if k in o}); out.append(e); continue
        try:
            mb = easter(e)
            if mb: e['title'] = "Nor'easter"; e['mb'] = round(mb)
        except Exception as x: print('  could not look for a low off the East Coast:', str(x)[:160])
        out.append(e)
    return out + (abroad(W, t, old) if W else [])


if __name__ == '__main__':
    t = time.time(); import sys; P, W = now(sys.argv[1] if len(sys.argv) > 1 else '.', t); L = storms(t - 9 * DAY, t, W, [])
    for e in L: print(json.dumps(e, ensure_ascii=False))
