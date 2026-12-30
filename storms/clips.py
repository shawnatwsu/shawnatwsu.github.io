"""Cuts one storm out of the weather satellites' pictures and packs it into two small videos, one for computers and one for phones.

The pictures are heat pictures (the 10.3 to 10.5 micrometer channel), so they work day and night. Each is laid onto a plain latitude and
longitude grid, one every half hour. Brightness in the video is temperature: black is 27 C or warmer, white is -86 C or colder.
Nothing is drawn, smoothed over time or filled in. If a picture is missing, the one before it stays up and the count is kept in "held".

Sources, all free and public:
  Himawari-9 (Japan)   s3://noaa-himawari9     GOES-18 and GOES-19 (NOAA)   s3://noaa-goes18, s3://noaa-goes19
  GK2A (Korea)         s3://noaa-gk2a-pds      NOAA's hourly mosaic of all of them, if nothing else answers: s3://noaa-gmgsi-pds
  Meteosat (EUMETSAT)  view.eumetsat.int, over Africa, Europe and the western Indian Ocean. Its pictures on the hour are free to share under
                       CC-BY-4.0 with the credit "Contains modified EUMETSAT Meteosat data" (EUMETSAT Data Policy, January 2026, articles 4 to 6).
                       They come as grays. GRAY and HEAT below turn those into temperatures; they were found by laying one picture over NOAA's mosaic.

Only the parts of each file that cover the storm are read, and only the finished videos are saved."""
import datetime as D, io, math, os, re, ssl, subprocess, threading, time, urllib.parse
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor, wait as finish
import certifi, h5py, numpy as np, urllib3
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

WARM, COLD, STEP, FPS = 300.0, 187.0, 1800, 20
PATIENCE = 720  # seconds one satellite gets for one storm; what hasn't come by then counts as missing, so a stuck server can't hold up the rest
UTC = D.timezone.utc
RAD = math.pi / 180
SATS = {  # name on the page, longitude, which way the mirror sweeps
    'm9': ('Meteosat-9', 45.5, 'y'), 'm0': ('Meteosat', 0.0, 'y'),
    'h9': ('Himawari-9', 140.7, 'y'), 'k2': ('GK2A', 128.2, 'y'), 'g18': ('GOES-18', -137.0, 'x'), 'g19': ('GOES-19', -75.2, 'x'),
    'h8': ('Himawari-8', 140.7, 'y'), 'g17': ('GOES-17', -137.2, 'x'), 'g16': ('GOES-16', -75.2, 'x')}
DUTY = {'h8': (0, 1670889600), 'h9': (1670889600, 9e9), 'g16': (1513555200, 1743984000), 'g19': (1743984000, 9e9), 'g17': (1549929600, 1672790400), 'g18': (1672790400, 9e9)}  # when each one was the main satellite of its place
HOURLY = ('m9', 'm0', 'world')
GRAY = [0, 12.5, 20.4, 32.4, 43.4, 56.8, 93.6, 104.7, 115.6, 192.4, 202, 214.1, 226, 238, 251.8, 255]
HEAT = [301, 296.8, 294.5, 289.2, 285.6, 281.7, 270.1, 266.5, 262.2, 235.6, 231.5, 225.9, 219.9, 213, 200, 197]
_line, _lock = [], threading.Lock()


def line():
    """One set of connections for the whole program. The certificates are read once, not once per connection, which was the slowest part of all."""
    with _lock:
        if not _line: _line.append(urllib3.PoolManager(num_pools=12, maxsize=24, ssl_context=ssl.create_default_context(cafile=certifi.where()), headers={'User-Agent': 'weather-page-test'}))
    return _line[0]


def web(url, rng=None, tries=4, full=False, wait=40, **params):
    """One request to a public archive, asked again if the line hiccups. None means the file isn't there."""
    if params: url += '?' + urllib.parse.urlencode(params)
    for i in range(tries):
        try:
            r = line().request('GET', url, headers={**line().headers, 'Range': 'bytes=%d-%d' % rng} if rng else None, timeout=wait, retries=urllib3.Retry(0, redirect=4))
            if r.status == 404: return None
            if r.status >= 400: raise OSError(f'{r.status} from {url[:90]}')
            return r if full else r.data
        except (urllib3.exceptions.HTTPError, OSError) as x:
            if i == tries - 1: raise OSError(str(x)[:200]) from None
            time.sleep(1.5 * (i + 1))


