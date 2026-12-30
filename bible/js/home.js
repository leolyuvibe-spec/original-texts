// The first page: the name, passages for today, and the way back into the text. It lies over the text in one plain colour
// and stands there from the start (index.html), so that nothing else flashes up while the text loads.
const KEY = 'opened', B = document.body.classList, main = document.querySelector('#main'), hm = document.querySelector('#home');
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let seen = false; try { seen = !!localStorage.getItem(KEY); } catch {}
let enter = null; main.inert = B.contains('home'); hm.hidden = !B.contains('home');
export const firstTime = () => !seen;
export const atHome = () => B.contains('home');
export function showHome(html, onEnter) { enter = onEnter; const x = hm.firstElementChild; hm.classList.remove('out'); if (window.FIRST.cur !== html) { x.innerHTML = window.FIRST.cur = html; } if (!atHome()) x.scrollTop = 0; hm.hidden = false; B.add('home', 'up'); main.inert = true; }
export function leaveHome() { if (!atHome()) return; seen = true; try { localStorage.setItem(KEY, '1'); } catch {} B.remove('home'); main.inert = false; hm.classList.add('out'); setTimeout(() => { if (!atHome()) hm.hidden = true; }, calm() ? 0 : 420); }
let a = 0, b = 0; hm.addEventListener('touchstart', e => { a = e.touches[0].clientX; b = e.touches[0].clientY; }, { passive: true });
hm.addEventListener('touchend', e => { const d = e.changedTouches[0].clientX - a, v = e.changedTouches[0].clientY - b; if (d < -50 && -d > Math.abs(v) * 1.5) enter?.(); }, { passive: true });
document.addEventListener('keydown', e => { if (atHome() && !B.contains('layered') && !B.contains('pan') && !B.contains('talking') && e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); enter?.(); } }, true);
