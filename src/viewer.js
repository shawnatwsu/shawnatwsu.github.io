/* Look closer: any link with data-big opens its picture in a window you can zoom and drag. */
const box = document.getElementById('look'), pane = document.getElementById('pane'), img = pane.querySelector('img'), cap = document.getElementById('cap'), note = document.getElementById('note');
let k = 1, x = 0, y = 0, fit = 1; const hands = new Map(); let pinch = 0;
const put = () => { const w = img.naturalWidth * k, h = img.naturalHeight * k, W = pane.clientWidth, H = pane.clientHeight; x = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, x)); y = h <= H ? (H - h) / 2 : Math.min(0, Math.max(H - h, y)); img.style.transform = `translate(${x}px,${y}px) scale(${k})`; };
const start = () => { fit = Math.min(pane.clientWidth / img.naturalWidth, pane.clientHeight / img.naturalHeight); k = fit; put(); img.style.opacity = 1; };
const zoom = (f, cx = pane.clientWidth / 2, cy = pane.clientHeight / 2) => { const n = Math.min(Math.max(fit, 1) * 3, Math.max(fit, k * f)); x = cx - (cx - x) * n / k; y = cy - (cy - y) * n / k; k = n; put(); };
img.addEventListener('load', start); addEventListener('resize', () => { if (box.open && img.naturalWidth) start(); });
for (const a of document.querySelectorAll('[data-big]')) a.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); img.style.opacity = 0; cap.textContent = a.dataset.cap || ''; note.textContent = a.dataset.note || ''; note.hidden = !a.dataset.note; box.showModal(); if (img.src === a.href) start(); else img.src = a.href; img.alt = a.dataset.cap || ''; });
document.getElementById('shut').addEventListener('click', () => box.close());
for (const b of box.querySelectorAll('[data-z]')) b.addEventListener('click', () => zoom(+b.dataset.z));
pane.addEventListener('wheel', e => { e.preventDefault(); const r = pane.getBoundingClientRect(); zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * .002), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
pane.addEventListener('dblclick', e => { const r = pane.getBoundingClientRect(); zoom(k > fit * 1.05 ? fit / k : 2.5, e.clientX - r.left, e.clientY - r.top); });
pane.addEventListener('pointerdown', e => { pane.setPointerCapture(e.pointerId); hands.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
pane.addEventListener('pointermove', e => { const h = hands.get(e.pointerId); if (!h) return; const dx = e.clientX - h[0], dy = e.clientY - h[1]; h[0] = e.clientX; h[1] = e.clientY; if (hands.size === 2) { const [a, b] = [...hands.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = pane.getBoundingClientRect(); if (pinch) zoom(d / pinch, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); pinch = d; } else { x += dx; y += dy; put(); } });
for (const n of ['pointerup', 'pointercancel']) pane.addEventListener(n, e => { hands.delete(e.pointerId); pinch = 0; });
