"""What the gauges say in every place that has a warning out. watch.py calls this every six hours, right after alarms.py.

For each of those places gauges.json has the stations with the highest readings: rain and new snow in 24 hours, snow on the ground, gusts, the coldest and warmest
air, and in the United States the rivers that run high. Only measured values, no model.

Where it is read:
  US rain and snow    the climate stations and volunteers' gauges in ACIS, the database of NOAA's Regional Climate Centers. Snow on the ground also from the USDA's SNOTEL
                      stations in the western mountains
  US rivers           the National Weather Service's river gauges
  wind, temperature   airport stations everywhere (NOAA's Aviation Weather Center), and the land stations below
  other countries     what each weather service sends out from its own land stations every few hours ("SYNOP" reports), passed on by the National Weather Service.
                      A few services, Germany's and China's among them, no longer send that kind. There the rain comes from the Climate Prediction Center's daily map of
                      rain gauges, one average for every square of half a degree that has a gauge in it

A high reading that no other gauge nearby backs up is left out: gauges clog, and typing errors happen.

stations.tsv holds the number, name, country and place of the land stations, from the Weather Service's list (tgftp.nws.noaa.gov/data/nsd_bbsss.txt)."""
import array, concurrent.futures as F, csv, datetime as D, gzip, io, json, math, pathlib, re, time
from clips import web

HERE = pathlib.Path(__file__).resolve().parent; UTC = D.timezone.utc; HOUR = 3600; K = 9
ACIS = 'https://data.rcc-acis.org/MultiStnData'; AWDB = 'https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/'; AIR = 'https://aviationweather.gov/data/cache/'
RIVER = 'https://mapservices.weather.noaa.gov/eventdriven/rest/services/water/riv_gauges/MapServer/0/query'; LAND = 'https://tgftp.nws.noaa.gov/SL.us008001/DF.an/DC.sflnd/DS.synop/'
CPC = 'https://ftp.cpc.ncep.noaa.gov/precip/CPC_UNI_PRCP/GAUGE_GLB/RT/'; SNOWY = 'WA OR CA ID MT NV UT WY CO AK NM AZ SD'.split(); STAGE = ['action', 'minor', 'moderate', 'major']
inch = lambda mm: mm / 25.4; fahr = lambda c: c * 9 / 5 + 32


ST = {r[0]: (r[1], r[2], float(r[3]), float(r[4])) for r in (l.split('\t') for l in (HERE / 'stations.tsv').read_text('utf8').splitlines())}


def km(a, b): p = math.pi / 180; return 12742 * math.asin(math.sqrt(math.sin((b[0] - a[0]) * p / 2) ** 2 + math.cos(a[0] * p) * math.cos(b[0] * p) * math.sin((b[1] - a[1]) * p / 2) ** 2))


def backed(L, least, near, share, more=()):
    """Drops every reading above `least` that no other within `near` km comes close to. A reading is (value, name, lat, lon, time)."""
    E = [q for q in L if q[0] > least * share] + [q for q in more if q[0] > least * share]
    return [q for q in L if q[0] <= least or any(o is not q and o[0] >= q[0] * share and (o[2], o[3]) != (q[2], q[3]) and km(o[2:4], q[2:4]) <= near for o in E)]


def like(L, near, most):
    """Drops a temperature that is far off from every one of its nearest neighbours."""
    out = []
    for q in L:
        N = sorted((km(q[2:4], o[2:4]), o[0]) for o in L if o is not q and abs(o[2] - q[2]) < 5)[:5]; N = [v for d, v in N if d <= near]
        if not N or min(abs(v - q[0]) for v in N) <= most: out.append(q)
    return out


