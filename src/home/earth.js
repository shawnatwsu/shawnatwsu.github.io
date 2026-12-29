/* The globe on the home page: the newest satellite picture of the Earth, with the sun where it is now.
   Pictures and feeds are read by the visitor's own browser. Each stands alone: if one is down, the rest carries on. */
import * as T from 'three';
import LINES from './lines.json';
import STATES from './states.json';

const rad = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), u = v => ({ value: v });
export const at = (lon, lat, r = 1, o = new T.Vector3()) => o.set(Math.cos(lat * rad) * Math.cos(lon * rad), Math.sin(lat * rad), -Math.cos(lat * rad) * Math.sin(lon * rad)).multiplyScalar(r);

/* where the sun is overhead (Astronomical Almanac low-precision formula) */
export function sunAt(t = Date.now()) {
  const d = t / 864e5 - 10957.5, g = (357.529 + .98560028 * d) * rad, L = (280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * rad, e = 23.439 * rad;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / rad, dec = Math.asin(Math.sin(e) * Math.sin(L)) / rad, lon = ra - 15 * (18.697374558 + 24.06570982441908 * d);
  return [((lon + 180) % 360 + 360) % 360 - 180, dec];
}

const GIBS = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&CRS=EPSG:4326&BBOX=-90,-180,90,180&FORMAT=image/jpeg';
const GOES = { east: 'https://cdn.star.nesdis.noaa.gov/GOES19/ABI/FD/GEOCOLOR/', west: 'https://cdn.star.nesdis.noaa.gov/GOES18/ABI/FD/GEOCOLOR/' };
const BOX = [-126, 23, -66, 51];

export function createEarth(canvas, { calm = false, small = false, saver = false } = {}) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.75 : 2)); R.setClearColor(0x030506); R.outputColorSpace = T.LinearSRGBColorSpace;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .02, 30);
  const blank = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  const U = { day: u(blank), night: u(blank), yest: u(blank), east: u(blank), west: u(blank), mask: u(blank), on: u(new T.Vector4()), nightOn: u(0), dim: u(0), eye: u(cam.position), sun: u(at(...sunAt())), box: u(new T.Vector4(...BOX)) };
  const goal = { on: new T.Vector4(), nightOn: 0, dim: 0 };

  /* ---------- the Earth ---------- */
  const sphere = new T.SphereGeometry(1, 256, 128);
  scene.add(new T.Mesh(sphere, new T.ShaderMaterial({ uniforms: U,
    vertexShader: 'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 w;uniform sampler2D day,night,yest,east,west,mask;uniform vec4 on,box;uniform vec3 eye,sun;uniform float nightOn,dim;
    /* a point on the Earth as a GOES satellite sees it (GOES-R fixed grid, GRS80) */
    vec4 geo(sampler2D s,vec2 q,float L){float la=atan(.993305616*tan(q.y*.017453293)),lo=(q.x-L)*.017453293,c=cos(la),r=6356.75231414/sqrt(1.-.00669438*c*c);vec3 p=vec3(42164.16-r*c*cos(lo),-r*c*sin(lo),r*sin(la));float d=length(p),up=dot(normalize(vec3(cos(la)*cos(lo),cos(la)*sin(lo),sin(la))),normalize(vec3(p.x,p.y,-p.z)));vec2 e=vec2(asin(-p.y/d),atan(p.z/p.x))/.303744+.5;return vec4(texture2D(s,e).rgb,smoothstep(.05,.22,up)*smoothstep(-52.,-40.,q.y));}
    void main(){vec3 n=normalize(w),v=normalize(eye-w);vec2 a=vec2(atan(-n.z,n.x),asin(clamp(n.y,-1.,1.)))*57.29577951;vec2 uv=vec2(a.x/360.+.5,a.y/180.+.5);
     float s=dot(n,sun),lit=smoothstep(-.12,.14,s);
     vec3 land=mix(vec3(.030,.062,.082),textureLod(day,uv,0.).rgb,on.x),y=textureLod(yest,uv,0.).rgb;
     land=mix(land,y,on.y*smoothstep(.03,.10,max(y.r,max(y.g,y.b)))*smoothstep(-.02,.12,s));
     vec3 lights=textureLod(night,uv,0.).rgb;vec3 dark=land*vec3(.05,.07,.11)+pow(lights,vec3(1.5))*1.15*nightOn;
     vec3 c=mix(dark,land*(.42+.58*smoothstep(-.05,.55,s)),max(lit,1.-max(on.x,on.y)));
     float lo=a.x>60.?a.x-360.:a.x,t=smoothstep(-100.,-112.,lo);t=mix(1.,t,on.z);t*=on.w;
     vec4 E=geo(east,a,-75.),W=geo(west,a,-137.);E.a*=on.z*(1.-t);W.a*=t;float k=E.a+W.a;vec3 g=(E.rgb*E.a+W.rgb*W.a)/max(k,1e-4);/* night is dimmed, city lights are not */g*=mix(mix(vec3(.40,.43,.52),vec3(1.1),smoothstep(.06,.22,g.r-g.b)),vec3(.97),smoothstep(-.16,.10,s));c=mix(c,g,clamp(k,0.,1.));
     vec2 m=(a-box.xy)/(box.zw-box.xy);float inb=step(0.,m.x)*step(m.x,1.)*step(0.,m.y)*step(m.y,1.),area=inb*texture2D(mask,m).r;c*=mix(1.,mix(.36,1.10,area),dim);
     float rim=1.-max(dot(n,v),0.),air=.25+.75*smoothstep(-.25,.35,s);c+=(vec3(.04,.11,.18)*pow(rim,2.4)+vec3(.26,.50,.68)*pow(rim,7.))*air;gl_FragColor=vec4(c,1.);}` })));
  scene.add(new T.Mesh(new T.SphereGeometry(1.09, 96, 64), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { eye: U.eye, sun: U.sun },
    vertexShader: 'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 w;uniform vec3 eye,sun;void main(){vec3 d=normalize(w-eye);float b=dot(-eye,d);vec3 q=eye+d*b;float h=max(length(q)-1.,0.),air=.22+.78*smoothstep(-.3,.35,dot(normalize(q),sun));gl_FragColor=vec4((vec3(.20,.42,.60)*exp(-h*115.)+vec3(.06,.18,.32)*exp(-h*38.)*.55)*air*step(0.,b)*(1.-smoothstep(.06,.088,h)),1.);}' })));

  /* ---------- borders: thin gray state lines and a full white outline for every country, on a dark bed ---------- */
  const size = new T.Vector2(1, 1), px = u(R.getPixelRatio());
  const strips = (list, r) => { const P = []; for (const a of list) for (let i = 2; i < a.length; i += 2) { const x0 = a[i - 2] / 100, y0 = a[i - 1] / 100, dx = a[i] / 100 - x0, dy = a[i + 1] / 100 - y0, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / .8)); for (let s = 0; s < n; s++) { const p = at(x0 + dx * s / n, y0 + dy * s / n, r), q = at(x0 + dx * (s + 1) / n, y0 + dy * (s + 1) / n, r); P.push(p.x, p.y, p.z, q.x, q.y, q.z); } } return P; };
  const line = (P, color, width, opacity, order) => { const g = new T.InstancedBufferGeometry(), b = new T.InstancedInterleavedBuffer(new Float32Array(P), 6); g.setAttribute('position', new T.BufferAttribute(new Float32Array(12), 3)); g.setAttribute('corner', new T.BufferAttribute(new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]), 2)); g.setIndex([0, 1, 2, 1, 3, 2]); g.setAttribute('p', new T.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('q', new T.InterleavedBufferAttribute(b, 3, 3)); g.instanceCount = P.length / 6;
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { res: u(size), px, color: u(new T.Color(color).convertLinearToSRGB()), k: u(new T.Vector2(width / 2, opacity)) },
      vertexShader: 'attribute vec2 corner;attribute vec3 p,q;uniform vec2 res,k;varying float d;void main(){vec4 a=projectionMatrix*modelViewMatrix*vec4(p,1.),b=projectionMatrix*modelViewMatrix*vec4(q,1.);vec2 v=(b.xy/b.w-a.xy/a.w)*res;v=length(v)>1e-4?normalize(v):vec2(1.,0.);float h=k.x+1.6;vec4 c=corner.x<.5?a:b;c.xy+=(vec2(-v.y,v.x)*corner.y*h+v*(corner.x*2.-1.)*.35)*2./res*c.w;d=corner.y*h;gl_Position=c;}',
      fragmentShader: 'uniform vec3 color;uniform vec2 k;uniform float px;varying float d;void main(){float f=.5/px,x=abs(d),c=1.-smoothstep(k.x-f,k.x+f,x),b=(1.-smoothstep(k.x,k.x+1.6,x))*.42;gl_FragColor=vec4(mix(vec3(.01,.02,.024),color,c),mix(b,k.y,c));}' });
    const l = new T.Mesh(g, m); l.renderOrder = order; l.frustumCulled = false; scene.add(l); return l; };
  const whole = list => list.map(a => { const o = [a[0], a[1]]; for (let i = 2; i < a.length; i += 2) o.push(o[o.length - 2] + a[i], o[o.length - 1] + a[i + 1]); return o; });
  const st = strips([...whole(LINES.state), ...whole(LINES.isle)], 1.0013), co = strips(whole(LINES.country), 1.0013);
  line(st, 0xd2d9d9, 1, .72, 1); line(co, 0xffffff, 1.7, .94, 2);

  /* ---------- the picked place: its states lit, the rest dimmed ---------- */
  let ring = null; const sheet = document.createElement('canvas'); sheet.width = 2048; sheet.height = 1024; const ctx = sheet.getContext('2d'), maskTex = new T.CanvasTexture(sheet); maskTex.minFilter = T.LinearFilter; maskTex.generateMipmaps = false;
  function area(names, color) {
    if (ring) { scene.remove(ring); ring.geometry.dispose(); ring.material.dispose(); ring = null; }
    if (!names) { goal.dim = 0; return; }
    const keys = names === 'US' ? Object.keys(STATES) : names.split(' '), rs = keys.flatMap(k => STATES[k]);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 2048, 1024); ctx.fillStyle = ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath();
    for (const r of rs) { for (let i = 0; i < r.length; i += 2) ctx[i ? 'lineTo' : 'moveTo']((r[i] / 100 - BOX[0]) / (BOX[2] - BOX[0]) * 2048, (BOX[3] - r[i + 1] / 100) / (BOX[3] - BOX[1]) * 1024); ctx.closePath(); }
    ctx.fill(); ctx.stroke(); maskTex.needsUpdate = true; U.mask.value = maskTex; goal.dim = 1;
    if (names !== 'US') ring = line(strips(rs, 1.0016), color, 2.6, 1, 3);
  }

  /* ---------- points: cities, earthquakes, fires ---------- */
  const pts = new T.Points(new T.BufferGeometry(), new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { px, eye: U.eye, color: u(new T.Color(0xffffff)), on: u(0) },
    vertexShader: 'attribute float size;uniform float px;uniform vec3 eye;varying float f;void main(){f=smoothstep(1.,1.12,dot(position,eye));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=f>0.?size*px:0.;}',
    fragmentShader: 'uniform vec3 color;uniform float on;varying float f;void main(){float r=length(gl_PointCoord-.5)*2.;float e=fwidth(r)*1.5,a=1.-smoothstep(1.-e,1.,r),k=smoothstep(.70,.70+e,r);gl_FragColor=vec4(mix(color,vec3(.01,.02,.02),k),a*mix(.92,.6,k)*on*f);}' })); pts.renderOrder = 4; pts.frustumCulled = false; scene.add(pts); let ptsGoal = 0;
  function points(list, color) { ptsGoal = list?.length ? 1 : 0; if (!list?.length) return; const p = [], s = []; for (const [lon, lat, z = 11] of list) { const v = at(lon, lat, 1.003); p.push(v.x, v.y, v.z); s.push(z); } pts.geometry.dispose(); pts.geometry = new T.BufferGeometry(); pts.geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3)); pts.geometry.setAttribute('size', new T.Float32BufferAttribute(s, 1)); pts.material.uniforms.color.value.set(color).convertLinearToSRGB(); pts.material.uniforms.on.value = 0; }

  /* ---------- pictures ---------- */
  const photo = (url, key) => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => { const t = new T.Texture(i); t.colorSpace = T.NoColorSpace; t.anisotropy = 4; if (key === 'day' || key === 'night' || key === 'yest') { t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping; } t.needsUpdate = true; const old = U[key].value; U[key].value = t; if (old !== blank) old.dispose(); ok(); }; i.onerror = () => no(Error(key)); i.src = url; });
  const stamp = async url => { const r = await fetch(url, { method: 'HEAD' }), t = Date.parse(r.headers.get('last-modified')); return r.ok && t ? t : null; };
  const got = { east: null, west: null, day: false, yest: null };
  async function sky(key, axis) { const url = GOES[key]; try { await photo(url + '678x678.jpg', key); goal.on[axis] = 1; got[key] = await stamp(url + '678x678.jpg').catch(() => null) || true; if (!saver && !small) await photo(url + '1808x1808.jpg', key); } catch { if (!got[key]) got[key] = false; } }
  /* a page left open keeps up: NOAA posts a new picture about every 10 minutes */
  async function renew(tell) { if (document.hidden || saver) return; for (const [k, a] of [['east', 'z'], ['west', 'w']]) try { if (!got[k]) await sky(k, a); else { const t = await stamp(GOES[k] + '678x678.jpg'); if (!t || t === got[k]) continue; await photo(GOES[k] + (small ? '678x678.jpg' : '1808x1808.jpg') + '?' + t, k); got[k] = t; } tell(got); } catch {} }
  function load(tell) {
    setInterval(() => renew(tell), 6e5);
    const big = !small && !saver, wh = big ? '&WIDTH=4096&HEIGHT=2048' : '&WIDTH=2048&HEIGHT=1024', y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    photo(GIBS + '&LAYERS=BlueMarble_ShadedRelief_Bathymetry&WIDTH=2048&HEIGHT=1024', 'day').then(() => { goal.on.x = 1; got.day = true; tell(got); }).catch(() => {});
    photo(GIBS + '&LAYERS=VIIRS_Black_Marble&TIME=2016-01-01' + wh, 'night').then(() => { goal.nightOn = 1; }).catch(() => {});
    photo(GIBS + '&LAYERS=VIIRS_NOAA20_CorrectedReflectance_TrueColor&TIME=' + y + wh, 'yest').then(() => { goal.on.y = 1; got.yest = y; tell(got); }).catch(() => {});
    for (const [k, a] of [['east', 'z'], ['west', 'w']]) sky(k, a).then(() => tell(got));
  }

  /* ---------- camera ---------- */
  const v = { lon: -150, lat: 24, d: 5.4, sx: 0, sy: 0 }; let from = null, to = null, t0 = 0, span = 1, last = 0, W = 1, H = 1, spin = [0, 0], idle = 0, tick = () => {};
  const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  function fly(lon, lat, d, sx, sy, ms = 1700) { from = { ...v }; const dl = ((lon - v.lon + 540) % 360 + 360) % 360 - 180; to = { lon: v.lon + dl, lat, d, sx, sy }; const far = Math.hypot(dl, lat - v.lat); span = calm ? 1 : Math.max(500, ms * clamp(far / 40, .7, 1.35)); to.hop = clamp(far / 90, 0, .5); t0 = performance.now(); spin = [0, 0]; }
  function place() { cam.position.copy(at(v.lon, v.lat, v.d)); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0); cam.setViewOffset(W, H, -v.sx * W, -v.sy * H, W, H); cam.updateMatrixWorld(); }
  function resize() { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); size.set(W, H); }
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000 || .016); last = now;
    if (to) { const q = clamp((now - t0) / span, 0, 1), e = ease(q); for (const k of ['lon', 'lat', 'd', 'sx', 'sy']) v[k] = from[k] + (to[k] - from[k]) * e; v.d += Math.sin(Math.PI * q) * to.hop; if (q >= 1) { v.lon = ((v.lon + 180) % 360 + 360) % 360 - 180; to = null; idle = 0; } }
    else { if (Math.abs(spin[0]) + Math.abs(spin[1]) > .01) { v.lon += spin[0] * dt; v.lat = clamp(v.lat + spin[1] * dt, -75, 80); spin[0] *= Math.exp(-dt * 3.2); spin[1] *= Math.exp(-dt * 3.2); idle = 0; } else if (!calm && !held) { idle += dt; if (idle > 1) v.lon += Math.cos((idle - 1) * .16) * .55 * dt; } }
    const k = calm ? 1 : 1 - Math.exp(-dt * 3.4); for (const a of ['x', 'y', 'z', 'w']) U.on.value[a] += (goal.on[a] - U.on.value[a]) * k; U.nightOn.value += (goal.nightOn - U.nightOn.value) * k; U.dim.value += (goal.dim - U.dim.value) * k; pts.material.uniforms.on.value += (ptsGoal - pts.material.uniforms.on.value) * k;
    place(); R.render(scene, cam); tick();
  }
  const tmp = new T.Vector3(); const project = (lon, lat) => { at(lon, lat, 1.002, tmp); const seen = tmp.dot(cam.position) > 1.012; tmp.project(cam); return { x: (tmp.x + 1) / 2 * W, y: (1 - tmp.y) / 2 * H, seen }; };

  /* ---------- hands ---------- */
  let held = 0; const hands = new Map(); let pinch = 0, moved = 0, lastMove = 0;
  const per = () => (v.d - 1) * 32 / H * 1.05;
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); hands.set(e.pointerId, [e.clientX, e.clientY]); held = hands.size; to = null; spin = [0, 0]; moved = 0; canvas.classList.add('drag'); });
  canvas.addEventListener('pointermove', e => { const h = hands.get(e.pointerId); if (!h) return; const dx = e.clientX - h[0], dy = e.clientY - h[1]; h[0] = e.clientX; h[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (hands.size === 2) { const [a, b] = [...hands.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) v.d = clamp(1 + (v.d - 1) * pinch / d, 1.35, 5.6); pinch = d; return; }
    const k = per(), c = Math.max(.3, Math.cos(v.lat * rad)), t = performance.now(), dt = Math.max(8, t - lastMove) / 1000; lastMove = t; v.lon -= dx * k / c; v.lat = clamp(v.lat + dy * k, -75, 80); spin = [clamp(-dx * k / c / dt, -90, 90) * .7, clamp(dy * k / dt, -60, 60) * .7]; });
  const up = e => { hands.delete(e.pointerId); held = hands.size; pinch = 0; if (!held) { canvas.classList.remove('drag'); if (performance.now() - lastMove > 90 || calm) spin = [0, 0]; if (e.type === 'pointerup' && moved < 5) canvas.dispatchEvent(new CustomEvent('tap')); } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); to = null; v.d = clamp(1 + (v.d - 1) * Math.exp(clamp(e.deltaY, -120, 120) * .0011), 1.35, 5.6); }, { passive: false });
  addEventListener('resize', resize); setInterval(() => at(...sunAt(), 1, U.sun.value), 6e4);
  resize(); requestAnimationFrame(frame);
  return { fly, area, points, load, project, got, zoom: k => { to = null; const d = clamp(1 + (v.d - 1) * k, 1.35, 5.6); fly(v.lon, v.lat, d, v.sx, v.sy, 500); }, turn: (x, y) => { to = null; spin = [x, y]; }, each: f => { tick = f; }, view: v, cut: (lon, lat, d, sx, sy) => { Object.assign(v, { lon, lat, d, sx, sy }); to = null; } };
}
