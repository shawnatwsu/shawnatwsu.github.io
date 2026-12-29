/* The Maps page: a screen that plays the moving projects, and a table of prints you can push around. */
const $ = s => document.querySelector(s), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- the screen ---------- */
const film = $('#film'), glow = $('#glow'), gx = glow.getContext('2d'), items = [...document.querySelectorAll('#guide li')], pause = $('#pause'), enter = $('#enter');
let now = 0, chosen = false, seen = true, wants = !calm;
const label = () => { pause.textContent = wants ? 'Pause' : 'Play'; pause.setAttribute('aria-pressed', !wants); };
function play(i, byHand) {
  now = i; if (byHand) { chosen = true; wants = true; } const li = items[i], a = li.querySelector('.more a');
  items.forEach((l, k) => { l.classList.toggle('on', k === i); l.querySelector('button').setAttribute('aria-expanded', k === i); l.querySelector('.run').style.transform = 'scaleX(0)'; });
  film.poster = li.dataset.poster; film.src = li.dataset.clip; film.loop = chosen; film.setAttribute('aria-label', 'Clip of ' + li.dataset.name); enter.href = a.href; enter.setAttribute('aria-label', 'Open ' + li.dataset.name); label();
  if (wants && seen) film.play().catch(() => {}); const box = $('#guide'); if (box.scrollWidth > box.clientWidth + 4) box.scrollTo({ left: li.offsetLeft - 18, behavior: calm ? 'auto' : 'smooth' });
}
items.forEach((l, i) => l.querySelector('button').addEventListener('click', () => play(i, true)));
film.addEventListener('ended', () => { if (!chosen) play((now + 1) % items.length); });
pause.addEventListener('click', () => { wants = !wants; label(); wants ? film.play().catch(() => {}) : film.pause(); });
new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (!seen) film.pause(); else if (wants) film.play().catch(() => {}); }, { threshold: .15 }).observe($('.screen'));
let t0 = 0; (function frame(t) { requestAnimationFrame(frame); if (!seen || film.readyState < 2) return; items[now].querySelector('.run').style.transform = `scaleX(${film.duration ? film.currentTime / film.duration : 0})`; if (t - t0 > 90) { t0 = t; gx.globalAlpha = .35; gx.drawImage(film, 0, 0, 48, 27); } })(0);
play(0);

/* ---------- the table ---------- */
const table = $('#table'), prints = [...table.querySelectorAll('.print')], home = prints.map(p => ['--x', '--y', '--r'].map(k => p.style.getPropertyValue(k))); let top = 10;
const wide = matchMedia('(min-width:761px)'), loose = () => wide.matches && !table.classList.contains('tidy');
prints.forEach((p, i) => {
  p.style.zIndex = i + 1; let g = null, x = 0, y = 0, vx = 0, vy = 0, slide = 0; const link = p.querySelector('a');
  const put = () => { const T = table.clientWidth, H = table.clientHeight; x = Math.min(T - p.offsetWidth * .55, Math.max(-p.offsetWidth * .35, x)); y = Math.min(H - p.offsetHeight * .6, Math.max(-p.offsetHeight * .25, y)); p.style.setProperty('--x', x / T * 100); p.style.setProperty('--y', y / H * 100); };
  p.addEventListener('pointerdown', e => { if (!loose() || e.button) return; cancelAnimationFrame(slide); p.classList.add('held'); p.style.zIndex = ++top; x = p.offsetLeft; y = p.offsetTop; g = { x: e.clientX, y: e.clientY, px: x, py: y, t: e.timeStamp, lx: e.clientX, ly: e.clientY, far: 0 }; vx = vy = 0; });
  addEventListener('pointermove', e => { if (!g) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; g.far = Math.max(g.far, Math.hypot(dx, dy)); if (g.far < 6) return; const dt = Math.max(1, e.timeStamp - g.t); vx = vx * .6 + (e.clientX - g.lx) / dt * .4; vy = vy * .6 + (e.clientY - g.ly) / dt * .4; g.t = e.timeStamp; g.lx = e.clientX; g.ly = e.clientY; x = g.px + dx; y = g.py + dy; put(); });
  const drop = e => { if (!g) return; const moved = g.far >= 6; if (e.timeStamp - g.t > 90) vx = vy = 0; g = null; p.classList.remove('held'); if (!moved) return; p.dataset.moved = 1; setTimeout(() => delete p.dataset.moved, 60); if (!calm) { let last = performance.now(); const roll = n => { const dt = Math.min(40, n - last); last = n; x += vx * dt; y += vy * dt; vx *= .93; vy *= .93; put(); if (Math.hypot(vx, vy) > .02) slide = requestAnimationFrame(roll); }; slide = requestAnimationFrame(roll); } };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  link.addEventListener('click', e => { if (p.dataset.moved) { e.preventDefault(); e.stopImmediatePropagation(); } }, true); link.addEventListener('dragstart', e => e.preventDefault()); link.addEventListener('focus', () => { if (loose() && link.matches(':focus-visible')) p.style.zIndex = ++top; });
});
const tidy = $('#tidy'); tidy.addEventListener('click', () => { const on = table.classList.toggle('tidy'); tidy.setAttribute('aria-pressed', on); tidy.textContent = on ? 'Scatter them' : 'Line them up'; });
$('#mess').addEventListener('click', () => { if (table.classList.contains('tidy')) tidy.click(); const s = home.map(h => h.slice(0, 2)).sort(() => Math.random() - .5); table.classList.add('moving'); prints.forEach((p, i) => { p.style.setProperty('--x', Math.max(0, Math.min(76, +s[i][0] + Math.random() * 6 - 3))); p.style.setProperty('--y', Math.max(0, +s[i][1] + Math.random() * 6 - 3)); p.style.setProperty('--r', (Math.random() * 14 - 7).toFixed(1) + 'deg'); p.style.zIndex = ++top; }); setTimeout(() => table.classList.remove('moving'), 750); });