SHORT = [(re.compile(a), b) for a, b in ((r"\s*Automatic Weather Reporting System|\b(Wso|Wsfo|Wfo|Awos|Asos|Aws|Aut|Auto|Climate)\b\.?", ''), (r"\b(Ap|Arpt)\b\.?", 'Airport'), (r'\bInter-National\b|\bIntl\b\.?', 'International'), (r'\bMuni\b', 'Municipal'), (r'\bRgnl\b', 'Regional'), (r'\b(Cnty|Co)\b(?!,)', 'County'), (r'\bFld\b', 'Field'),
    (r'\bIsl\b', 'Island'), (r'\bSt(n|an|on)\b', 'Station'), (r'\bMed Cntr\b', 'Medical Center'), (r'\bMem\b', 'Memorial'), (r'\bHosp\b', 'Hospital'), (r'\b(R\.S\.?|R[Ss])(?=$| )', 'Ranger Station'), (r'\bCss Lab\b', 'Central Sierra Snow Lab'), (r'^Mt\b\.?|(?<=near )Mt\b\.?', 'Mount'), (r'\b(Mt|Mtn)\b\.?', 'Mountain'), (r'\bNws\b', 'NWS'), (r'\bHq\b', 'headquarters'), (r'\bNp\b', 'National Park'), (r'\bCoeur DAlene\b', "Coeur d'Alene"), (r"\s*/\s*|\s*,\s*'\s*|\s+,\s*", ', '), (r'\)', ''), (r'\s*\(.*', ''), (r"(?<=[a-ce-z]')([A-Z])(?=[a-z])", lambda m: m[1].lower()))]


def tidy(s):
    """'LA CRESCENTA-MONTROSE 1.2 SW' becomes 'near La Crescenta-Montrose'."""
    s = re.sub(r'\s+', ' ', s).strip(); m = re.match(r'(.+?),? \d+(\.\d+)? ?(MI )?[NSEW]{1,3}( .*)?$', s, re.I); far = bool(m); s = m[1] if m else s
    if s.isupper(): s = re.sub(r"[A-Za-z']+", lambda w: w[0][0] + w[0][1:].lower(), s); s = re.sub(r"\b(Mc|[DO]')([a-z])", lambda w: w[1] + w[2].upper(), s)
    s = ('near ' if far else '') + s
    for a, b in SHORT: s = a.sub(b, s)
    return re.sub(r'\s+', ' ', s).strip(' ,')


# ---------- the United States ----------
def number(s):
    """A trace counts as nothing. An A or S behind the number means that it covers several days, so it is not a reading of one day."""
    try: return float(s)
    except ValueError: return 0. if s == 'T' else None


def american(st, day):
    """Rain, new snow and snow on the ground in one state, from the newest day that most of the gauges have sent in."""
    J = json.loads(web(ACIS, wait=60, params=json.dumps(dict(state=st, sdate=str(day - D.timedelta(1)), edate=str(day), elems=['pcpn', 'snow', 'snwd'], meta='name,ll'))))['data']; out = {}
    for i, k in enumerate(('rain', 'fresh', 'deep')):
        N = [[(number(q['data'][d][i]), tidy(q['meta']['name']), q['meta']['ll'][1], q['meta']['ll'][0], str(day - D.timedelta(1 - d))) for q in J if q['meta'].get('ll') and number(q['data'][d][i]) is not None] for d in (0, 1)]
        L = N[1] if len(N[1]) >= .4 * len(N[0]) else N[0]; out[k] = backed(L, *dict(rain=(1.5, 45, .3), fresh=(5, 60, .3), deep=(18, 80, .3))[k])
    return out


def mountains(st, day):
    """Snow on the ground at the SNOTEL stations. The depth has to fit the weight of the snow, which the same station measures on its own."""
    if st not in SNOWY: return []
    M = {q['stationTriplet']: q for q in json.loads(web(AWDB + 'stations', wait=60, stationTriplets=f'*:{st}:SNTL', activeOnly='true'))}; L = []
    for r in json.loads(web(AWDB + 'data', wait=60, stationTriplets=f'*:{st}:SNTL', elements='WTEQ,SNWD', duration='DAILY', beginDate=str(day - D.timedelta(2)), endDate=str(day))):
        V = {e['stationElement']['elementCode']: {v['date']: v['value'] for v in e['values'] if v.get('value') is not None} for e in r['data']}; m = M.get(r['stationTriplet']); both = sorted(set(V.get('WTEQ', {})) & set(V.get('SNWD', {})))
        if m and both and 0 <= V['SNWD'][both[-1]] <= 14 * V['WTEQ'][both[-1]] + 10: L.append((float(V['SNWD'][both[-1]]), m['name'], round(m['latitude'], 2), round(m['longitude'], 2), both[-1]))
    return backed(L, 30, 120, .35)