def listing(bucket, prefix):
    t = web(f'https://{bucket}.s3.amazonaws.com/', **{'list-type': 2, 'prefix': prefix, 'max-keys': 1000}).decode()
    return list(zip(re.findall('<Key>([^<]+)', t), map(int, re.findall('<Size>([0-9]+)', t))))


class Far(io.RawIOBase):
    """A file far away that is read in pieces, so a 24 MB picture costs only the few MB that are needed."""
    B = 1 << 16

    def __init__(self, url, size): self.url, self.size, self.at, self.have = url, size, 0, {}
    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.at
    def seek(self, o, w=0): self.at = o if w == 0 else self.at + o if w == 1 else self.size + o; return self.at

    def load(self, spans):
        want = sorted({b for a, n in spans for b in range(a // self.B, (a + n - 1) // self.B + 1)} - self.have.keys()); runs = []
        for b in want:
            if runs and b - runs[-1][1] <= 3: runs[-1][1] = b
            else: runs.append([b, b])

        def one(r):
            d = web(self.url, (r[0] * self.B, min(self.size, (r[1] + 1) * self.B) - 1))
            for i, b in enumerate(range(r[0], r[1] + 1)): self.have[b] = d[i * self.B:(i + 1) * self.B]
        if len(runs) == 1: one(runs[0])
        elif runs:
            with ThreadPoolExecutor(6) as ex: list(ex.map(one, runs))

    def readinto(self, buf):
        n = min(len(buf), self.size - self.at)
        if n <= 0: return 0
        a = self.at; self.load([(a, n)]); o = 0
        while o < n:
            b, k = divmod(a + o, self.B); d = self.have[b][k:k + n - o]; buf[o:o + len(d)] = d; o += len(d)
        self.at += n; return n


def window(ds, far, r0, r1, c0, c1):
    """Rows and columns of a far picture; the pieces they sit in are fetched together first."""
    h, w = ds.chunks[-2:]; lead = (0,) * (ds.ndim - 2); spans = []
    for y in range(r0 // h, (r1 - 1) // h + 1):
        for x in range(c0 // w, (c1 - 1) // w + 1):
            i = ds.id.get_chunk_info_by_coord(lead + (y * h, x * w))
            if i.size: spans.append((i.byte_offset, i.size))
    far.load(spans); return ds[lead + (slice(r0, r1), slice(c0, c1))]


def look(lat, lon, sat):
    """Where a place on the ground sits in a satellite's view, in radians, and whether the satellite can see it."""
    _, lon0, sweep = SATS[sat]; a, b, H = 6378137.0, 6356752.31414, 42164160.0
    la = np.arctan((b / a) ** 2 * np.tan(lat * RAD)); d = (lon - lon0) * RAD
    r = b / np.sqrt(1 - (1 - (b / a) ** 2) * np.cos(la) ** 2)
    x, y, z = H - r * np.cos(la) * np.cos(d), -r * np.cos(la) * np.sin(d), r * np.sin(la)
    ok = H * (H - x) >= y * y + (a / b) ** 2 * z * z; q = np.sqrt(x * x + y * y + z * z)
    return (np.arcsin(-y / q), np.arctan(z / x), ok) if sweep == 'x' else (np.arctan(-y / x), np.arcsin(z / q), ok)


def angle(lat, lon, sat): return math.degrees(math.acos(max(-1, min(1, math.cos(lat * RAD) * math.cos((lon - SATS[sat][1]) * RAD)))))


def grid(box, w):
    x0, y0, x1, y1 = box; h = round(w * (y1 - y0) / (x1 - x0) / 2) * 2
    return np.meshgrid(x0 + (np.arange(w) + .5) * (x1 - x0) / w, y1 - (np.arange(h) + .5) * (y1 - y0) / h)


SPAN = {'h9': 5500, 'h8': 5500, 'k2': 5500, 'g16': 5424, 'g17': 5424, 'g18': 5424, 'g19': 5424}
SCALE = {'h9': 55.88799029559623e-6, 'h8': 55.88799029559623e-6, 'k2': 56e-6, 'g16': 56e-6, 'g17': 56e-6, 'g18': 56e-6, 'g19': 56e-6}
_map = {}


def place(sat, box, w):
    """For every point of the video: its row and column in the satellite's picture."""
    k = (sat, tuple(box), w)
    if k not in _map:
        lon, lat = grid(box, w); x, y, ok = look(lat, lon, sat); m = SPAN[sat] / 2 - .5; s = SCALE[sat]
        c, r = np.where(ok, m + x / s, -9), np.where(ok, m - y / s, -9)
        see = ok & (c > 1) & (r > 1) & (c < SPAN[sat] - 2) & (r < SPAN[sat] - 2)
        if not see.any(): raise ValueError('out of view')
        q = [max(0, int(r[see].min()) - 4), min(SPAN[sat], int(r[see].max()) + 5), max(0, int(c[see].min()) - 4), min(SPAN[sat], int(c[see].max()) + 5)]
        _map[k] = r, c, see, q
    return _map[k]


CORNER = [6, 8, 10, 10, 10, 10, 10, 10, 8, 6]


def tile(r, c):
    n = CORNER[r]; o = (10 - n) // 2
    return sum(CORNER[:r]) + c - o + 1 if o <= c < o + n else None


def himawari(t, q, sat):
    home = f'noaa-himawari{sat[1]}'
    d = D.datetime.fromtimestamp(t, UTC); L = listing(home, d.strftime('AHI-L2-FLDK-ISatSS/%Y/%m/%d/%H%M/OR_HFD-020-B12-M1C13-T'))
    K = {int(re.search(r'-T(\d+)_', k)[1]): k for k, _ in L}
    if len(K) < 80: return None
    r0, r1, c0, c1 = q; out = np.full((r1 - r0, c1 - c0), np.nan, 'f4')

    def one(a):
        r, c = a; n = tile(r, c)
        if n is None or n not in K: return
        b = web(f'https://{home}.s3.amazonaws.com/' + K[n]); return r, c, b
    with ThreadPoolExecutor(10) as ex: T = list(ex.map(one, [(r, c) for r in range(r0 // 550, (r1 - 1) // 550 + 1) for c in range(c0 // 550, (c1 - 1) // 550 + 1)]))
    for z in T:
        if not z or not z[2]: continue
        r, c, b = z; v = h5py.File(io.BytesIO(b), 'r')['Sectorized_CMI']; a = v[:]; f = a * float(v.attrs['scale_factor'][0] if np.ndim(v.attrs['scale_factor']) else v.attrs['scale_factor']) + float(v.attrs['add_offset'][0] if np.ndim(v.attrs['add_offset']) else v.attrs['add_offset'])
        f = np.where((a < 0) | (f < 150), np.nan, f); y, x = r * 550 - r0, c * 550 - c0
        out[max(0, y):y + 550, max(0, x):x + 550] = f[max(0, -y):out.shape[0] - y, max(0, -x):out.shape[1] - x]
    return out


def goes(t, q, sat):
    n = sat[1:]; best = None
    for h in (0, -600):
        d = D.datetime.fromtimestamp(t + h, UTC)
        for k, s in listing(f'noaa-goes{n}', d.strftime(f'ABI-L2-CMIPF/%Y/%j/%H/OR_ABI-L2-CMIPF-M6C13_G{n}_')):
            u = D.datetime.strptime(re.search(r'_s(\d{13})', k)[1], '%Y%j%H%M%S').replace(tzinfo=UTC).timestamp(); g = abs(u - t)
            if g < 590 and (best is None or g < best[0]): best = g, k, s
        if best: break
    if not best: return None
    far = Far(f'https://noaa-goes{n}.s3.amazonaws.com/{best[1]}', best[2]); f = h5py.File(far, 'r', rdcc_nbytes=0); v = f['CMI']; a = window(v, far, *q)
    return np.where(a == v.attrs['_FillValue'][0], np.nan, a.astype('f4') * v.attrs['scale_factor'][0] + v.attrs['add_offset'][0])


def gk2a(t, q):
    d = D.datetime.fromtimestamp(t, UTC); L = listing('noaa-gk2a-pds', d.strftime('AMI/L1B/FD/%Y%m/%d/%H/gk2a_ami_le1b_ir105_fd020ge_%Y%m%d%H%M'))
    if not L: return None
    far = Far('https://noaa-gk2a-pds.s3.amazonaws.com/' + L[0][0], L[0][1]); f = h5py.File(far, 'r', rdcc_nbytes=0); a = window(f['image_pixel_values'], far, *q)
    A = {k: float(f.attrs[k][0]) for k in ('DN_to_Radiance_Gain', 'DN_to_Radiance_Offset', 'Teff_to_Tbb_c0', 'Teff_to_Tbb_c1', 'Teff_to_Tbb_c2', 'light_speed', 'Plank_constant_h', 'Boltzmann_constant_k')}
    rad = np.maximum(1e-3, (a & 0x1fff) * A['DN_to_Radiance_Gain'] + A['DN_to_Radiance_Offset']) * 1e-5; wn = 1e6 / 10.5; h, c, k = A['Plank_constant_h'], A['light_speed'], A['Boltzmann_constant_k']
    e = h * c / k * wn / np.log(2 * h * c * c * wn ** 3 / rad + 1); return np.where(a >= 0x8000, np.nan, A['Teff_to_Tbb_c0'] + A['Teff_to_Tbb_c1'] * e + A['Teff_to_Tbb_c2'] * e * e).astype('f4')


def mosaic(t, box, w):
    """NOAA's worldwide picture: one an hour, points 8 km apart, 0 to 255 counts that NOAA's own formula turns into temperature."""
    d = D.datetime.fromtimestamp(t, UTC); L = listing('noaa-gmgsi-pds', d.strftime('GMGSI_LW/%Y/%m/%d/%H/GLOBCOMPLIR'))
    if d.minute or not L: return None
    f = h5py.File(io.BytesIO(web('https://noaa-gmgsi-pds.s3.amazonaws.com/' + L[0][0])), 'r'); a = f['data'][0]; lat = f['lat'][:, 0]; lo = f['lon'][0]
    lon, la = grid(box, w); r = np.interp(-la, -lat, np.arange(len(lat))); c = ((lon - lo[0]) % 360) / 360 * len(lo)
    a = np.where(a < 0, np.nan, a); T = np.where(a <= 176, 330 - a / 2, 418 - a); return map_coordinates(np.concatenate([T, T[:, :2]], 1), [r, c], order=1, mode='nearest')


def meteosat(t, box, w, sat):
    if t % 3600: return None
    x0, y0, x1, y1 = box; h = grid(box, w)[0].shape[0]; when = D.datetime.fromtimestamp(t, UTC).strftime('%Y-%m-%dT%H:00:00Z'); n = 'msg_iodc:ir108' if sat == 'm9' else 'msg_fes:ir108'
    for i in range(5):
        try: b = web('https://view.eumetsat.int/geoserver/wms', tries=1, wait=100, service='WMS', version='1.3.0', request='GetMap', layers=n, styles='', crs='EPSG:4326', bbox=f'{y0},{x0},{y1},{x1}', width=w, height=h, format='image/png', time=when)
        except OSError: b = None
        if b and b[:4] == b'\x89PNG': break
        time.sleep(3 * (i + 1))
    else: return None
    g = np.asarray(Image.open(io.BytesIO(b)).convert('L'), 'f4')
    return None if (g < 2).mean() > .97 else np.interp(g, GRAY, HEAT)


def frame(job):
    """One half hour: the cut-out as bytes, or None if no picture was taken."""
    sat, t, box, w = job
    try:
        if sat == 'world': T = mosaic(t, box, w)
        elif sat in ('m9', 'm0'): T = meteosat(t, box, w, sat)
        else:
            r, c, see, q = place(sat, box, w); a = himawari(t, q, sat) if sat[0] == 'h' else gk2a(t, q) if sat == 'k2' else goes(t, q, sat)
            if a is None: return t, None
            bad = ~np.isfinite(a); a = gaussian_filter(np.where(bad, 300, a), .55); T = np.where(see, map_coordinates(a, [r - q[0], c - q[2]], order=1, mode='nearest'), 300)
            if bad.mean() > .5 and see.mean() > .9: return t, None
        if T is None: return t, None
        return t, (np.clip((WARM - T) / (WARM - COLD), 0, 1) * 255 + .5).astype('u1').tobytes()
    except Exception as e:
        print('  no picture', D.datetime.fromtimestamp(t, UTC).strftime('%d %H:%M'), type(e).__name__, str(e)[:90], flush=True); return t, None


def choose(pts, t=None):
    """The satellite that looks at the storm most from above. Past 70 degrees the view is too slanted to be useful."""
    worst = {s: max(angle(la, lo, s) for la, lo in pts) for s in SATS}; mean = {s: sum(angle(la, lo, s) for la, lo in pts) / len(pts) for s in SATS}
    t = t or time.time(); up = [s for s in SATS if DUTY.get(s, (0, 9e9))[0] <= t < DUTY.get(s, (0, 9e9))[1]]; good = [s for s in up if worst[s] < 70 and mean[s] < 65]  # Meteosat is coarser and once an hour, and the Korean files are four times as heavy as Himawari's, so those two only go first when their view is clearly better
    return sorted(good, key=lambda s: mean[s] + {'m': 25, 'k': 8}.get(s[0], 0)) + ['world']


def pack(frames, w, h, out, size, crf):
    k = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', f'{w}x{h}', '-r', str(FPS), '-i', '-',
         '-vf', f'scale={size}:-2:flags=lanczos:in_range=full:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', str(crf), '-g', '24', '-bf', '3',
         '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-an', out]
    p = subprocess.Popen(k, stdin=subprocess.PIPE)
    for f in frames: p.stdin.write(f)
    p.stdin.close()
    if p.wait(): raise RuntimeError('ffmpeg')
    return os.path.getsize(out)


def clip(name, box, t0, t1, pts, folder, workers=None, sats=None, wide=1280, log=print):
    """Makes <folder>/<name>.mp4 and <name>-s.mp4. Returns what the page has to know about them."""
    t0, t1 = math.ceil(t0 / STEP) * STEP, math.floor(t1 / STEP) * STEP; T = list(range(t0, t1 + 1, STEP)); w = min(wide, round((box[2] - box[0]) / .03 / 16) * 16); began = time.time()
    for sat in sats or choose(pts, (t0 + t1) / 2):
        ww = min(w, round((box[2] - box[0]) / .05 / 16) * 16) if sat in HOURLY else w; h = grid(box, ww)[0].shape[0]; jobs = [(sat, t, box, ww) for t in T]; n = 4 if sat[0] == 'm' else workers or min(20, 3 * (os.cpu_count() or 4))
        ex = ProcessPoolExecutor(n); came, late = finish([ex.submit(frame, j) for j in jobs], PATIENCE); ex.shutdown(wait=False, cancel_futures=True); got = {**dict.fromkeys(T), **dict(f.result() for f in came)}
        if late: log(f'  {name}: {sat} was too slow, {len(late)} pictures left out', flush=True)
        real = sum(v is not None for v in got.values()); log(f'  {name}: {sat}, {real} of {len(T)} pictures, {ww}x{h}, {time.time() - began:.0f} s', flush=True)
        if real >= len(T) * (.4 if sat in HOURLY else .8): break
    else: raise RuntimeError('no satellite had enough pictures')
    first = next(v for v in (got[t] for t in T) if v is not None); F, last, held = [], first, 0
    for t in T:
        if got[t] is None: held += not (sat in HOURLY and t % 3600 > 0)
        else: last = got[t]
        F.append(last)
    os.makedirs(folder, exist_ok=True); big = pack(F, ww, h, os.path.join(folder, name + '.mp4'), ww, 31); small = pack(F, ww, h, os.path.join(folder, name + '-s.mp4'), min(ww, 720), 32)
    log(f'  {name}: {big / 1e6:.2f} MB and {small / 1e6:.2f} MB, {held} held, {time.time() - began:.0f} s', flush=True)
    return dict(box=box, t0=t0, step=STEP, n=len(T), fps=FPS, sat='world' if sat == 'world' else SATS[sat][0], every=60 if sat in HOURLY else 30, held=held, mb=[round(big / 1e6, 1), round(small / 1e6, 1)])
