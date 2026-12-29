/* The About page: a mood picker and a pile of photos to flip through. */
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, picks = [...document.querySelectorAll('[data-i]')], offers = [...document.querySelectorAll('[data-offer]')];
let now = 0; const reel = i => offers[i].querySelector('video');
function pick(i) { reel(now)?.pause(); now = i; offers.forEach((o, k) => { o.hidden = k !== i; }); picks.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); if (!calm) reel(i)?.play().catch(() => {}); }
picks.forEach((b, i) => b.addEventListener('click', () => pick(i)));
document.getElementById('any').addEventListener('click', () => { let i; do i = Math.floor(Math.random() * offers.length); while (i === now); pick(i); });
new IntersectionObserver(([e]) => { if (calm) return; e.isIntersecting ? reel(now)?.play().catch(() => {}) : reel(now)?.pause(); }, { threshold: .2 }).observe(document.querySelector('.mood'));
const pile = document.querySelector('#pile button'), shots = [...pile.children]; let front = 0;
pile.addEventListener('click', () => { const old = shots[front]; old.classList.add('away'); front = (front + 1) % shots.length; setTimeout(() => { shots.forEach((s, k) => { const p = (k - front + shots.length) % shots.length; s.style.setProperty('--i', p); s.setAttribute('aria-hidden', p > 0); }); old.classList.remove('away'); }, calm ? 0 : 230); });