def rivers(states):
    J = json.loads(web(RIVER, wait=60, where="status in ('action','minor','moderate','major')", outFields='status,location,waterbody,state,latitude,longitude,units,observed,obstime,url', returnGeometry='false', f='json')); out = {}
    if 'features' not in J: raise RuntimeError('the river gauges did not answer')
    for q in (z['attributes'] for z in J['features']):
        if q['state'] in states: out.setdefault(q['state'], []).append((STAGE.index(q['status']) + 1, re.sub(r'\s*\(.*?\)', '', f"{q['waterbody']}, {q['location']}").strip(' ,'), round(float(q['latitude']), 2), round(float(q['longitude']), 2), q['url']))
    return {s: sorted(L, key=lambda q: (-q[0], q[1])) for s, L in out.items()}


# ---------- airports, all over the world ----------
def airports(t):
    """{country or US-state: {'temp': [...], 'gust': [...]}} from the last hour and a half."""
    S = {q['icaoId']: q for q in json.loads(gzip.decompress(web(AIR + 'stations.cache.json.gz', wait=60))) if q.get('icaoId')}; T = gzip.decompress(web(AIR + 'metars.cache.csv.gz', wait=60)).decode('utf8').splitlines(); out = {}; new = {}
    for r in csv.DictReader(T[next(i for i, l in enumerate(T) if l.startswith('raw_text')):]):
        if r['station_id'] not in new or r['observation_time'] > new[r['station_id']]['observation_time']: new[r['station_id']] = r
    for i, r in new.items():
        q = S.get(i); at = D.datetime.fromisoformat(r['observation_time'].replace('Z', '+00:00')).timestamp()
        if not q or not q.get('country') or not 0 <= t - at < 2.5 * HOUR: continue
        c = out.setdefault('us-' + q['state'] if q['country'] == 'US' and q.get('state') else q['country'].lower(), dict(temp=[], gust=[])); e = tidy(re.sub(r'(?<=\w)/(?=\w)', ' ', q['site'])), round(q['lat'], 2), round(q['lon'], 2), int(at)
        if r['temp_c']: c['temp'].append((float(r['temp_c']), *e))
        v = max(float(r['wind_gust_kt'] or 0), float(r['wind_speed_kt'] or 0)) * 1.15078
        if 0 < v < 170: c['gust'].append((v, *e))
    return out


# ---------- the land stations of all other countries ----------
def decode(iw, w):
    """One SYNOP report, after its cloud and wind groups: the temperature now, the rain of its period, and from its third part the rain of 24 hours, the snow and the highest gust. See WMO's Manual on Codes, FM 12."""
    r = dict(dry=w[1][0] == '3'); cut = w.index('333') if '333' in w else len(w); A, B = w[4 if w[2][3:] == '99' else 3:cut], w[cut + 1:]; B = B[:next((i for i, x in enumerate(B) if x in ('444', '555') or x.startswith('222')), len(B))]; ms = 2.23694 if iw in '01' else 1.15078
    def rain(x): v = int(x[1:4]); r['R' + x[4]] = v if v < 990 else (v - 990) / 10
    for x in A:
        if x.startswith('222'): break
        if 'T' not in r and re.fullmatch(r'1[01]\d{3}', x): r['T'] = int(x[2:]) / (-10 if x[1] == '1' else 10)
        elif re.fullmatch(r'6\d{4}', x): rain(x)
    sun = False  # after a group that starts with 55 the numbers 0 to 6 stand for sunshine and radiation
    for i, x in enumerate(B):
        if x[:2] == '55': sun = True
        if not sun and re.fullmatch(r'4[\d/]\d{3}', x) and int(x[2:]) < 997: r['S'] = int(x[2:])
        elif not sun and re.fullmatch(r'6\d{4}', x): rain(x)
        elif re.fullmatch(r'7\d{4}', x): r['day'] = 0 if x == '79999' else int(x[1:]) / 10
        elif re.fullmatch(r'91[01]\d\d', x):
            v = int(x[3:]); n = B[i + 1] if i + 1 < len(B) else ''
            if v == 99: v = int(n[2:]) if re.fullmatch(r'00\d{3}', n) else 0
            r['G'] = max(r.get('G', 0), v * ms)
    return r


