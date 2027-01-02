/* Swirly peeks out from behind the box at the bottom and looks at whatever you point at. One picture sheet, 7 by 4: three rows of him looking around, then blink, half blink, talk, yell, shocked, happy, wink.
   Made from his 3D model by Tools/swirly (Swirly daily). He opens the Swirly Storms channel. */
const SAY = ['Want more? Click me.', 'I explain this stuff. Loudly.', 'Yes, I\'m a tornado. Hi.', 'New video. Same bags under my eyes.', 'I know why it did that.'];
export function createSwirly(el, { calm, saver }) {
  const pic = el.querySelector('i'), talk = el.querySelector('span'), cell = (c, r) => { pic.style.backgroundPosition = `${c / 6 * 100}% ${r / 3 * 100}%`; }; let at = [3, 1], face = 0, line = 0, hide, shock = 0;
  const rest = () => cell(...at), act = (f, ms) => { clearTimeout(face); cell(f, 3); face = setTimeout(() => { face = 0; rest(); }, ms); };
  const look = (x, y) => { const r = pic.getBoundingClientRect(), dx = x - r.left - r.width / 2, dy = y - r.top - r.height * .4, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 260), c = Math.round(3 + dx / d * k * 3), w = dy / d * k; at = [Math.max(0, Math.min(6, c)), w < -.34 ? 0 : w > .34 ? 2 : 1]; if (!face) rest(); };
  const speak = (t, ms) => { talk.textContent = t; el.classList.add('says'); clearTimeout(hide); hide = setTimeout(() => el.classList.remove('says'), ms); if (!calm) { let n = 0; const go = () => { if (n++ > 6) return; act(n % 2 ? 2 : 3, 110); setTimeout(go, 190); }; go(); } };
  const img = new Image(); img.onload = () => { pic.style.backgroundImage = `url(${img.src})`; rest(); el.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => { el.classList.add('up'); setTimeout(() => speak(SAY[0], 6500), 1100); })); }; img.src = '/media/swirly.webp';
  el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { line = (line + 1) % SAY.length; speak(SAY[line], 4000); } }); el.addEventListener('pointerdown', () => { shock = 1; act(4, 700); });
  if (calm) return; addEventListener('pointermove', e => look(e.clientX, e.clientY), { passive: true }); addEventListener('pointerdown', e => look(e.clientX, e.clientY), { passive: true });
  /* blinks, and glances around by himself when nobody moves, mostly for phones */
  let moved = 0; addEventListener('pointermove', () => { moved = performance.now(); }, { passive: true });
  (function live() { setTimeout(() => { if (!document.hidden && !face) { if (performance.now() - moved > 6000 && Math.random() < .5) { at = [Math.floor(Math.random() * 7), Math.random() < .7 ? 0 : 1]; rest(); } else { act(1, 60); setTimeout(() => act(0, 90), 60); } } live(); }, 1900 + Math.random() * 3000); })();
}
