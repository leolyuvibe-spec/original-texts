// How the app moves: scripture fills the screen; everything else slides over it and slides away again.
const $ = s => document.querySelector(s), root = document.documentElement, main = $('#main');
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wide = () => innerWidth >= 1080;

// ---------- drag a sheet down to close it ----------
export function dragDown(el, body, done) {
  let y0 = 0, x0 = 0, dy = 0, on = 0, t0 = 0;  // on: 1 = maybe, 2 = dragging
  el.addEventListener('touchstart', e => { if (wide() || e.touches.length > 1 || e.target.closest('input,select,textarea')) { on = 0; return; } y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; t0 = e.timeStamp; const b = typeof body === 'function' ? body() : body; on = !b?.contains(e.target) || b.scrollTop <= 0 ? 1 : 0; }, { passive: true });
  el.addEventListener('touchmove', e => { if (!on) return; dy = e.touches[0].clientY - y0; const dx = Math.abs(e.touches[0].clientX - x0); if (on === 1) { if (dy < -4 || dx > 10 && dx > dy) { on = 0; return; } if (dy < 8) return; on = 2; el.style.transition = 'none'; } e.preventDefault(); el.style.transform = `translateY(${Math.max(0, dy)}px)`; }, { passive: false });
  const end = e => { if (on !== 2) { on = 0; return; } on = 0; el.style.transition = ''; if (dy > 110 || dy / (e.timeStamp - t0) > .6) { el.style.transform = 'translateY(105%)'; setTimeout(() => { done(); el.style.transform = ''; }, calm() ? 0 : 220); } else el.style.transform = ''; };
  el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
}

// ---------- the sheet for words, verses and settings ----------
// It opens over the lower half at most. If there is more in it, pulling it up shows more; pushing it down brings back the half, then closes it.
export function halfSheet(el, inner, done) {
  let y0 = 0, x0 = 0, dy = 0, on = 0, t0 = 0, h0 = 0, full = false; const body = () => el.querySelector(inner), more = () => { const b = body(); return !!b && b.scrollHeight > b.clientHeight + 1; };
  const to = f => { full = f; el.style.maxHeight = ''; el.classList.toggle('full', f); };
  el.addEventListener('touchstart', e => { on = 0; if (wide() || e.touches.length > 1 || e.target.closest('input,select,textarea')) return; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; t0 = e.timeStamp; h0 = el.offsetHeight; on = 1; }, { passive: true });
  el.addEventListener('touchmove', e => {
    if (!on) return; dy = e.touches[0].clientY - y0; const dx = Math.abs(e.touches[0].clientX - x0), b = body();
    if (on === 1) { if (Math.abs(dy) < 8 && dx < 10) return; if (dx > Math.abs(dy) || dy < 0 && (full || !more()) || dy > 0 && b?.contains(e.target) && b.scrollTop > 0) { on = 0; return; } on = 2; el.style.transition = 'none'; }
    e.preventDefault(); if (full || dy < 0) { el.style.transform = ''; el.style.maxHeight = h0 - dy + 'px'; } else { el.style.maxHeight = ''; el.style.transform = `translateY(${dy}px)`; }
  }, { passive: false });
  const end = e => { if (on !== 2) { on = 0; return; } on = 0; el.style.transition = ''; const v = dy / (e.timeStamp - t0), gone = () => { el.style.transform = 'translateY(105%)'; setTimeout(() => { done(); el.style.transform = ''; }, calm() ? 0 : 220); };
    if (full) { if (dy > innerHeight * .5) gone(); else to(!(dy > 80 || v > .6)); } else if (dy < 0) to(dy < -50 || v < -.5); else if (dy > 110 || v > .6) gone(); else el.style.transform = ''; };
  el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  el.addEventListener('click', e => { if (!wide() && e.target.closest('.ph') && !e.target.closest('button') && (full || more())) to(!full); });
  // Writing needs room above the keyboard.
  const seen = () => { const a = document.activeElement, b = body(); if (!b?.contains(a) || !typing(a)) return; const r = a.getBoundingClientRect(), q = b.getBoundingClientRect(); if (r.bottom > q.bottom - 12 || r.top < q.top + 12) b.scrollTop += r.top - q.top - Math.max(12, (q.height - r.height) / 2); }, typing = a => a.matches('textarea,input:not([type=range],[type=checkbox],[type=radio],[type=hidden])');
  el.addEventListener('focusin', e => { if (typing(e.target)) { if (!wide()) to(true); setTimeout(seen, 380); } }); window.visualViewport?.addEventListener('resize', () => setTimeout(seen, 60));
  return { half: () => to(false) };
}

