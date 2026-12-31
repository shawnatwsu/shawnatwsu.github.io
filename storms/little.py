"""The little storms that ride above the Storm Train: one strip of small pictures for every event, cut from the same files the globe plays.

  storms, floods   the satellite clip. Brightness there is temperature (see clips.py); here it becomes how solid the cloud is, so clear sky
                   drops out and cold cloud stays. The view follows the storm along its track.
  heat waves       how far each day's high was above normal, over a faint shape of the land
  cold waves       how far each day's low was below normal, in blue
  tornado days     the surveyed paths, one after another
  El Nino          how much warmer than normal the Pacific was, week by week

Nothing is invented: every pixel comes from the event's own data, and the rest fades out. A strip is about 100 KB.
By hand: python little.py <folder with storms.json and the clips>"""
import json, math, pathlib, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw

N, W, H, WIDE = 20, 176, 114, 27  # pictures in a strip, their size, and how many degrees of longitude one shows at the equator
WARM = [(0, (255, 214, 120)), (.3, (255, 160, 70)), (.6, (240, 84, 52)), (1, (196, 28, 92))]; COOL = [(0, (214, 238, 255)), (.3, (138, 196, 255)), (.6, (70, 128, 240)), (1, (104, 74, 214))]; EF = ['#8f88ff', '#b97dff', '#ee6fe0', '#ff86a8', '#ffc9a8', '#fff3df']
soft = lambda x: x * x * (3 - 2 * x)
yy, xx = np.mgrid[0:H, 0:W]; ROUND = soft(np.clip(1.1 - np.hypot((xx - W / 2 + .5) / (W / 2), (yy - H / 2 + .5) / (H / 2)), 0, .4) / .4)


def along(track, t):
    k = next((i for i in range(len(track) - 1) if track[i + 1][0] >= t), len(track) - 2); a, b = track[k], track[k + 1]; f = min(1, max(0, (t - a[0]) / (b[0] - a[0] or 1)))
    return a[1] + (b[1] - a[1]) * f, a[2] + ((b[2] - a[2] + 540) % 360 - 180) * f


def cut(a, box, view, how=Image.BICUBIC):
    """A piece of a longitude and latitude picture, and how far inside the picture each point is, so that its edge fades instead of ending in a line."""
    h, w = a.shape; x0, y0, x1, y1 = box; X0, Y0, X1, Y1 = view; px = lambda q: (q - x0) / (x1 - x0) * w; py = lambda q: (y1 - q) / (y1 - y0) * h
    g = np.asarray(Image.fromarray(a.astype('f4')).transform((W, H), Image.EXTENT, (px(X0), py(Y1), px(X1), py(Y0)), how), 'f4')
    X = X0 + (xx + .5) / W * (X1 - X0); Y = Y1 - (yy + .5) / H * (Y1 - Y0); d = np.minimum.reduce([X - x0, x1 - X, (Y - y0) * 1.3, (y1 - Y) * 1.3]) / (X1 - X0); return g, soft(np.clip(d / .16, 0, 1))


def warm(v, L=WARM):
    k = [q[0] for q in L]; return np.stack([np.interp(v, k, [q[1][c] for q in L]) for c in range(3)], -1)


def film(e, out):
    c = e['clip']; f = str(out / f"{c['f']}-s.mp4"); q = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'json', f], capture_output=True, text=True, check=True).stdout)['streams'][0]; w, h = q['width'], q['height']
    F = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], capture_output=True, check=True).stdout, 'u1').reshape(-1, h, w)
    # a day and a half up to six hours after the strongest hour, or the newest hours of a storm that is still going
    last = len(F) - 1; end = last if e.get('live') or not e.get('at') else min(last, max(40, round((e['at'] - c['t0']) / c['step']) + 12)); start = max(0, end - 76); mid = (c['box'][0] + c['box'][2]) / 2
    for n in range(N):
        i = round(start + (end - start) * n / (N - 1)); la, lo = along(e['track'], c['t0'] + i * c['step']) if len(e.get('track') or []) > 1 else (e['lat'], e['lon']); lo = mid + (lo - mid + 540) % 360 - 180
        half = WIDE / 2 / max(.45, math.cos(math.radians(la))); tall = WIDE / 2 * H / W; v, edge = cut(F[i], c['box'], (lo - half, la - tall, lo + half, la + tall)); v = v / 255
        light = np.clip(150 + 236 * (v - .2), 120, 255); yield np.stack([light * .97, light * .985, light], -1), np.clip((v - .2) / .42, 0, 1) ** 1.15 * edge


def heat(e, out):
    P = np.asarray(Image.open(out / (e['pic'] + '.png')).convert('RGB')); D = len(e['d']); P = P.reshape(D, -1, P.shape[1], 3); x0, y0, x1, y1 = e['box']; la, lo = (y0 + y1) / 2, (x0 + x1) / 2; k = math.cos(math.radians(la)); high = max(y1 - y0, (x1 - x0) * k * H / W); wide = high * W / H / k; view = lo - wide / 2, la - high / 2, lo + wide / 2, la + high / 2
    for n in range(N):
        t = n / (N - 1) * (D - 1); i = int(t); j = min(D - 1, i + 1); f = t - i; land, edge = cut((P[i, ..., 2] > 0) * 1., e['box'], view); up = np.where(P[..., 2] > 0, P[..., 0] / 255 * 45 - 15, 0); u, _ = cut(up[i] * (1 - f) + up[j] * f, e['box'], view); v = np.clip((u - 2) / 14, 0, 1); a = np.clip((u - 1.5) / 5, 0, 1)
        yield warm(v, COOL if e['kind'] == 'CS' else WARM) * a[..., None] + 150 * (1 - a[..., None]), np.clip(land, 0, 1) * (.2 + .75 * a) * edge


