// Draws the first page at once, before the app and its texts have arrived: the book being read, and today's passages.
// What it draws was written by the app itself: either at the last visit (kept on this device) or, for a first visit, by tools/make_first.js (first/).
(() => {
  const B = document.body, A = B.dataset.app, KEY = A + '-first', rows = window.FIRST_ROWS || {}, F = window.FIRST = { cur: '' };
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const S = read(A) || {}, old = read(KEY) || {}, files = {};
  const lang = S.lang || (() => { for (const n of navigator.languages || [navigator.language || 'en']) { const x = n.toLowerCase(); if (x.startsWith('zh')) return /hant|tw|hk|mo/.test(x) ? 'zht' : 'zh'; if (rows[x.split('-')[0]]) return x.split('-')[0]; } return 'en'; })();
  F.day = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
  const date = () => { const lg = document.documentElement.lang; return Intl.DateTimeFormat.supportedLocalesOf(lg).length ? ' · ' + new Intl.DateTimeFormat(lg, { month: 'long', day: 'numeric' }).format(new Date()) : ''; };
  F.page = (row, p = ['', '']) => `<div class="hb">${row}${p[0].replace('{D}', date())}</div>${p[1]}</div>`;
  // the passages of a day: kept from an earlier visit, or from the file for this language and its usual version
  F.parts = async (key, d) => {
    const x = old.kt === key && old.td?.[d]; if (x) return x; const l = key.split(',')[0]; if (rows[l]?.kt !== key) return null;
    const L = await (files[l] ||= fetch(`first/${l}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(() => { delete files[l]; return null; })); return L && L[d % L.length];
  };
  const put = () => { try { localStorage.setItem(KEY, JSON.stringify(old)); } catch {} };
  F.keep = (key, d, p) => { if (old.kt !== key) { old.kt = key; old.td = {}; } old.td[d] = p; for (const k in old.td) if (+k < F.day()) delete old.td[k]; put(); };
  F.save = o => { Object.assign(old, o); put(); };
  F.look = () => { const r = document.documentElement; return { lang: r.lang, theme: r.dataset.theme || '', cls: r.className, css: r.style.cssText }; };
  // A tap that comes before the app is ready is not lost: it shows at once, and is carried out when the app is there.
  let tap = null, ready = false;
  document.addEventListener('click', e => {
    if (ready) return; const b = e.target.closest('button'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); const d = b.dataset;
    document.querySelectorAll('.held').forEach(x => x.classList.remove('held')); b.classList.add('held'); B.classList.add('wait');
    tap = b.id ? '#' + b.id : d.act ? `[data-act="${d.act}"]${d.n ? `[data-n="${d.n}"]` : ''}` : d.go ? `[data-go="${d.go}"]` : null;
  }, true);
  F.ready = () => { if (ready) return; ready = true; document.querySelectorAll('.held').forEach(x => x.classList.remove('held')); if (tap) document.querySelector(`#home ${tap},#dock ${tap},${tap}`)?.click(); };
  if (!B.classList.contains('home')) return;
  const fresh = !S.vers && !S.last, me = old.kr && S.vers && old.kr.split(',').slice(0, 2).join() === [lang, S.vers[0]].join() ? old : fresh ? rows[lang] : null; if (!me) return;
  const r = document.documentElement; if (me.look) { r.lang = me.look.lang; if (me.look.theme) r.dataset.theme = me.look.theme; r.className = me.look.cls; r.style.cssText = me.look.css; } else r.lang = me.lg;
  const draw = p => {
    F.cur = F.page(me.row, p); document.querySelector('#home .hm').innerHTML = F.cur; const c = document.querySelector('.rdg .cov'); if (c && me.fs) c.querySelector('.ct').style.fontSize = me.fs * c.offsetWidth + 'px';
  };
  const now = old.kt === me.kt && old.td?.[F.day()]; draw(now || undefined);
  if (!now && me.kt) { const was = F.cur; F.parts(me.kt, F.day()).then(p => { if (p && F.cur === was) draw(p); }); }
})();