// ---------- the sheet of the talk: half the screen; pulled up it fills it, pushed down it goes away ----------
// It is as high as --dk, and the light above it follows the same value.
export function sheet(el, body, o) {
  let y0 = 0, x0 = 0, dy = 0, on = 0, t0 = 0, full = false; const half = () => Math.round(innerHeight * .5), all = () => innerHeight - 96, high = v => root.style.setProperty('--dk', v + 'px');
  const to = f => { full = f; document.body.classList.toggle('dfull', f); high(f ? all() : half()); root.style.setProperty('--dkh', half() + 'px'); };
  el.addEventListener('touchstart', e => { on = 0; if (!o.active() || wide() || e.touches.length > 1 || e.target.closest('textarea')) return; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; t0 = e.timeStamp; on = 1; }, { passive: true });
  el.addEventListener('touchmove', e => {
    if (!on) return; dy = e.touches[0].clientY - y0; const dx = Math.abs(e.touches[0].clientX - x0);
    if (on === 1) { if (Math.abs(dy) < 8 && dx < 10) return; if (dx > Math.abs(dy) || body.contains(e.target) && (dy > 0 ? body.scrollTop > 0 : full) || full && dy < 0) { on = 0; return; } on = 2; root.classList.add('pull'); }
    e.preventDefault(); if (full || dy < 0) high(Math.min(all(), (full ? all() : half()) - dy)); else el.style.transform = `translateY(${dy}px)`;
  }, { passive: false });
  const end = e => { if (on !== 2) { on = 0; return; } on = 0; root.classList.remove('pull'); const v = dy / (e.timeStamp - t0);
    if (full) { if (dy > innerHeight * .5) { el.style.transform = ''; o.close(); } else to(!(dy > 80 || v > .6)); } else if (dy < 0) to(dy < -60 || v < -.5); else if (dy > 110 || v > .6) { el.style.transform = 'translateY(105%)'; setTimeout(() => { o.close(); el.style.transform = ''; }, calm() ? 0 : 220); } else el.style.transform = ''; };
  el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  return { half: () => to(false), toggle: () => to(!full), fit: () => to(full) };
}

// ---------- the layer over the reader ----------
const layer = $('#layer');
export const layerOpen = () => !layer.hidden;
export function showLayer(title, html, o = {}) {
  const was = layerOpen(); layer.innerHTML = `<div class="lh"><i class="grab"></i>${o.back ? `<button class="ib" data-go="${o.back}" aria-label="${o.backLabel}"><svg class="i" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>` : ''}<h2>${title}</h2>${o.extra || ''}<button class="ib" data-act="unlayer" aria-label="${o.closeLabel}"><svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="lb">${html}</div>`;
  layer.hidden = false; if (!was) { layer.classList.add('from'); layer.offsetWidth; layer.classList.remove('from'); } document.body.classList.add('layered'); return layer.lastElementChild;
}
export function hideLayer(now) { if (layer.hidden) return; document.body.classList.remove('layered'); if (now || calm()) { layer.hidden = true; return; } layer.classList.add('from'); setTimeout(() => { if (layer.classList.contains('from')) { layer.hidden = true; layer.classList.remove('from'); } }, 320); }

