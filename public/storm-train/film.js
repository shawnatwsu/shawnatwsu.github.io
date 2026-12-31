/* The 2026 film. Twelve monthly files play one after another in the same player, so sound and full screen carry over from month to month.
   Used by the home page (#movie) and Storm Train (#year). The files come from the film-2026 branch: see "The 2026 movie" in README.md */
(() => {
  const here = new URL('.', document.currentScript.src).href, box = document.querySelector('#movie,#year'), v = box.querySelector('video'), poster = here + '2026-film.jpg';
  const MONTHS = 'January February March April May June July August September October November December'.split(' ');
  document.head.insertAdjacentHTML('beforeend', `<style>
.film26{position:fixed;width:min(1240px,calc(100vw - 24px),calc((100vh - 190px)*1.78));width:min(1240px,calc(100vw - 24px),calc((100dvh - 190px)*1.78));max-width:none;max-height:none;padding:0;overflow:hidden}
.film26 video{display:block;width:100%;aspect-ratio:16/9;background:#000}
.film26 .shut{position:absolute;z-index:1;right:10px;top:10px;width:44px;height:44px;border:0;border-radius:50%;background:#030506c9;color:#fff;font-size:24px;line-height:1;cursor:pointer}
.film26 .months{display:grid;grid-template-columns:repeat(12,1fr);gap:2px;padding:6px 8px 0}
.film26 .months button{position:relative;min-height:44px;padding:0 2px;border:0;border-radius:4px;background:none;color:#a9b3b1;font:500 14.5px/1 inherit;font-family:inherit;cursor:pointer}
.film26 .months button:hover,.film26 .months [aria-current]{color:#fff}
.film26 .months button::before,.film26 .months i{content:"";position:absolute;left:4px;right:4px;bottom:5px;height:2px;background:#ffffff2e}
.film26 .months i{width:auto;border-radius:0;background:#ffb057;transform:scaleX(0);transform-origin:0 0}
.film26 p{margin:0;padding:8px 16px 14px;font-size:14.5px;line-height:1.45;color:#a9b3b1}.film26 p a{color:#eef1ee}
.film26 p button{padding:6px 0;border:0;background:none;color:#eef1ee;font:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
@media(max-width:640px){.film26 .months{grid-template-columns:repeat(6,1fr)}}
@media(max-height:520px){.film26{width:min(calc(100vw - 24px),calc((100dvh - 76px)*1.78))}.film26 p{display:none}.film26 .months{grid-template-columns:repeat(12,1fr)}.film26 .months button{font-size:13px}}
</style>`);
  box.classList.add('film26');
  box.querySelector('.months').innerHTML = MONTHS.map((m, i) => `<button type="button" data-n="${i + 1}" aria-label="${m}">${m.slice(0, 3)}<i></i></button>`).join('');
  const buttons = [...box.querySelectorAll('.months button')], say = box.querySelector('p'), words = say.innerHTML;
  let cur = null, at = 0, tries = 0, heard = 0, wait = 0, ahead = 0; /* cur: 1 to 12, or 0 for the two-minute version */
  const url = n => here + (n ? `film/${String(n).padStart(2, '0')}.mp4` : '2026.mp4');
  const mark = () => buttons.forEach((b, i) => { const on = i + 1 === cur; on ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); b.lastChild.style.transform = `scaleX(${i + 1 < cur ? 1 : 0})`; });
  /* a browser that blocks sound without a tap still plays the film, silently */
  const play = () => v.play().catch(e => { if (e.name === 'NotAllowedError' && !v.muted) { v.muted = true; return v.play().catch(() => { }); } });
  const load = t => { clearTimeout(wait); at = t; v.src = url(cur); if (t) v.addEventListener('loadedmetadata', () => { v.currentTime = t; }, { once: true }); play(); };
  const go = n => { cur = n; tries = 0; if (say.innerHTML !== words) say.innerHTML = words; mark(); load(0); };
  const again = () => { if (!box.open) return; if (tries++ < 4) wait = setTimeout(() => load(at), 700 * tries); else say.textContent = 'The connection dropped. Tap a month to try again.'; };
  v.addEventListener('error', again);
  v.addEventListener('progress', () => { heard = performance.now(); });
  v.addEventListener('waiting', () => { clearTimeout(wait); wait = setTimeout(function look() { if (v.paused || v.readyState > 2) return; performance.now() - heard > 12000 ? again() : wait = setTimeout(look, 4000); }, 12000); });
  v.addEventListener('playing', () => { clearTimeout(wait); v.removeAttribute('poster'); });
  v.addEventListener('ratechange', () => { v.defaultPlaybackRate = v.playbackRate; });
  v.addEventListener('timeupdate', () => {
    if (!v.duration || v.seeking) return; if (v.currentTime > at + 2) tries = 0; at = v.currentTime; if (!cur) return; buttons[cur - 1].lastChild.style.transform = `scaleX(${at / v.duration})`;
    if (cur < 12 && ahead !== cur + 1 && v.duration - at < 18 && navigator.connection && !navigator.connection.saveData) { ahead = cur + 1; fetch(url(ahead)).then(r => r.arrayBuffer()).catch(() => { }); } /* the next month is ready when this one ends */
  });
  v.addEventListener('ended', () => { if (cur && cur < 12) return go(cur + 1); cur = null; at = 0; mark(); v.poster = poster; v.src = url(1); });
  v.addEventListener('play', () => { if (cur === null) { cur = 1; mark(); } });
  box.addEventListener('close', () => v.pause());
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (e.target === box || b?.classList.contains('shut')) box.close(); else if (b?.dataset.n) go(+b.dataset.n); });
  window.FILM26 = { open: () => { if (!box.open) box.showModal(); cur === null ? go(1) : play(); } };
})();