def paths(e, out):
    year = json.loads((out / 'twisters.json').read_text('utf8')); L = [q for K in year['years'].values() for q in K if e['a'] <= q[1] <= e['b']] if not e.get('past') else year['past'].get(e['id'], [])
    def walk(p):
        q = [(p[0] / 1000, p[1] / 1000)]
        for i in range(2, len(p) - 1, 2): q.append((q[-1][0] + p[i] / 1000, q[-1][1] + p[i + 1] / 1000))
        return q
    L = sorted([(q[1], max(0, q[3]), walk(q[10])) for q in L]); X = [p[0] for _, _, w in L for p in w]; Y = [p[1] for _, _, w in L for p in w]; la, lo = (min(Y) + max(Y)) / 2, (min(X) + max(X)) / 2; k = math.cos(math.radians(la)); high = max(3, (max(Y) - min(Y)) * 1.35, (max(X) - min(X)) * k * H / W * 1.35); s = H / high; S = 3
    for n in range(N):
        im = Image.new('RGBA', (W * S, H * S)); d = ImageDraw.Draw(im); t = L[0][0] + (L[-1][0] - L[0][0]) * min(1, n / (N - 4))
        for t0, ef, w in L:
            if t0 > t: break
            q = [((W / 2 + (x - lo) * k * s) * S, (H / 2 - (y - la) * s) * S) for x, y in w]; r = (2.6 + ef * 1.1) * S / 2; c = EF[min(5, ef)]
            if len(q) > 1: d.line(q, fill=c, width=round(r * 2))
            for x, y in (q[0], q[-1]): d.ellipse((x - r, y - r, x + r, y + r), fill=c)
        a = np.asarray(im.resize((W, H), Image.LANCZOS), 'f4'); yield a[..., :3], a[..., 3] / 255 * (.4 + .6 * ROUND)


def sea(o, out):
    P = np.asarray(Image.open(out / 'ocean.png').convert('L')); h = o['h']; Z = P.reshape(-1, h, P.shape[1]); water = Z[-1] > 0; K = len(o['weeks']); box = (0, o['top'] + .5 - h, 360, o['top'] + .5); high = 86; wide = high * W / H; view = 216 - wide / 2, -high / 2, 216 + wide / 2, high / 2
    for n in range(N):
        t = K - 1 - 40 + 40 * n / (N - 1); i = int(t); j = min(K - 1, i + 1); f = t - i; v = (Z[i] * (1 - f) + Z[j] * f) / 10 - 6; g, edge = cut(np.where(water, v, 0), box, view); land, _ = cut((~water) * 1., box, view); a = np.clip((g - .5) / 2, 0, 1); c = warm(np.clip((g - .5) / 4, 0, 1)); m = np.clip(land, 0, 1)[..., None]
        yield c * (1 - m) + 150 * m, np.maximum(np.clip(land, 0, 1) * .3, a * .95) * edge


def save(frames, f):
    S = Image.new('RGBA', (W * N, H))
    for n, (c, a) in enumerate(frames): S.paste(Image.fromarray(np.dstack([np.clip(c, 0, 255), np.clip(a * (ROUND if a.shape == ROUND.shape else 1), 0, 1) * 255]).astype('u1')), (n * W, 0))
    S.save(f, quality=44, method=6, alpha_quality=50)


def make(L, out, had=None, say=print):
    """Makes the strips that are missing or older than their event and drops the ones nobody needs. Each event gets t = [file, version]. Returns the ocean's."""
    out = pathlib.Path(out); had = had or {}; O = out / 'ocean.json'; o = json.loads(O.read_text('utf8')) if O.exists() else None; sizes = []; jobs = [(e, *q) for e in L for q in [
        (e['clip']['f'], e['clip']['v'], film) if e.get('clip') else (e['pic'], [e['b'], len(e['d'])], heat) if e['kind'] in ('HW', 'CS') and e.get('pic') else ('tornadoes-' + str(e['id']).lower(), [e['n'], e.get('b')], paths) if e['kind'] == 'TO' and not e.get('year') else None] if q]
    if o: jobs.append((o, 'ocean', o['last'], sea))
    for e, name, v, how in jobs:
        f = out / (name + '-t.webp'); old = had.get('ocean' if how is sea else str(e['id'])); e.pop('t', None)
        try:
            if old != [name, v] or not f.exists(): save(how(e, out), f); sizes.append(f.stat().st_size)
            e['t'] = [name, v]
        except Exception as x: say('  no little picture for', name, type(x).__name__, str(x)[:160])
    keep = {name + '-t.webp' for _, name, *_ in jobs}
    for f in out.glob('*-t.webp'):
        if f.name not in keep: f.unlink()
    if sizes: say(' ', len(sizes), 'little pictures,', round(sum(sizes) / len(sizes) / 1e3), 'KB each', flush=True)
    return o and o.pop('t', None)


if __name__ == '__main__':
    D = pathlib.Path(sys.argv[1]); J = json.loads((D / 'storms.json').read_text('utf8')); had = {str(e['id']): e.get('t') for e in J['storms']}; had['ocean'] = J.get('sea'); J['sea'] = make(J['storms'], D, had); (D / 'storms.json').write_text(json.dumps(J, separators=(',', ':')), 'utf8')