// ---------- pages or scrolling ----------
export const paged = () => root.classList.contains('paged');
let page = 0, pages = 1; const rd = () => main.querySelector('.rd'), step = () => main.clientWidth + 48;
export function layout() { if (!paged()) return; const r = rd(); if (!r) return; pages = Math.max(1, Math.round((r.scrollWidth + 48) / step())); turn(Math.min(page, pages - 1), true); }
export function turn(n, now) { page = Math.max(0, Math.min(pages - 1, n)); const r = rd(); if (!r) return; r.style.transition = now ? 'none' : ''; r.style.transform = `translate3d(${-page * step()}px,0,0)`; $('#pageno').textContent = `${page + 1} / ${pages}`; onMove?.(); }
const pageOf = e => Math.max(0, Math.floor((e.getBoundingClientRect().left - rd().getBoundingClientRect().left + 4) / step()));
export const atStart = () => paged() ? page === 0 : scrollY < 80;
// first block that can be seen
export function topBlock(sel = '.b') { const L = main.querySelectorAll(sel), pg = paged(), l = main.getBoundingClientRect().left; for (const b of L) { const r = b.getBoundingClientRect(); if (pg ? r.right > l + 8 : r.bottom > 40) return b; } return null; }
export function toTop() { if (paged()) turn(0, true); else scrollTo(0, 0); }
// brings a place into the part of the screen that is free
export function reveal(e, now) {
  if (!e) return; if (paged()) return turn(pageOf(e), now); const r = e.getBoundingClientRect(), free = innerHeight - covered(), y = r.height > free * .7 || free < 420 ? 44 : 36 + (free - 36 - r.height) * .36; lock = performance.now() + 900;
  if (now !== 'if' || r.top < 24 || r.bottom > free) scrollTo({ top: Math.max(0, scrollY + r.top - y), behavior: now === true || calm() ? 'instant' : 'smooth' });
}
export const covered = () => { const b = document.body.classList; if (wide()) return 120; return b.contains('deck') ? $('.tk').offsetHeight + 76 : b.contains('pan') ? $('#panel').offsetHeight : b.contains('up') || b.contains('reading') || b.contains('orbing') ? 150 : 48; };

// ---------- the light and the buttons ----------
// They stay out of sight while reading. A tap on the page brings them up from the bottom; reading on sends them away.
const B = document.body.classList; let ut, lock = 0, anchor = 0, hov = false;
export const isUp = () => B.contains('up');
export function show(ms) { clearTimeout(ut); hov = false; B.add('up'); anchor = scrollY; if (ms) ut = setTimeout(() => $('#dock :focus-visible,#play :focus-visible,#orb:focus-visible') ? show(ms) : hide(), ms); }
export function hide() { clearTimeout(ut); if (!isUp() || B.contains('home')) return; B.remove('up'); $('#orb').classList.remove('hintme'); root.style.removeProperty('--lift'); H?.down?.(); }
// moves the page just enough for a tapped passage not to lie under the buttons
export function clear(e) {
  const r = e?.getBoundingClientRect(); if (!r) return; const was = parseFloat(root.style.getPropertyValue('--lift')) || 0, d = Math.min(r.bottom - innerHeight + (paged() ? 90 : 150), r.top - 32);
  if (paged()) root.style.setProperty('--lift', Math.min(0, was - d) + 'px'); else if (d > 4) { lock = performance.now() + 900; scrollBy({ top: d, behavior: calm() ? 'instant' : 'smooth' }); }
}