def reports(t):
    """{(station number, time): what it said} for the last day."""
    out = {}; now = D.datetime.fromtimestamp(t, UTC).replace(minute=0, second=0, microsecond=0)
    with F.ThreadPoolExecutor(6) as X: P = [b for b in X.map(lambda f: web(LAND + f), sorted(set(re.findall(r'sn\.\d{4}\.txt', web(LAND).decode())))) if b]
    for p in P:
        for part in re.split(r'(?=AAXX\s+\d{4}[0134/])', p.decode('latin1'))[1:]:
            h = part[4:].split(None, 1)
            if len(h) < 2 or not re.fullmatch(r'\d{4}[0134]', h[0]): continue
            at = next((x for x in (now.replace(hour=int(h[0][2:4])) - D.timedelta(days=n) for n in range(3)) if x.day == int(h[0][:2]) and x <= now), None) if int(h[0][2:4]) < 24 else None
            if not at or (now - at).total_seconds() > 27 * HOUR: continue
            for m in re.split(r'\n\s*\n|\x03|NNNN|\n[A-Z]{4}\d\d ', h[1])[0].split('='):
                w = m.split()
                if len(w) > 3 and re.fullmatch(r'\d{5}', w[0]) and re.fullmatch(r'[\d/]{5}', w[1]): out.setdefault((w[0], int(at.timestamp())), decode(h[0][4], w))
    return out


def abroad(t):
    """{country: {'rain': [...], 'deep': [...], 'gust': [...], 'temp': [...]}}"""
    by = {}; out = {}
    for (s, at), r in reports(t).items():
        if s in ST: by.setdefault(s, {})[at] = r
    for s, H in by.items():
        nm, c, la, lo = ST[s]; nm = tidy(nm); q = out.setdefault(c, dict(rain=[], deep=[], gust=[], temp=[])); put = lambda k, v, at: q[k].append((v, nm, la, lo, at))
        for at in sorted(H, reverse=True):
            r = H[at]; full = r.get('day', r.get('R4'))
            if full is None and at - 12 * HOUR in H: a, b = ((x.get('R2', 0 if x['dry'] else None)) for x in (r, H[at - 12 * HOUR])); full = a + b if None not in (a, b) and ('R2' in r or 'R2' in H[at - 12 * HOUR]) else None
            if full is None: continue
            if not ('day' in r and 'R4' in r and abs(r['day'] - r['R4']) > 2 + .1 * full): put('rain', full, at)
            break
        for k, f, old in (('deep', 'S', 27), ('temp', 'T', 4)):
            at = next((x for x in sorted(H, reverse=True) if f in H[x] and t - x < old * HOUR), None)
            if at: put(k, H[at][f], at)
        g = max(((r['G'], at) for at, r in H.items() if 'G' in r and t - at < 7 * HOUR), default=None)
        if g and 0 < g[0] < 170: put('gust', *g)
    return out