// ---------- turning the page or the chapter with a finger, the keyboard or the side arrows ----------
let onMove = null, H = null, busy = false;
export function initShell(h) {
  H = h; onMove = h.moved; let x0, y0, dx, on = 0, t0;
  const skip = e => e.touches.length > 1 || e.target.closest('input,textarea,[data-noswipe]') || !getSelection().isCollapsed || busy;
  main.addEventListener('touchstart', e => { on = skip(e) ? 0 : 1; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; t0 = e.timeStamp; if (x0 < 18 || x0 > innerWidth - 18) on = 0; }, { passive: true });
  main.addEventListener('touchmove', e => { if (!on) return; dx = e.touches[0].clientX - x0; const dy = Math.abs(e.touches[0].clientY - y0); if (on === 1) { if (dy > 10 && dy > Math.abs(dx)) { on = 0; return; } if (Math.abs(dx) < 12 || Math.abs(dx) < dy * 1.6) return; on = 2; } e.preventDefault(); const r = rd(); if (!r) return; r.style.transition = 'none'; const edge = !can(dx < 0 ? 1 : -1) ? .25 : 1; r.style.transform = paged() ? `translate3d(${-page * step() + dx * edge}px,0,0)` : `translate3d(${dx * edge}px,0,0)`; if (!paged()) r.style.opacity = 1 - Math.min(.5, Math.abs(dx) / innerWidth * .8); }, { passive: false });
  const end = e => { if (on !== 2) { on = 0; return; } on = 0; const v = Math.abs(dx) / (e.timeStamp - t0); if (Math.abs(dx) > 90 || v > .45 && Math.abs(dx) > 30) flip(dx < 0 ? 1 : -1); else settle(); };
  main.addEventListener('touchend', end); main.addEventListener('touchcancel', () => { on = 0; settle(); });
  addEventListener('keydown', e => { if (e.target.closest('input,textarea,select') || e.metaKey || e.ctrlKey || e.altKey || B.contains('deck') || B.contains('home') || layerOpen()) return; if (e.key === 'ArrowRight' || paged() && e.key === 'PageDown') flip(1); else if (e.key === 'ArrowLeft' || paged() && e.key === 'PageUp') flip(-1); });
  $('#turnl').onclick = () => flip(-1); $('#turnr').onclick = () => flip(1);
  addEventListener('scroll', () => { const y = scrollY; if (y < anchor || performance.now() < lock || B.contains('pan') || B.contains('deck')) anchor = y; else if (isUp() && y > anchor + 24) hide(); onMove?.(); }, { passive: true });
  for (const s of ['#dock', '#orb', '#play']) $(s).addEventListener('focusin', e => { if (e.target.matches(':focus-visible') && !isUp()) show(); });
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || e.buttons || B.contains('deck') || B.contains('layered')) return; if (!isUp() && e.clientY > innerHeight - 70) { show(); hov = true; } else if (hov && e.clientY < innerHeight - 200) { hov = false; hide(); } });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (paged()) { const b = topBlock(); layout(); if (b) turn(pageOf(b), true); } H.resized?.(); }, 160); });
  const vv = window.visualViewport; if (vv) { const f = () => root.style.setProperty('--kb', Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px'); vv.addEventListener('resize', f); vv.addEventListener('scroll', f); }
}
const can = d => paged() && (d > 0 ? page < pages - 1 : page > 0) || H.can(d);
function settle() { const r = rd(); if (!r) return; r.style.transition = ''; r.style.opacity = ''; r.style.transform = paged() ? `translate3d(${-page * step()}px,0,0)` : ''; }
export async function flip(d) {
  if (busy) return; if (!B.contains('reading')) hide(); if (paged() && (d > 0 ? page < pages - 1 : page > 0)) return turn(page + d); if (!H.can(d)) return settle(); busy = true;
  const r = rd(), w = Math.min(innerWidth, 900); if (r && !calm()) { r.style.transition = 'transform .2s ease-in,opacity .2s'; r.style.transform = `translate3d(${(paged() ? -page * step() : 0) - d * w * .4}px,0,0)`; r.style.opacity = 0; await new Promise(f => setTimeout(f, 190)); }
  try { await H.flip(d); } finally { busy = false; } if (paged() && d < 0) turn(pages - 1, true); const n = rd(); if (n && !calm()) { const base = paged() ? -page * step() : 0; n.style.transition = 'none'; n.style.opacity = 0; n.style.transform = `translate3d(${base + d * w * .22}px,0,0)`; n.offsetWidth; n.style.transition = 'transform .34s cubic-bezier(.2,.8,.2,1),opacity .28s'; n.style.opacity = 1; n.style.transform = paged() ? `translate3d(${base}px,0,0)` : 'none'; setTimeout(() => { n.style.transition = ''; n.style.opacity = ''; if (!paged()) n.style.transform = ''; }, 360); }
}
export const resetPage = () => { page = 0; };
// The outline around the chosen control is for those who move with the Tab key; after a touch it is only a box in the way.
addEventListener('keydown', e => { if (e.key === 'Tab') document.body.classList.add('kbd'); }, true);
addEventListener('pointerdown', () => document.body.classList.remove('kbd'), true);