def squares(t):
    """[(mm, None, lat, lon, date)] for every half-degree square with a rain gauge in it, from the newest daily map."""
    for n in range(1, 5):
        d = D.datetime.fromtimestamp(t, UTC).date() - D.timedelta(n); b = web(f'{CPC}{d.year}/PRCP_CU_GAUGE_V1.0GLB_0.50deg.lnx.{d:%Y%m%d}.RT', wait=90)
        if b and len(b) == 2073600: break
    else: raise RuntimeError('no new rain gauge map')
    a = array.array('f'); a.frombytes(b); N = 720 * 360
    return backed([(a[i] / 10, None, -89.75 + .5 * (i // 720), (.25 + .5 * (i % 720) + 180) % 360 - 180, str(d)) for i in range(N) if a[N + i] > 0 and a[i] >= 0 and a[i] < 9e4], 50, 130, .3)


# ---------- together ----------
square = lambda la, lo: (math.floor(la * 2), math.floor(lo * 2))


def owners():
    """{square: (country, a station in it)} for every half-degree square whose listed stations all lie in one country. A square shared by two is left out."""
    out = {}
    for nm, c, la, lo in ST.values(): out.setdefault(square(la, lo), {}).setdefault(c, nm)
    return {k: (c, tidy(nm)) for k, v in out.items() if len(v) == 1 for c, nm in v.items()}


def apart(L):
    """The first few of a sorted list, without two that stand next to each other."""
    out = []
    for q in L:
        if len(out) < K and all(km(q[2:4], o[2:4]) > 8 for o in out): out.append(q)
    return out


def gather(L, t):
    """L: the pings of alarms.py. Gives {id: {what: {n, L}}} and the parts that did not answer."""
    day = D.datetime.fromtimestamp(t - 5 * HOUR, UTC).date(); states = [e['id'][6:] for e in L if e['id'].startswith('AL-us-')]; others = [e for e in L if re.fullmatch(r'AL-[a-z]{2}', e['id'])]; own = owners(); miss = []; out = {}
    def safe(name, f, *a):
        try: return f(*a)
        except Exception as x: miss.append(name); print('  no', name + ':', type(x).__name__, str(x)[:160]); return {}
    with F.ThreadPoolExecutor(6) as X:
        us = {s: (X.submit(safe, 'US rain ' + s, american, s, day), X.submit(safe, 'US mountain snow ' + s, mountains, s, day)) for s in states}; riv = X.submit(safe, 'US rivers', rivers, set(states)); air = X.submit(safe, 'airports', airports, t)
        land = X.submit(safe, 'land stations', abroad, t) if others else None; sq = X.submit(safe, 'rain gauge map', squares, t) if others else None
        us = {s: [f.result() for f in v] for s, v in us.items()}; riv = riv.result(); air = air.result(); land = land.result() if land else {}; sq = sq.result() if sq else []
    def best(M, k, L, low=False, dec=0, unit=lambda v: v, **more):
        L = sorted(L, key=lambda q: q[0], reverse=not low)
        if L: M[k] = dict(n=len(L), L=[[round(unit(q[0]), dec) if dec else round(unit(q[0])), q[1], round(q[2], 2), round(q[3], 2), q[4]] for q in apart(L)], **more)
    for e in L:
        i = e['id']; M = {}
        if i.startswith('AL-us-'):
            a, m = us[i[6:]]; w = air.get('us-' + i[6:], {})
            best(M, 'rain', a.get('rain', []), dec=2, by='acis'); best(M, 'fresh', [q for q in a.get('fresh', [])], dec=1, by='acis'); best(M, 'deep', a.get('deep', []) + (m or []), by='acis+snotel' if m else 'acis')
            if riv.get(i[6:]): M['river'] = dict(n=len(riv[i[6:]]), s=[sum(q[0] == k for q in riv[i[6:]]) for k in (1, 2, 3, 4)], L=[list(q) for q in apart(riv[i[6:]])], by='nwps')
        elif i[3:].islower() and len(i) == 5:
            c = i[3:]; w = dict(air.get(c, {})); g = land.get(c, {}); far = lambda q: km((e['lat'], e['lon']), q[2:4]) < (4500 if c in ('ru', 'ca', 'cn', 'au', 'br', 'us') else 2600); R = [q for q in g.get('rain', []) if far(q)]
            if len(R) >= 8: best(M, 'rain', backed(R, 50, 300, .25, sq), dec=2, unit=inch, by='land')
            else: best(M, 'rain', [(q[0], 'around ' + own[square(*q[2:4])][1], *q[2:]) for q in sq if own.get(square(*q[2:4]), ' ')[0] == c and far(q)], dec=2, unit=inch, by='cpc')
            best(M, 'deep', backed([q for q in g.get('deep', []) if far(q)], 80, 300, .3), unit=lambda v: v / 2.54, by='land'); w = {k: [q for q in w.get(k, []) + g.get(k, []) if far(q)] for k in ('temp', 'gust')}
        else: continue
        T = like(w.get('temp', []), 400, 9); by = 'air' if i.startswith('AL-us-') else 'air+land'
        best(M, 'gust', backed(w.get('gust', []), 80, 250, .4), by=by); best(M, 'cold', T, low=True, unit=fahr, by=by); best(M, 'warm', T, unit=fahr, by=by)
        for k in ('fresh', 'deep'):
            if k in M and M[k]['L'][0][0] < (.1 if k == 'fresh' else 1): del M[k]
        if M: out[i] = M
    return out, sorted(miss)


def save(folder, L, t):
    G, miss = gather(L, t)
    if G: (pathlib.Path(folder) / 'gauges.json').write_text(json.dumps(dict(made=D.datetime.fromtimestamp(t, UTC).strftime('%Y-%m-%dT%H:%MZ'), t=int(t), miss=miss, A=G), ensure_ascii=False, separators=(',', ':')), 'utf8')
    return G, miss


if __name__ == '__main__':
    import sys; t = time.time(); G, miss = save(sys.argv[1], json.loads((pathlib.Path(sys.argv[1]) / 'now.json').read_text('utf8'))['L'], t); print(len(G), 'places', miss, round(time.time() - t), 's')
