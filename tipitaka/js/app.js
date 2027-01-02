import { convert, SCRIPTS, SCRIPT_FONT, WORD_RE } from './pali.js';
import { t, z, isZh, setLang, getLang, detect, LANGS, AI_LANG } from './i18n.js';
import { ask, aiState, getAI, setAI, PROVIDERS, previewReady, inPreview, keyOwner, listModels, tryAI } from './ai.js';
import { LIVE, liveCfg, liveWorks, tryLive, voiceSet } from './live.js';
import { SOURCES } from './sources.js';
import { NAME } from './config.js';
import { TOPICS } from './topics.js';
import { cover, fitCovers } from './covers.js';
import { createCompanion } from './companion.js';
import { atHome, showHome, leaveHome, firstTime } from './home.js';
import { showLayer, hideLayer, layerOpen, initShell, dragDown, halfSheet, sheet, layout, paged, flip, topBlock, toTop, atStart, reveal, resetPage, wide, show, hide, isUp, clear } from './shell.js';

// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s), main = $('#main'), panel = $('#panel'), bar = $('#bar');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cache = new Map();
const load = u => fetch(u).then(r => { if (!r.ok) throw new Error(r.status + ' ' + u); return r.json(); });
// The hosted preview ships the packs merged into bigger files (tools/make_preview.py), one pack to a line; everywhere else each pack is its own file.
// A pack is handed over as soon as its line has arrived, without waiting for the rest of the file.
const packs = window.BUNDLED ? load('data/bundles.json') : null; const whole = new Map();
function bundle(n) {
  const text = new Map(), ask = new Map(), B = { over: null, want: p => new Promise((ok, no) => { if (text.has(p)) ok(JSON.parse(text.get(p))); else if (B.over) no(B.over); else ask.set(p, [...(ask.get(p) || []), [ok, no]]); }) };
  const line = l => { l = l.replace(/^\{/, '').replace(/,$/, ''); const i = l.indexOf('":'); if (i < 1) return; const p = l.slice(1, i), v = l.slice(i + 2); text.set(p, v); (ask.get(p) || []).forEach(([ok, no]) => { try { ok(JSON.parse(v)); } catch (e) { no(e); } }); ask.delete(p); };
  (async () => {
    const r = await fetch(`data/b${n}.json`); if (!r.ok) throw new Error(r.status + ' b' + n); let buf = '';
    if (r.body?.getReader) { const rd = r.body.getReader(), dec = new TextDecoder(); for (;;) { const { done, value } = await rd.read(); const s = done ? dec.decode() : dec.decode(value, { stream: true }), at = s.lastIndexOf('\n'); if (at < 0) buf += s; else { const L = (buf + s.slice(0, at)).split('\n'); buf = s.slice(at + 1); L.forEach(line); } if (done) break; } } else buf = await r.text();
    buf.replace(/\}\s*$/, '').split('\n').forEach(line); throw new Error('404 in b' + n);
  })().catch(e => { B.over = e; if (!text.size || !/^404 in/.test(e.message)) whole.delete(n); ask.forEach(L => L.forEach(([, no]) => no(e))); ask.clear(); });
  return B;
}
const bundled = async p => { const n = (await packs)[p]; if (n === undefined) throw new Error('404 ' + p); if (!whole.has(n)) whole.set(n, bundle(n)); return whole.get(n).want(p); };
let going = 0; const wait = d => { going += d; clearTimeout(wait.t); if (going) wait.t = setTimeout(() => document.body.classList.add('wait'), 160); else document.body.classList.remove('wait'); };
function get(p) { if (!cache.has(p)) { wait(1); cache.set(p, (packs ? bundled(p) : load('data/' + p)).catch(e => { cache.delete(p); throw e; }).finally(() => wait(-1))); } return cache.get(p); }
const mem = {}; const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch { return k in mem ? mem[k] : d; } }, set(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const ICON = { home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', down: 'M6 9l6 6 6-6', search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16.5 16.5L21 21', x: 'M6 6l12 12M18 6L6 18', mark: 'M7 4h10v16l-5-4-5 4z', note: 'M5 5h14v11h-7l-4 4v-4H5zM8.5 9h7M8.5 12.2h4.5', next: 'M9 5l7 7-7 7' };
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
const appName = () => z(NAME.zh.join(' · '), NAME.en.join(' · '));
const toast = (m, ms = 0) => { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), Math.max(2200, ms, m.length * 130)); };

// ---------- state ----------
const S = Object.assign({ lang: detect(), theme: 'auto', font: 'song', size: 1, layout: 'inter', script: null, vers: null, inline: false, flow: 'scroll', voice: {}, last: null, marks: [] }, ls.get('tipitaka', {}));
const save = () => ls.set('tipitaka', S);
const HOME_SCRIPT = { si: 'sinh', th: 'thai', my: 'mymr', km: 'khmr', lo: 'laoo', hi: 'deva' };
const VNAME = { pli: ['巴利原文', 'Pali'], zhm: ['中文白话 · 智能化巴利三藏（AI 翻译）', '中文 (plain modern, AI-translated)'], zh: ['中文 · 元亨寺', '中文 (Yuan Heng)'], en: ['英文 · Sujato 等', 'English'], de: ['德文 · Sabbamitta', 'Deutsch'], ru: ['俄文', 'Русский'], fr: ['法文', 'Français'], es: ['西班牙文', 'Español'], it: ['意大利文', 'Italiano'], ja: ['日文 · kaz', '日本語'], vi: ['越南文', 'Tiếng Việt'], th: ['泰文 · Jayasaro', 'ไทย'], lo: ['老挝文', 'ລາວ'], hi: ['印地文', 'हिन्दी'] };
const CO = v => v === 'zh' || v === 'zhm';  // versions that are matched by paragraph number, not sentence by sentence
const vname = v => z(...VNAME[v]);
const AUTHOR = { sujato: 'Bhikkhu Sujato', brahmali: 'Bhikkhu Brahmali', kelly: 'John Kelly', suddhaso: 'Bhikkhu Suddhāso', soma: 'Ayyā Somā', kovilo: 'Bhikkhu Kovilo', anandajoti: 'Bhikkhu Ānandajoti', sabbamitta: 'Sabbamitta' };
function defaults() {
  if (!S.script) S.script = HOME_SCRIPT[S.lang] || 'latn';
  if (S.vers && !S.rev && S.vers.length === 2 && S.vers[0] === 'pli') S.vers = [S.vers[1] === 'zh' && isZh() ? 'zhm' : S.vers[1], 'pli'];
  S.rev = 2; if (!S.vers) S.vers = [isZh() ? 'zhm' : VNAME[S.lang] ? S.lang : 'en', 'pli'];
}
let t2sMap = null, s2tMap = null;
async function loadHan() { if (t2sMap) return; const [a, b, c, d] = (await get('t2s.json')).map(x => [...x]); t2sMap = new Map(a.map((x, i) => [x, b[i]])); s2tMap = new Map(c.map((x, i) => [x, d[i]])); }
const t2s = s => t2sMap ? [...s].map(c => t2sMap.get(c) || c).join('') : s;
const s2t = s => s2tMap ? [...s].map(c => s2tMap.get(c) || c).join('') : s;
const hanz = s => S.lang === 'zht' ? s : t2s(s);           // Traditional source text
const hans = s => S.lang === 'zht' ? s2t(s) : s;           // Simplified titles
const cv = () => S.lang === 'zht' ? 'hant' : 'hans';
const han = (v, s) => v === 'zhm' ? hans(s) : hanz(s);
const darkNow = () => S.theme === 'dark' || S.theme === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches;
// ---------- typefaces ----------
// Each choice is a set: the Chinese face named on the button, and beside it one of the same character for every other script. The sets are in css/app.css, the files in faces/.
const FACES = [['song', '宋体', 'Gentium', "'Noto Serif SC','Songti SC',serif", "'Gentium Book Plus',serif", '明朝体'], ['kai', '楷体', 'Alegreya', "'LXGW WenKai',KaiTi,serif", 'Alegreya,serif', '教科書体'], ['fang', '仿宋', 'Garamond', "'Zhuque Fangsong',FangSong,serif", "'EB Garamond',serif", '古風明朝'], ['sys', '黑体', 'System', 'var(--ui)', 'var(--ui)', 'ゴシック体']];
function need(n) { if ($('#f-' + n)) return; const l = document.createElement('link'); l.id = 'f-' + n; l.rel = 'stylesheet'; l.href = `faces/${n}.css`; document.head.append(l); }
const vlang = v => v;
function face(r) {
  const f = FACES.some(x => x[0] === S.font) ? S.font : 'song', L = [S.lang, ...(cur?.vers || []), ...(S.vers || [])].map((x, i) => i ? vlang(x) : x); if (f === 'song') delete r.dataset.font; else r.dataset.font = f;
  if (f === 'kai' || f === 'fang') need('faces'); if (f === 'kai') need('alegreya'); if (f !== 'sys') { if (L.includes('ja')) need('ja'); }
}
function faces() {
  const c = isZh(), own = S.lang === 'ja' ? 5 : 0; need('faces'); if (!c) need('alegreya');
  return `<div class="fnt">${FACES.map(x => `<button data-set="font" data-v="${x[0]}" aria-pressed="${x[0] === S.font}"><b ${own ? `class="own" data-face="${x[0]}"` : `style="font-family:${x[c ? 3 : 4]}"`}>${c ? hans('经') : own ? '経' : 'Aa'}</b><span>${c ? hans(x[1]) : own ? x[own] : x[2]}</span>${x[0] === 'song' ? `<small>${z('默认', 'Default')}</small>` : x[0] === 'sys' && c ? `<small>${hans('跟随系统')}</small>` : ''}</button>`).join('')}</div>`;
}
document.fonts?.addEventListener?.('loadingdone', () => { layout(); fitCovers(document); });
function applyLook() {
  const r = document.documentElement; if (S.theme === 'auto') delete r.dataset.theme; else r.dataset.theme = S.theme;
  r.classList.toggle('paged', S.flow === 'page'); tint();
  r.style.setProperty('--size', S.size); r.lang = { zh: 'zh-Hans', zht: 'zh-Hant' }[S.lang] || S.lang;
  face(r); font(S.script); r.style.setProperty('--pf', S.script === 'latn' ? 'var(--pali)' : `'${SCRIPT_FONT[S.script]}','Gentium Book Plus',serif`);
  const uf = { th: 'thai', si: 'sinh', my: 'mymr', km: 'khmr', lo: 'laoo', hi: 'deva' }[S.lang]; if (uf) { font(uf); r.style.setProperty('--ui', `system-ui,'${SCRIPT_FONT[uf]}',sans-serif`); } else r.style.removeProperty('--ui');
}
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => applyLook());
const fonts = new Set();
function font(sc) { const f = SCRIPT_FONT[sc]; if (!f || fonts.has(f)) return; fonts.add(f); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `https://fonts.googleapis.com/css2?family=${f.replace(/ /g, '+')}:wght@400;700&display=swap`; document.head.append(l); }

// ---------- ids ----------
const colOf = u => (u.match(/^(pli-tv-(?:bu|bi)-(?:vb|pm)|pli-tv-kd|pli-tv-pvr|tha-ap|thi-ap|[a-z]+)/) || [])[1];
const refname = u => { const c = colOf(u), n = u.slice(c.length).replace(/^-/, ''); return `${bookName(c)}${n ? ' ' + n : ''}`; };
let BOOKS = {}, ZB = {}, GLOSS = [], EXPL = {}, glossIx = new Map();
const PALI_NAME = { dn: 'Dīghanikāya', mn: 'Majjhimanikāya', sn: 'Saṁyuttanikāya', an: 'Aṅguttaranikāya', kp: 'Khuddakapāṭha', dhp: 'Dhammapada', ud: 'Udāna', iti: 'Itivuttaka', snp: 'Suttanipāta', vv: 'Vimānavatthu', pv: 'Petavatthu', thag: 'Theragāthā', thig: 'Therīgāthā', 'tha-ap': 'Therāpadāna', 'thi-ap': 'Therīapadāna', bv: 'Buddhavaṁsa', cp: 'Cariyāpiṭaka', ja: 'Jātaka', mnd: 'Mahāniddesa', cnd: 'Cūḷaniddesa', ps: 'Paṭisambhidāmagga', ne: 'Netti', pe: 'Peṭakopadesa', mil: 'Milindapañha', 'pli-tv-bu-pm': 'Bhikkhupātimokkha', 'pli-tv-bi-pm': 'Bhikkhunīpātimokkha', 'pli-tv-bu-vb': 'Bhikkhuvibhaṅga', 'pli-tv-bi-vb': 'Bhikkhunīvibhaṅga', 'pli-tv-kd': 'Khandhaka', 'pli-tv-pvr': 'Parivāra', ds: 'Dhammasaṅgaṇī', vb: 'Vibhaṅga', dt: 'Dhātukathā', pp: 'Puggalapaññatti', kv: 'Kathāvatthu', ya: 'Yamaka', patthana: 'Paṭṭhāna' };
const bookName = c => isZh() ? ZB[c]?.zh || PALI_NAME[c] : convert(PALI_NAME[c] || c, HOME_SCRIPT[S.lang] ? HOME_SCRIPT[S.lang] : 'latn');
const title = (it) => isZh() ? hans(it[3] || '') || it[1] || it[2] : (it[2] || it[1] || '').trim() || it[0];
async function toc(c) { const d = await get(`toc/${c}.json`); if (!d.list) { d.list = []; (function f(x) { x.forEach(y => y.length === 5 ? f(y[4]) : d.list.push(y)); })(d.tree); d.ix = new Map(d.list.map((x, i) => [x[0], i])); } return d; }
const enc = u => u.replace(/\./g, '--').replace(/:/g, '--c--'), dec = u => u.replace(/--c--/g, ':').replace(/--/g, '.');

// ---------- where we are ----------
// The reader is always there; everything else is a layer over it.
let cur = null, comp = null;
function go(h) { if ('#' + h === location.hash || (!h && !location.hash)) return route(h); try { location.hash = h; } catch { route(h); } }
addEventListener('hashchange', () => route());
const FIRST = 'dhp1-20', to = (u, s) => `r-${enc(u)}${s ? '---' + enc(s) : ''}`;
async function route(h) {
  if (!BOOKS.dn) return;  // not loaded yet: boot() routes when it is
  h = h ?? location.hash.slice(1); closePanel(); hideBar(); const [k, a, seg] = h.split(/-(.+?)(?:---(.+))?$/);
  try {
    if (k === 'r' && a && BOOKS[colOf(dec(a))]) { hideLayer(); leave(); return await reader(dec(a), seg && dec(seg)); }
    if (!cur) await reader(S.last?.u && BOOKS[colOf(S.last.u)] ? S.last.u : FIRST, S.last?.s);
    if (k === 'c' && BOOKS[a]) await contents(a); else if (k === 'nav') navView(a || 'books'); else if (k === 't' && a) await topicView(a); else if (k === 'glossary') navView('terms'); else if (k === 'search') searchView(); else if (k === 'shelf') shelfView(); else if (k === 'marks') navView('marks'); else if (k === 'licences') sources(); else hideLayer();
  } catch (e) { console.error(e); main.innerHTML = `<div class="rd"><p class="note">${z('没有载入成功，请检查网络后重试。', 'Could not load. Check the connection and try again.')}</p><button class="btn" data-act="reload">${z('重试', 'Try again')}</button></div>`; }
}
const page = (title, html, back) => { const b = showLayer(esc(title), html, { closeLabel: t('close'), back, backLabel: t('contents'), extra: atHome() ? '' : `<button class="ib" data-act="home" aria-label="${z('首页', 'Home')}">${ic('home')}</button>` }); b.scrollTop = 0; return b; };
function setTop() { if (atHome()) { $('#dock .dr').innerHTML = `<button class="pl" data-go="nav"><span>${t('contents')}</span>${ic('down')}</button><button class="ib" data-act="settings" aria-label="${t('settings')}"><span class="aa">Aa</span></button>`; return; } $('#dock .dr').innerHTML = `<button class="pl" data-go="c-${cur.c}" aria-label="${t('contents')}"><span>${esc(cur.name)}</span>${ic('down')}</button><button class="ib nt1 ${K ? 'on' : ''}" data-act="pnote" aria-label="${t('notes')}">${isZh() ? '注' : ic('note')}</button><button class="ib ${marked() >= 0 ? 'on' : ''}" data-act="mark" aria-label="${t('bookmark')}">${ic('mark')}</button><button class="ib" data-act="settings" aria-label="${t('settings')}"><span class="aa">Aa</span></button>`; }
const marked = () => S.marks.findIndex(m => m.u === cur.u);

// ---------- finding a place ----------
const GROUPS = [['sutta', '经藏', 'Sutta Piṭaka', ['dn', 'mn', 'sn', 'an', 'dhp', 'snp', 'ud', 'iti', 'thag', 'thig'], ['kp', 'vv', 'pv', 'tha-ap', 'thi-ap', 'bv', 'cp', 'ja', 'mnd', 'cnd', 'ps', 'ne', 'pe', 'mil']], ['vinaya', '律藏', 'Vinaya Piṭaka', ['pli-tv-bu-pm', 'pli-tv-bi-pm', 'pli-tv-bu-vb', 'pli-tv-bi-vb', 'pli-tv-kd', 'pli-tv-pvr'], []], ['abhidhamma', '论藏', 'Abhidhamma Piṭaka', ['ds', 'vb', 'dt', 'pp', 'kv', 'ya', 'patthana'], []]];
const tabs = tab => `<button class="fld" data-go="search">${ic('search')}${z('搜经名、经文，或输入“中部10”', 'Search, or type “mn10”')}</button><div class="tabs2" role="tablist">${[['books', z('经卷', 'Books')], ['topics', z('从处境读起', 'By situation')], ['terms', t('glossary')], ['marks', t('bookmarks')]].map(([k, n]) => `<button role="tab" data-nt="${k}" aria-selected="${k === tab}">${esc(n)}</button>`).join('')}</div>`;
// the shelf: one cover for each version, the one being read first; another one, when tapped, takes its place
const bookCover = v => cover(v, x => convert(x, S.script), han);
// Versions always stand in the same place: those in the reader's language first, then the original and the other languages. The one being read is only marked.
function shelfView() {
  const all = Object.keys(VNAME), of = l => all.filter(v => (CO(v) ? 'zh' : v) === l), me = S.lang.slice(0, 2), own = of(me), G = [[z('中文', LANGS.find(x => x[0] === S.lang)[1]), own]]; 
  const rest = all.filter(v => !G.some(g => g[1].includes(v)) && v !== 'pli'); G.push([z('巴利原文与其他语言', 'Pali and other languages'), ['pli', ...rest]]);
  const b = page(z('书架', 'Versions'), `<p class="hint">${z('选好的版本会一直用下去，不用每次选。想几个版本一起看，在经文页的 Aa 里加对照。', 'Your choice is kept until you change it. To read versions side by side, add them under Aa in the text.')}</p>${G.filter(g => g[1].length).map(([n, L]) => `<p class="gt">${esc(n)}</p><div class="shelf">${L.map(v => `<button data-act="book" data-b="${v}" aria-pressed="${v === S.vers[0]}">${bookCover(v)}<small>${v === S.vers[0] ? `<i>${z('正在读', 'Reading now')}</i>` : ''}${esc(vname(v))}</small></button>`).join('')}</div>`).join('')}`);
  fitCovers(b); const x = b.querySelector('[aria-pressed=true]'); if (x) { const t = x.getBoundingClientRect(), h = b.getBoundingClientRect(); if (t.bottom > h.bottom - 20) b.scrollTop += t.top - h.top - h.height * .3; }
}
function navView(tab) {
  let h = ''; const it = c => `<button class="item" data-go="c-${c}"><b>${esc(bookName(c))}</b>${isZh() ? ` <i>${esc(PALI_NAME[c])}</i><small>${esc(ZB[c]?.d || '')}</small>` : `<small>${esc(BOOKS[c].en || '')}</small>`}</button>`;
  if (tab === 'books') h = GROUPS.map(([, zh, en, a, b]) => `<p class="gt">${z(zh, en)}</p>${a.filter(c => BOOKS[c]).map(it).join('')}${b.length ? `<details class="g" ${b.includes(cur.c) ? 'open' : ''}><summary><span>${z('小部的其他经典', 'Other minor books')}</span></summary>${b.filter(c => BOOKS[c]).map(it).join('')}</details>` : ''}`).join('');
  else if (tab === 'topics') h = TOPICS.map(x => `<button class="item big" data-go="t-${x.id}"><b>${z(x.zh, x.en)}</b></button>`).join('') + `<div class="btns"><button class="btn" data-act="tell">${z('说说你的处境', 'Say it in your own words')}</button></div>`;
  else if (tab === 'terms') h = `<p class="hint">${z('经文里最常见、也最容易望文生义的词。', 'The words that matter most, and are most easily misread.')}</p>` + GLOSS.map(g => `<button class="item" data-term="${esc(g.id)}"><b>${esc(isZh() ? g.zh : g.en)}</b> <i>${esc(convert(g.id, S.script))}</i>${isZh() ? `<small>${esc(g.short)}</small>` : ''}</button>`).join('');
  else h = S.marks.map((m, k) => `<div class="mk"><button class="item" data-go="${to(m.u, m.s)}"><b>${esc(m.t)}</b><small>${esc(refname(m.u))}</small></button><button class="ib" data-unmark="${k}" aria-label="${t('del')}">${ic('x')}</button></div>`).join('') || `<p class="hint">${z('还没有书签。阅读时点底部的书签图标即可添加。', 'No bookmarks yet. Tap the bookmark icon while reading.')}</p>`;
  page(z('翻到哪里', 'Go to'), tabs(tab) + h);
}
async function contents(c) {
  if (!layerOpen()) page(bookName(c), `<p class="dots">${t('loading')}</p>`, 'nav');
  const d = await toc(c), m = ZB[c] || {};
  const row = x => { const n = x[0].slice(c.length).replace(/^-/, ''), b = !isZh() && d.blurb[x[0]]; return `<button class="item row" data-go="r-${enc(x[0])}" ${x[0] === cur.u ? 'id="here"' : ''}><span class="no">${esc(n)}</span><span><b>${esc(title(x))}</b> <i>${esc(convert(x[1] === title(x) ? '' : x[1], S.script))}</i>${b ? `<small>${esc(b)}</small>` : ''}</span></button>`; };
  const holds = x => x.length < 5 ? x[0] === cur.u : x[4].some(holds);
  const tree = (L, dep) => L.map(x => x.length < 5 ? row(x) : (x[4].length === 1 && x[4][0].length < 5 ? row(x[4][0]) : `<details class="g" ${L.length < 4 && dep < 1 || holds(x) ? 'open' : ''}><summary><span${pi(title(x))}>${esc(title(x))}</span><i>${esc(convert(title(x) === x[1] ? '' : x[1], S.script))}</i></summary>${tree(x[4], dep + 1)}</details>`)).join('');
  const langs = ['pli', ...BOOKS[c].langs].filter(v => VNAME[v]).map(vname).join(z('、', ', '));
  const b = page(bookName(c), tabs('books') + `<div class="pt"><p>${isZh() ? esc(m.d || '') : esc(PALI_NAME[c] + ' · ' + (BOOKS[c].en || ''))}</p><p class="hint">${z('可读版本：', 'Available in: ')}${esc(langs)}</p>${m.start?.length ? `<div class="btns">${m.start.map(u => { const it = d.list[d.ix.get(u)]; return it ? `<button class="btn s2" data-go="r-${enc(u)}">${esc(title(it))}</button>` : ''; }).join('')}</div>` : ''}</div>${tree(d.tree, 0)}`, 'nav');
  const e = $('#here'); if (e) b.scrollTop = Math.max(0, e.getBoundingClientRect().top - b.getBoundingClientRect().top - b.clientHeight * .35);
}

// ---------- reader ----------
const pack = async (lang, c, d, i) => get(`${lang}/${c}-${d.pack[i]}.json`);
const hasV = (d, v, i) => v === 'pli' || d.has[v] === '*' || (d.has[v] || []).includes(i);
function paliHTML(s) { return esc(s).replace(/_/g, '').replace(WORD_RE, w => `<span class="w"${S.script === 'latn' ? '' : ` data-w="${w}"`}>${S.script === 'latn' ? w : convert(w, S.script)}</span>`); }
const pi = s => /[\u3400-\u9fff]/.test(s) || !isZh() ? '' : ' lang="pi"';  // a title that exists only in Pali
const latHTML = s => esc(s).replace(/_([^_]+)_/g, '<em>$1</em>').replace(/_/g, '');
const PN = /^[※〇一二三四五六七八九十百～、．\s]+$/;  // paragraph numbers of the printed Chinese edition
// Our versions are matched to the Pali by the numbers both sides carry. Where a version only has a number every few paragraphs,
// the whole stretch is shown side by side as one block, so that nothing is claimed to match that has not been checked.
const TN = /（(?:义注|注|此处|本经的回答|译注)[^（）]*）/g;
let rid = 0;
async function reader(u, seg, force) {
  const c = colOf(u); if (cur && cur.u === u && !force) { if (seg) jumpSeg(seg); return; }
  const me = ++rid, slow = setTimeout(() => me === rid && (main.innerHTML = `<div class="rd"><p class="dots">${t('loading')}</p></div>`), 350);
  let d, i, it, vers, lack, sub = null, D = {}, nt;
  try {
    d = await toc(c); i = d.ix.get(u);
    if (i === undefined) { const n = +u.replace(/^.*?(\d+)$/, '$1'), pre = u.replace(/\d+$/, ''); i = d.list.findIndex(x => { const m = x[0].match(/^(.*?)(\d+)-(\d+)$/); return m && m[1] === pre && n >= +m[2] && n <= +m[3]; }); if (i < 0) { if (!cur) await reader(FIRST); clearTimeout(slow); return contents(c); } u = d.list[i][0]; if (cur?.u === u && !force) { clearTimeout(slow); return; } }
    it = d.list[i]; vers = S.vers.filter(v => VNAME[v] && hasV(d, v, i)); lack = S.vers.filter(v => VNAME[v] && !hasV(d, v, i));
    if (!vers.some(v => v !== 'pli') && lack.length) { sub = (isZh() ? ['zhm', 'zh', 'en'] : ['en']).find(v => hasV(d, v, i)); if (sub) vers.unshift(sub); }
    if (!vers.length) vers = ['pli'];
    const need = [...new Set(['pli', ...vers])], got = await Promise.all(need.map(v => pack(v, c, d, i))); need.forEach((v, k) => D[v] = got[k][u]);
    if (vers.some(CO)) await loadHan(); nt = d.has.nt && hasV(d, 'nt', i) ? (await pack('nt', c, d, i).catch(() => ({})))[u] : null;
  } finally { clearTimeout(slow); } if (me !== rid) return;
  const ex = isZh() ? EXPL[u] : null, segs = D.pli;
  // the paragraphs of the Pali
  const B = []; const h1 = segs.findIndex(s => s[1] === 'h1'); let from = h1 >= 0 ? h1 + 1 : segs.findIndex(s => !['d'].includes(s[1])); if (from < 0) from = 0; if (h1 > 12 || h1 === segs.length - 1) from = 0;
  for (let k = from; k < segs.length; k++) { const s = segs[k], kd = s[1]; if (!B.length || (kd && kd !== 'l')) B.push({ a: k, b: k + 1, k: kd || 'p' }); else B[B.length - 1].b = k + 1; }
  // the paragraphs of the versions that are not cut like the Pali; opening titles repeat the heading of the page and are left out
  const cs = vers.filter(CO), Z = {}, CUT = {}, own = new Set(B.map(b => b.a)); let cutS = '';
  for (const v of cs) { let on = v === 'zhm'; const L = []; for (const [n, [k, kd, x, ct]] of D[v].entries()) { if (k === null) { if (kd === 's') cutS = x; continue; } if (kd !== 'h') on = true; if (!on) continue; L.push({ n, k, kd, x, ct: ct || [] }); } if (v === 'zhm' && L[0]?.kd === 'h' && L.length > 1 && (fold(L[0].x).startsWith(fold(it[3] || '~')) || fold(L[0].x).includes(fold(it[1] || '~')))) L.shift();
    // CUT: Pali segment -> [paragraph, place in it] where this version surely stands level with the Pali
    CUT[v] = new Map(); let was = -1; for (const x of L) { if (x.kd !== 'h' && !PN.test(x.x) && x.k > was) { CUT[v].set(x.k, [x.n, 0]); was = x.k; } for (let q = 0; q < x.ct.length; q += 2) CUT[v].set(was = x.ct[q + 1], [x.n, x.ct[q]]); } Z[v] = L; }
  // rows: a new one begins with a paragraph of the Pali or of a Chinese version, and only where every version shown can be cut
  const kindAt = k => B[B.findLastIndex(b => b.a <= k)]?.k || 'p', head = k => !own.has(k) ? false : kindAt(k)[0] === 'h'; let G = B.map(b => b.a);
  if (cs.length) { const want = new Set(own); for (const v of cs) for (const [k, [, o]] of CUT[v]) if (!o && kindAt(k) !== 'v') want.add(k); G = [B[0].a]; for (const k of [...want].sort((a, b) => a - b)) if (k > B[0].a && cs.every(v => CUT[v].has(k))) { let q = k; while (q > G[G.length - 1] && own.has(q) && B.findIndex(b => b.a === q) > 0 && head(B[B.findIndex(b => b.a === q) - 1].a)) q = B[B.findIndex(b => b.a === q) - 1].a; if (q > G[G.length - 1]) G.push(q); } }
  // a paragraph that runs over the edge of a row is shown in two pieces; the pieces after the first are numbered n.01, n.02 …
  const last = segs.length; for (const v of cs) { const at = new Map(); if (vers.length > 1) for (const g of G) { let k = g; while (k < last && !CUT[v].has(k)) k++; const c = CUT[v].get(k); if (c?.[1]) at.set(c[0], [...(at.get(c[0]) || []), [c[1], k]]); } Z[v] = Z[v].flatMap(x => { const P = [[0, x.k], ...(at.get(x.n) || [])]; return P.map(([o, k], q) => ({ n: q ? +(x.n + q / 100).toFixed(2) : x.n, k, kd: x.kd, x: x.x.slice(o, P[q + 1]?.[0]) })); }); }
  cur = { u, c, d, i, it, D, vers, nt, ex, segs, B, Z }; face(document.documentElement);
  const fine = (v, b) => { const pi = v === 'pli', T = pi ? segs.map(s => s[2]) : D[v].t, verse = b.k === 'v'; let out = '';
    for (let k = b.a; k < b.b; k++) { const x = T[k]; if (!x) continue; const n = !pi && v === 'en' && nt && nt[k] ? '<span class="nt">*</span>' : ''; const h = `<span class="s" data-i="${k}">${pi ? paliHTML(x) : latHTML(x)}${n}</span>`; out += verse ? `<span class="ln">${h}</span>` : h + ' '; } return out; };
  const key = k => c === 'dhp' ? segs[k][0] : segs[k][0].split(':').pop(), dot = ks => `<button class="lt" data-act="plain" data-ks="${ks}" aria-label="${t('plain')}"></button>`, note = k => `<div class="r ex" data-k="${k}">${esc(ex.parts[key(k)])}</div>`;
  const cols = S.layout === 'cols' && vers.length > 1 && innerWidth >= 700;
  const body = G.map((g, n) => {
    const e = G[n + 1] ?? last, F = B.filter(b => b.b > g && b.a < e).map(b => ({ a: Math.max(b.a, g), b: Math.min(b.b, e), k: b.k })), parts = []; if (ex) for (let k = F[0].a; k < F[F.length - 1].b; k++) if (ex.parts[key(k)]) parts.push(k); let left = [...parts];
    // side by side, the headings a row opens with get a line of their own, so that the text of every column starts level
    const HD = /^(?:<p class="(?:h|ph|pn)".*?<\/p>)+/s, lev = h => !cols ? h : `<div class="hh">${h.match(HD)?.[0] || ''}</div><div class="bb">${h.replace(HD, '')}</div>`;
    const rows = vers.map((v, vi) => { let h = '';
      if (CO(v)) { const P = Z[v].filter(x => x.k < e && (n === 0 || x.k >= g)), dt = P.map(() => ''); if (!vi && P.length) { const no = []; for (const k of left) { const e = est(v, k), q = e?.sure ? P.findIndex(x => x.n === e.x.n) : -1; if (q < 0) no.push(k); else dt[q] += S.inline ? `</p>${note(k)}<p hidden>` : dot([k]); } if (!S.inline && no.length) dt[dt.length - 1] += dot(no); left = S.inline ? no : []; }
        h = P.map((x, q) => `<p class="${PN.test(x.x) ? 'pn' : x.kd}" data-i="${x.k}" data-q="${x.n}">${esc(han(v, x.x)).replace(TN, m => `<small class="tn">${m}</small>`).replace(/(&[a-z]+;|[^>])$/u, m => dt[q] && !S.inline ? `<span class="nb">${m}${dt[q]}</span>` : m + dt[q])}</p>`).join(''); return h ? `<div class="r co ${v}" lang="zh" data-x="${v}">${lev(h)}</div>` : cols ? '<div></div>' : ''; }
      for (const b of F) { let s = fine(v, b); if (!s) continue; if (!vi && !S.inline) { const m = left.filter(k => k >= b.a && k < b.b); s += m.map(k => dot([k])).join(''); left = left.filter(k => !m.includes(k)); } h += F.length > 1 ? `<p class="${b.k[0] === 'h' ? 'ph' : ''}">${s}</p>` : s; }
      return h ? `<div class="r ${v === 'pli' ? 'pi' : 'lat'}" lang="${v === 'pli' ? 'pi' : v}" data-x="${v}">${lev(h)}</div>` : cols ? '<div></div>' : ''; }).join('');
    if (!rows.replace(/<div><\/div>/g, '')) return ''; const k0 = F[0].k;
    return `<div class="b ${F.length > 1 ? 'g' : k0[0] === 'h' ? 'h' : k0}" data-a="${F[0].a}" data-b="${F[F.length - 1].b}" style="--n:${vers.length}">${rows}${S.inline ? left.map(note).join('') : ''}</div>`;
  }).join('');
  const au = vers.map(v => v === 'pli' ? z('巴利原文：大结集版（Mahāsaṅgīti，SuttaCentral 整理）', 'Pali: Mahāsaṅgīti edition (SuttaCentral)') : v === 'zhm' ? z('中文白话：智能化巴利三藏（智宁居士主持，AI 翻译，CC BY-NC-SA 4.0）。与巴利逐段对照，由程序对齐，小标题是译者加的', 'Plain modern Chinese: AIPali, AI-translated under the direction of Zhining (CC BY-NC-SA 4.0); aligned with the Pali paragraph by paragraph by a program') : v === 'zh' ? z('中文：元亨寺《汉译南传大藏经》（CBETA）。与巴利逐段对照，由程序对齐，把握不大的地方并成大段', 'Chinese: Yuan Heng Temple edition (CBETA), aligned with the Pali paragraph by paragraph by a program; where it is not sure, larger blocks are shown') : `${vname(v)}: ${esc(AUTHOR[D[v].a] || D[v].a)}`).join(z('；', '; '));
  const p = d.list[i - 1], n = d.list[i + 1], T1 = title(it), crumb = refname(u), T2 = ex ? ex.title : T1; cur.name = isZh() && ex ? ex.title : T1 || crumb;
  main.innerHTML = `<article class="rd ${cols ? 'cols' : ''} ${vers.length === 1 ? 'one' : ''}"><header class="hd"><div class="c">${esc(crumb)}</div><h1${pi(T2)}>${esc(T2)}</h1><div class="p">${esc(convert(it[1] === T1 ? '' : it[1], S.script))}</div>${ex ? `<button class="p u lead" data-act="intro">${hans('先看导读')}</button>` : ''}</header>
  ${lack.length ? `<p class="note">${z(`这一篇没有${lack.map(vname).join('、')}。${sub ? `先显示${vname(sub)}。` : ''}`, `Not available here: ${lack.map(vname).join(', ')}.${sub ? ` Showing ${vname(sub)} instead.` : ''}`)}</p>` : ''}${cutS ? `<p class="note">${hans('这一篇的白话译本有删节，完整内容请对照巴利文。')}</p>` : ''}
  ${ex && S.inline ? `<div class="intro"><b>${hans('导读')}</b>${esc(ex.intro)} <small>${hans('（本 App 编写，不是经文）')}</small></div>` : ''}${body || `<p class="note">${z('原典在这里省略了正文：比丘尼的这几条与比丘戒相同，请看“比丘经分别”。', 'The text is abridged here: these rules are shared with the monks; see the Bhikkhuvibhaṅga.')}</p>`}
  <p class="credit">${au}</p><nav class="nav">${p ? `<button data-flip="-1"><small>${z('上一篇', t('prev'))}</small>${esc(title(p) || refname(p[0]))}</button>` : ''}${n ? `<button data-flip="1"><small>${z('下一篇', t('next'))}</small>${esc(title(n) || refname(n[0]))}</button>` : ''}</nav></article>`;
  Object.assign(cur, { prev: p, next: n }); document.title = `${T1 || crumb} · ${appName()}`; S.last = { u, t: T1 || crumb, s: seg || null }; save(); setTop(); resetPage(); layout(); if (!comp?.reading()) hide(); if (K) unpick(); if (comp?.isOpen()) comp.refresh(); teach();
  if (seg) jumpSeg(seg, true); else toTop();
}
async function turnTo(u, s) { try { history.replaceState(null, '', '#' + to(u, s)); } catch {} await reader(u, s); }
const segIx = s => cur.segs.findIndex(x => x[0] === s || x[0].split(':').pop() === s), segId = k => cur.segs[k][0].includes(':') && cur.c === 'dhp' ? cur.segs[k][0] : cur.segs[k][0].split(':').pop();
// Where a version has one number for many paragraphs, the paragraph that holds segment k is known only for texts set by hand (zp);
// elsewhere it is estimated from the length of the text before it, and the reader is told that it is approximate.
function estIn(L, sg, k, zp, id) { L = L.filter(x => x.kd !== 'h' && !PN.test(x.x)); if (!L.length) return null; let hand = zp && L.find(x => x.n === zp[id(k)]); if (hand) hand = L.findLast(x => Math.floor(x.n) === hand.n && x.k <= k) || hand; if (hand) return { x: hand, sure: true }; const st = Math.max(L[0].k, ...L.map(x => x.k).filter(x => x <= k)), M = L.filter(x => x.k === st); if (M.length === 1) return { x: M[0], sure: true };
  const nx = Math.min(sg.length, ...L.map(x => x.k).filter(x => x > st)), len = (a, b) => { let n = 0; for (let j = a; j < b; j++) n += sg[j][2].length; return n; }, f = (len(st, k) + (sg[k]?.[2].length || 0) / 2) / (len(st, nx) || 1), all = M.reduce((s, x) => s + x.x.length, 0); let c = 0; for (const x of M) { c += x.x.length; if (c >= f * all) return { x, sure: false }; } return { x: M[M.length - 1], sure: false }; }
const est = (v, k) => estIn(cur.Z[v] || [], cur.segs, k, v === 'zhm' && cur.ex?.zp, j => segId(j));
const blockAt = k => [...main.querySelectorAll('.b')].reverse().find(b => +b.dataset.a <= k);
// the paragraph or sentence of the first version that holds segment k
function spotOf(k) { const b = blockAt(k), v = cur.vers[0]; if (!b) return null; if (CO(v)) { const e = est(v, k); return e && main.querySelector(`.r.${v} [data-q="${e.x.n}"]`) || b; } return b.querySelector(`.r [data-i="${k}"]`) || [...b.querySelectorAll('.r:first-child [data-i]')].find(e => +e.dataset.i >= k) || b; }
const para = n => main.querySelector(`.r.co [data-q="${n}"]`);
// a place in a text: a segment number of the Pali, or p12 = paragraph 12 of the Chinese version on screen
function jumpSeg(s, now) { const m = s.match(/^p(\d+(?:\.\d+)?)$/), e = m && para(m[1]); if (!m) return jump(segIx(s), now); if (!e) return toTop(); reveal(e, now); if (now) setTimeout(() => e.isConnected && reveal(e, true), 60); mark(+e.dataset.i, null, e); }
function jump(k, now) { if (k < 0) return; const e = spotOf(k); if (!e) return; reveal(e, now); if (now) setTimeout(() => e.isConnected && reveal(e, true), 60); mark(k); }
function mark(k, w, el) { main.querySelectorAll('.on').forEach(e => e.classList.remove('on')); (el ? [el] : main.querySelectorAll(`.s[data-i="${k}"]`)).forEach(e => e.classList.add('on')); if (w) w.classList.add('on'); }
const topEl = () => { const b = topBlock(); return b && ([...(b.querySelector('.r')?.querySelectorAll('[data-i]') || [])].find(x => x.getBoundingClientRect().bottom > 104) || b); };
// the passage the talk has lit, while it can be seen
const litK = () => { const e = main.querySelector('.has .lit') || main.querySelector('.b.has'), r = e?.getBoundingClientRect(), k = e && (e.dataset.i ?? e.querySelector('[data-i]')?.dataset.i ?? e.dataset.a); return r && r.bottom > 0 && r.top < innerHeight && k !== undefined ? +k : undefined; };
const topK = () => { const e = topEl(); return e ? +(e.dataset.i ?? e.dataset.a) : 0; }, here = () => { const e = topEl(); return e?.dataset.q ? 'p' + e.dataset.q : segId(topK()); };
// lights segments a to e; pa = [version, first, last] lights those paragraphs instead
function lit(a, e, pa) { unlit(); let one = null; if (pa) for (const q of main.querySelectorAll(`.r.${pa[0]} [data-q]`)) { if (+q.dataset.q >= pa[1] && +q.dataset.q < Math.floor(pa[2]) + (pa[2] % 1 ? pa[2] % 1 + .005 : 1)) { q.classList.add('lit'); q.closest('.b').classList.add('has'); one = one || q; } }
  if (!one) for (const b of main.querySelectorAll('.b')) { const x = +b.dataset.a, y = +b.dataset.b; if (y <= a || x > e) continue; b.classList.add('has'); for (const r of b.querySelectorAll('.r:not(.ex)')) { if (r.matches('.co')) { const v = r.dataset.x, p = est(v, Math.max(a, x)), q = est(v, Math.min(e, y - 1)); if (p && q) for (const o of r.querySelectorAll('[data-q]')) if (+o.dataset.q >= p.x.n - (p.sure ? 0 : 1) && +o.dataset.q <= q.x.n + (q.sure ? 0 : 1)) o.classList.add('lit'); } else r.querySelectorAll('[data-i]').forEach(q => +q.dataset.i >= a && +q.dataset.i <= e && q.classList.add('lit')); } one = one || b.querySelector('.lit'); }
  main.querySelectorAll('.has').forEach(b => b.classList.toggle('long', b.offsetHeight > innerHeight)); document.body.classList.add('focus'); reveal(one || blockAt(a)); }
function litEl(el) { unlit(); if (!el?.isConnected) return; el.classList.add('lit'); el.closest('.b').classList.add('has', ...(el.closest('.b').offsetHeight > innerHeight ? ['long'] : [])); document.body.classList.add('focus'); reveal(el); }
function unlit() { document.body.classList.remove('focus'); main.querySelectorAll('.lit,.has').forEach(e => e.classList.remove('lit', 'has', 'long')); }
let stm; const moved = () => { if (paged()) hideBar(); clearTimeout(stm); stm = setTimeout(() => { if (cur && S.last?.u === cur.u) { S.last.s = atStart() ? null : here(); save(); } }, 400); };

// ---------- dictionary ----------
const POS = { masc: '阳性名词', fem: '阴性名词', nt: '中性名词', adj: '形容词', adv: '副词', pr: '动词（现在）', aor: '动词（过去）', pp: '过去分词', prp: '现在分词', ptp: '应……的（分词）', app: '主动过去分词', abs: '“……之后”', ger: '“……之后”', ind: '不变词', pron: '代词', card: '数词', ordin: '序数词', opt: '动词（祈愿）', imp: '动词（命令）', fut: '动词（将来）', cond: '动词（条件）', inf: '不定式', sandhi: '连写', root: '词根', prefix: '前缀', suffix: '后缀', cs: '连接词', abbrev: '缩写', idiom: '惯用语', perf: '动词（完成）', imperf: '动词（过去）', letter: '字母', ve: '动词', var: '异读', caus: '使役' };
let dix = null;
async function raw(w) { dix = dix || await get('dict/index.json'); let a = 0, b = dix.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (dix[m] <= w) a = m; else b = m - 1; } if (dix[0] > w) return null; const d = await get(`dict/${a}.json`); return d.f[w] || d.z[w] ? { s: (d.f[w] || []).map(i => d.s[i]), z: d.z, self: d.z[w] } : null; }
const norm = w => w.toLowerCase().replace(/ṃ/g, 'ṁ');
async function look(word) {
  const w = norm(word); let r = await raw(w);
  // standing alone, “ti” closes a quotation (short for iti); it is hardly ever the number or the verb ending, which the dictionary lists beside it
  if (w === 'ti' && r) r = { s: [...r.s].sort((a, b) => / ind\./.test(b) - / ind\./.test(a)), z: { ...r.z, ti: '' }, self: '引语到此结束的标记，iti（如是）的短形' };
  if (w === 'te' && r) r = { ...r, self: '那些、他们；也可以是“你”（被你、给你、你的），看上下文' };
  if (r) return { w, r };
  const tries = []; if (/nti$/.test(w)) tries.push([w.slice(0, -3) + 'ṁ', 'iti']); if (/ti$/.test(w)) { const b = w.slice(0, -2); tries.push([b, 'iti'], [b.replace(/ā$/, 'a'), 'iti'], [b.replace(/ī$/, 'i'), 'iti'], [b.replace(/ū$/, 'u'), 'iti']); }
  if (/ñca$/.test(w)) tries.push([w.slice(0, -3) + 'ṁ', 'ca']); if (/ca$/.test(w)) tries.push([w.slice(0, -2), 'ca']); if (/pi$/.test(w)) tries.push([w.slice(0, -2), 'api']); if (/mpi$/.test(w)) tries.push([w.slice(0, -3) + 'ṁ', 'api']); if (/^na/.test(w)) tries.push([w.slice(2), 'na']); if (/ī$/.test(w)) tries.push([w.slice(0, -1) + 'i', '']); if (/ā$/.test(w)) tries.push([w.slice(0, -1) + 'a', '']);
  for (const [b, x] of tries) if (b.length > 1 && (r = await raw(b))) return { w, r, base: b, x };
  for (let k = w.length - 3; k > 3; k--) { const a = await raw(w.slice(0, k)); if (a) { const b = await raw(w.slice(k)); if (b) return { w, r: { s: [...a.s.slice(0, 6), ...b.s.slice(0, 6)], z: { ...a.z, ...b.z } }, base: w.slice(0, k), x: w.slice(k) }; } }
  return { w, r: null };
}
function group(r) { const m = new Map(); for (const s of r.s) { const g = s.match(/^(.+?)(?: \d[\d.]*)?: (?:([a-z]+)\.)? ?(.*)$/); if (!g) { if (s.includes(' + ')) m.set('+' + s, { split: s }); continue; } const k = g[1]; if (!m.has(k)) m.set(k, { l: k, p: [], n: [], ety: '' }); const o = m.get(k); const ety = (g[3].match(/\[(.*)\]\s*$/) || [])[1] || ''; if (ety && !o.ety) o.ety = ety; if (g[2] && !o.p.includes(g[2])) o.p.push(g[2]); const d = g[3].replace(/\s*\[.*\]\s*$/, '').replace(/[‹›]/g, ''); if (!o.n.includes(d)) o.n.push(d); } return [...m.values()]; }
const zhOf = s => s && s !== '-' ? hans(t2s(s.replace(/^\*/, '').replace(/[，（(\s]+$/, ''))) : '';
const gterm = l => glossIx.get(l);
const short = (r) => { if (!r) return ''; const g = group(r); if (isZh()) { const self = zhOf(r.self); if (self) return self; const a = g.filter(x => x.l).map(x => gterm(x.l)?.zh || zhOf(r.z[x.l])).filter(Boolean); if (a.length) return a[0].split(/[。（(]/)[0].slice(0, 40); } const x = g.find(x => x.l); return x ? x.n[0].split(';').slice(0, 2).join('; ') : g[0]?.split || ''; };
function wordCard(res) {
  const { w, r, base, x } = res; let h = `<h2 class="wd">${esc(convert(w, S.script))}</h2>${S.script === 'latn' ? '' : `<div class="ro">${esc(w)}</div>`}`;
  if (!r) return h + `<p class="hint">${z('词典里没有这个词形，多半是复合词或人名。可以问 AI 把它拆开讲。', 'This form is not in the dictionary; it is probably a compound or a name. The AI can take it apart for you.')}</p>`;
  if (base) h += `<p class="hint">${esc(x ? `${base} + ${x}` : base)}</p>`;
  const G = group(r), T = [...new Set([w, base, ...G.map(g => g.l)].map(gterm).filter(Boolean))];
  if (isZh()) { const zz = zhOf(r.self); if (zz && !T.length) h += `<p class="gz">${esc(zz)}</p>`; T.slice(0, 1).forEach(g => h += `<p class="gz">${esc(g.short)}</p><button class="btn s2" data-term="${esc(g.id)}">${esc(z(`“${g.zh}”详解`, g.zh))}</button>`); }
  h += G.map(g => g.split ? `<p class="hint">${z('由', 'From ')} ${esc(g.split)} ${z('连写而成', '')}</p>` : `<div class="lm"><h3>${esc(convert(g.l, S.script))}<small>${esc(isZh() ? hans(g.p.map(p => POS[p] || p).join('、')) : g.p.join(', '))}</small></h3>${isZh() && r.z[g.l] ? `<div class="gz" style="font-size:16.5px;margin:4px 0">${esc(zhOf(r.z[g.l]))}</div>` : ''}<ol>${g.n.slice(0, 8).map(n => `<li>${esc(n)}</li>`).join('')}</ol>${g.ety ? `<div class="et">${esc(g.ety)}</div>` : ''}</div>`).join('');
  return h + `<p class="hint" style="margin-top:18px">${z('英文释义：Digital Pāḷi Dictionary。中文释义：《巴汉词典》（大马比丘译）与本 App 补充。', 'Digital Pāḷi Dictionary (CC BY-NC-SA 4.0)')}</p>`;
}

// ---------- a tapped passage ----------
// A tap only lights the passage up. The notes wait behind a button, and the light answers questions about it.
// K: { i, sel, n, open(): the notes, x: { t, g, open() } a word or term under the finger }
let K = null;
// p.at is where the tapped word stands: its short meaning is shown right there
function pick(p, el) {
  K = p; const x = p.x, g = $('#gl'), lift = () => parseFloat(document.documentElement.style.getPropertyValue('--lift')) || 0, was = lift(), y0 = scrollY; g.hidden = !x; show(); $('#dock .nt1')?.classList.add('on'); if (el) clear(el); if (!x) return;
  g.innerHTML = `<button data-act="pword"><b>${esc(x.t)}</b><span>${esc(x.g || '')}</span></button>`; p.place = () => { const a = p.at, h = g.offsetHeight; g.style.left = Math.max(12, Math.min(document.documentElement.clientWidth - g.offsetWidth - 12, (a.left + a.right) / 2 - g.offsetWidth / 2)) + 'px'; g.style.top = y0 + lift() - was + (a.top - h - 8 < 8 ? a.bottom + 8 : a.top - h - 8) + 'px'; }; p.place();
}
// Said once, the first time scripture stands open.
let teaching = 0; function teach() { if (S.dbl) return; clearTimeout(teaching); teaching = setTimeout(() => { if (S.dbl || atHome() || P || comp?.isOpen() || comp?.reading()) return; S.dbl = 1; save(); toast(t('dbl'), 5500); }, 1100); }
function unpick() { K = null; $('#gl').hidden = true; $('#dock .nt1')?.classList.remove('on'); mark(NaN); }

// What the reader points at, for the talk: the passage last tapped, while it can be seen, and what stands in the box about it.
function picked() {
  if (atHome() || !K) return null; const note = P && !P.sys, r = (main.querySelector('.s.on,.co .on') || spotOf(K.i))?.getBoundingClientRect(); if (!note && !(r && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth)) return null;
  const box = note ? $('.pb', panel)?.innerText : K.x ? `${K.x.t}: ${K.x.g || ''}` : ''; return { k: K.i, sel: K.sel, n: K.n, box: (box || '').replace(/\s+/g, ' ').trim().slice(0, 900) };
}

// ---------- the sheet ----------
let P = null, halfPanel = null;
function openPanel(o) { P = o; panel.hidden = false; document.body.classList.add('pan'); document.body.classList.toggle('noted', !!K && !o.sys); drawPanel(); if (o.i !== undefined && !wide()) setTimeout(() => P === o && reveal(o.el || spotOf(o.i), 'if'), 60); }
function closePanel() { panel.hidden = true; halfPanel?.half(); P = null; document.body.classList.remove('pan', 'noted'); }
const frame = (tabs, body, foot = '') => { const y = $('.pb', panel)?.scrollTop, same = panel.dataset.k === (P?.key || ''); panel.dataset.k = P?.key || ''; panel.innerHTML = `<div class="ph"><i class="grab"></i><div class="tabs" role="tablist">${tabs}</div><button class="x" data-act="close" aria-label="${t('close')}">${ic('x')}</button></div><div class="pb">${body}</div>${foot}`; if (same && P?.key) $('.pb', panel).scrollTop = y; };
const askBar = () => `<div class="pf"><button data-act="readhere">${z('从这里读给我听', 'Read aloud from here')}</button></div>`;
const segText = (v, k) => { if (!cur?.D[v]) return ''; if (v === 'pli') return cur.segs[k]?.[2] || ''; if (CO(v)) { const L = (cur.Z[v] || []).filter(x => x.kd !== 'h' && !PN.test(x.x)), m = Math.max(-1, ...L.map(x => x.k).filter(x => x <= k)); return L.filter(x => x.k === m).map(x => han(v, x.x)).join(' '); } return cur.D[v].t[k] || ''; };
const partOf = o => o.parts ? o.parts.map(k => [k, cur.ex.parts[cur.c === 'dhp' ? cur.segs[k][0] : segId(k)]]) : o.txt || !cur.ex ? null : (x => x ? [[o.i, x]] : null)(nearPart(o.i));
const mainV = () => cur.vers.find(v => v !== 'pli') || 'pli', quote = o => o.txt || segText(mainV(), o.i);
async function drawPanel() {
  if (!P) return; const me = P;
  if (P.view) return P.view();
  const k = P.i, tabs = [['word', z('词义', 'Word')], ['words', P.txt ? z('巴利原文', 'Pali') : t('words')]];
  const part = partOf(P); if (part) tabs.unshift(['plain', t('plain')]);
  if (cur.nt && noteFor(k)) tabs.push(['nt', t('notes')]);
  if (!P.word) tabs.splice(tabs.findIndex(x => x[0] === 'word'), 1);
  if (!tabs.some(x => x[0] === P.tab)) P.tab = P.word ? 'word' : part ? 'plain' : 'words';
  const th = tabs.map(([id, n]) => `<button role="tab" aria-selected="${id === P.tab}" data-tab="${id}">${esc(n)}</button>`).join('');
  const q = `<p class="qt">${latHTML(quote(P).slice(0, 300))}</p>`;
  frame(th, `<p class="dots">${t('loading')}</p>`); let h = '';
  if (P.tab === 'word') h = q + wordCard(await look(P.word));
  else if (P.tab === 'plain') h = q + `<div class="card">${part.map(([j, x]) => `<p style="font-size:17px">${part.length > 1 ? `<small class="tn">${esc(segId(j).split(':').pop())}</small> ` : ''}${esc(x)}</p>`).join('')}<p class="hint">${hans('本 App 编写的白话解读，初稿，欢迎指正。')}</p></div>`;
  else if (P.tab === 'words') {
    if (P.txt) { const b = blockAt(k), s = cur.segs.slice(+b.dataset.a, +b.dataset.b).filter(x => x[2]); h = q + `<p class="hint">${z('对应的巴利原文。点任何一个词看意思。', 'The Pali of this passage. Tap any word.')}</p>${s.map(x => `<p class="ptx" lang="pi">${paliHTML(x[2])}</p>`).join('')}`; } else {
    const W = [...new Set((cur.segs[k][2].match(WORD_RE) || []).map(norm))].slice(0, 80), R = await Promise.all(W.map(w => look(w)));
    h = q + `<div class="ww">${R.map(r => `<button data-word="${esc(r.w)}"><span class="a">${esc(convert(r.w, S.script))}</span><span class="g">${esc(short(r.r) || '—')}</span></button>`).join('')}</div>`; }
  } else if (P.tab === 'nt') h = q + `<div class="card">${noteFor(k).split(' | ').map(p => `<p>${latHTML(p)}</p>`).join('')}<p class="hint">Bhikkhu Sujato / Bhikkhu Brahmali, SuttaCentral (CC0)</p></div>`;
  if (P !== me) return; frame(th, h, askBar()); $('.tabs [aria-selected=true]', panel)?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
function noteFor(k) { if (!cur.nt) return ''; if (cur.nt[k]) return cur.nt[k]; const b = blockAt(k), a = b ? +b.dataset.a : k; for (let j = k; j >= a; j--) if (cur.nt[j]) return cur.nt[j]; return ''; }
function nearPart(k) { const p = cur.ex.parts, dh = cur.c === 'dhp'; for (let j = k; j >= 0 && j > k - 12; j--) { const x = p[dh ? cur.segs[j][0] : cur.segs[j][0].split(':').pop()]; if (x) return x; } return ''; }
function termPanel(id) { const g = GLOSS.find(x => x.id === id); if (!g) return; const enOnly = !isZh();
  openPanel({ view: async () => { const r = enOnly ? await look(g.id) : null; frame(`<button aria-selected="true">${t('glossary')}</button>`, enOnly ? `<div class="card"><h3>${esc(g.en)}</h3></div>${wordCard(r)}` : `<div class="card"><h3>${esc(g.zh)}<i>${esc(convert(g.id, S.script))}</i></h3><p class="hint">${esc(g.en)}</p><p class="one1">${esc(g.short)}</p>${g.body.map(b => `<p>${esc(b)}</p>`).join('')}${g.not_ ? `<p class="no">${hans('别误会：')}${esc(g.not_)}</p>` : ''}</div><div class="btns"><button class="btn s2" data-word="${esc(g.id)}">${hans('查巴利词典')}</button><button class="btn s2" data-find="${esc(g.id)}">${hans('在经文里找')}</button></div><p class="hint">${hans('本 App 编写，初稿。')}</p>`); } }); }
async function wordPanel(w) { if (cur && P?.i !== undefined) { P.word = w; P.tab = 'word'; return drawPanel(); } openPanel({ view: async () => frame(`<button aria-selected="true">${z('词义', 'Word')}</button>`, wordCard(await look(w))) }); }

// ---------- AI ----------
const REFRULE = 'When you point to a passage, write only its reference in double square brackets, using SuttaCentral numbers and, where you know it, the segment, for example [[sn56.11]], [[sn56.11:4.3]] or [[dhp183]]. The app then shows the reader its own text of that passage. Never write out scripture from memory, not even part of a sentence; a word or short phrase may be quoted only if it stands in the passage supplied. Leave out any reference you are not sure of.';
const SYS = guide => `You are the reading companion inside a Pali Tipitaka reading app. Reply in ${AI_LANG[S.lang]}.
How to explain: start with the point in one or two plain sentences, then unfold it with everyday examples, so that someone with no background keeps reading. Short paragraphs, no filler, no preaching.
Accuracy: never guess the meaning of a technical term from its Chinese characters or its everyday sense (for example 法, 色, 行, 想, 漏, 苦). Give the Pali word, what it meant in context, and the usual misunderstanding. Work from the Pali passage supplied; keep apart (1) what the text itself says and (2) your own reading. If you are unsure, or the passage does not answer the question, say so.
Stay with the Tipitaka: explain it from the text itself and from other passages of the Tipitaka. If something comes from a later commentary, a later school or a modern teacher, leave it out, or say clearly that it is not in the Tipitaka. Do not rank schools, and do not urge the reader to believe, join or leave anything.
References: ${REFRULE}${cur && CO(mainV()) ? ` For the text on screen, ${cur.u}, point to the numbered paragraphs of the translation instead, exactly as supplied: [[${cur.u}#12]] or [[${cur.u}#12-14]], and likewise “>> ${cur.u}#12-14”. Choose the paragraph whose words you are talking about. Never mention these numbers in your sentences; the reader does not see them.` : ''}
For serious personal distress, be kind and suggest talking to someone they trust or a professional.
Voice: the reader may be listening rather than reading, with the text open in front of them. Write the way a good teacher talks: short sentences, no headings, no tables. Keep an answer under about 150 words unless the reader asks for more.
Turning the page: a line that holds only “>> ” and one reference, for example “>> sn56.11:2.1-2.3”, makes the app turn to that passage and light it up. Put such a line first when the reader asks to be shown or taken somewhere, or before you explain a passage other than the one on screen. At most four in an answer, each on its own line. The reader then sees the words, so do not repeat them.
If the reader tells you about something in their life: first show in one or two sentences that you understood, without diagnosing or preaching. Then choose one passage that speaks to it, turn to it, say what it says in its own setting and why it may fit, and finish with one small next step or a gentle question.
Use simple Markdown only (paragraphs, bold, short lists).${guide ? `
Guided reading: you are leading the reader through one whole text, in its own order, in three to six steps, one step per reply, each under about 250 words. Begin a step with a bold line “step / total: short title”, then a “>> ” line with the reference of its opening segments, using the numbers supplied. Then: what happens or is said there, in plain words; one term that is easily misread, with the Pali; one everyday comparison; and one short question that sends the reader back to the text. Then stop and wait. If the reader answers, respond honestly to the answer first, then go on. After the last step sum up the text in three sentences and name what it leaves open.` : ''}`;
let aiSel = '', aiN = null;
function context(k) {
  const a = Math.max(0, k - 5), b = Math.min(cur.segs.length, k + 6), tv = cur.vers.filter(v => v !== 'pli');
  let s = `Text: ${refname(cur.u)} (${cur.u}) ${cur.it[1]} / ${cur.it[2]}\nSelected Pali: ${cur.segs[k][2]}\n`; tv.filter(v => !CO(v) || v !== mainV()).forEach(v => s += `Selected, ${v}: ${segText(v, k).slice(0, 1800)}\n`);
  s += `Surrounding Pali: ${cur.segs.slice(a, b).map(x => x[2]).join(' ')}\n`; if (CO(mainV())) { const v = mainV(), L = cur.Z[v], n = Math.max(0, L.findIndex(x => x.n === aiN)); s += `The Chinese translation on screen, numbered paragraphs around the reader’s place (${v === 'zhm' ? 'plain modern' : 'Yuan Heng'}):\n${L.slice(Math.max(0, n - 5), n + 9).map(x => `#${x.n} ${x.x}`).join('\n').slice(0, 6000)}\nThe reader is at #${Math.floor(aiN)}.\n`; } if (aiSel) s += `Words the reader selected: ${aiSel}\n`; if (cur.nt && noteFor(k)) s += `Translator’s note: ${noteFor(k).slice(0, 1500)}\n`; return s;
}
async function guideText() {  // the whole text with segment numbers; very long texts from the reader's place onward
  if (CO(mainV())) { const v = mainV(), L = cur.Z[v], LIM = 16000, all = L.reduce((s, x) => s + x.x.length, 0), a0 = all > LIM && !atStart() ? Math.max(0, L.findIndex(x => x.n === +(topEl()?.dataset.q ?? 0))) : 0; let o = '', k = a0, p = ''; for (; k < L.length && o.length < LIM; k++) o += (L[k].n % 1 && o ? '' : `${o ? '\n' : ''}#${Math.floor(L[k].n)} `) + L[k].x; for (let j = L[a0].k; j < cur.segs.length && p.length < 14000 && (k >= L.length || j < L[k].k || L[k].k === L[a0].k); j++) p += cur.segs[j][2] ? segId(j) + ' ' + cur.segs[j][2] + '\n' : '';
    return `${refname(cur.u)} (${cur.u}) ${cur.it[1]} / ${cur.it[2]}\nChinese translation on screen, numbered paragraphs:\n${o}\nPali:\n${p}${a0 || k < L.length ? '\nThis text is long. Only a part is given here. Guide the reader through this part, and tell them so in step 1.' : ''}`; }
  const LIM = 14000, S0 = cur.segs, E = cur.D.en?.t || (hasV(cur.d, 'en', cur.i) ? (await pack('en', cur.c, cur.d, cur.i).catch(() => ({})))[cur.u]?.t : null) || [], id = k => cur.c === 'dhp' ? S0[k][0] : S0[k][0].split(':').pop();
  const line = k => S0[k][2] ? `${id(k)} ${S0[k][2]}${E[k] ? ` | ${E[k]}` : ''}\n` : ''; let all = 0; for (let k = 0; k < S0.length; k++) all += line(k).length;
  let a = all > LIM && !atStart() ? topK() : 0, o = '', k = a; for (; k < S0.length && o.length < LIM; k++) o += line(k);
  return `${refname(cur.u)} (${cur.u}) ${cur.it[1]} / ${cur.it[2]}\nSegment number, Pali${E.length ? ' | English' : ''}:\n${o}${a || k < S0.length ? `\nThis text is long. Only the part from ${id(a)} to ${id(k - 1)} is given here. Guide the reader through this part, and tell them so in step 1.` : ''}`;
}
// A reference in an answer is only a pointer: the app checks that it exists and shows its own copy of the text.
const shownIn = (d, i) => (cur?.vers || S.vers).find(v => v !== 'pli' && hasV(d, v, i)) || (isZh() ? ['zhm', 'zh', 'en'] : ['en']).find(v => hasV(d, v, i)) || 'pli';
async function findRef(x) {
  const pn = x.trim().toLowerCase().replace(/\s+/g, '').match(/^([a-z][a-z-]*\d[\d.]*(?:-\d+)?)#(\d+)(?:[-–—]#?(\d+))?$/); if (pn) { const r = await findRef(pn[1]); if (!r) return null; const v = cur?.u === r.u && CO(mainV()) ? mainV() : shownIn(r.d, r.i); if (!CO(v)) return null; const D = (await pack(v, r.c, r.d, r.i))[r.u], n = +pn[2], m = Math.min(D.length - 1, Math.max(n, +pn[3] || n)); if (!D[n] || D[n][0] === null) return null; const name = title(r.d.list[r.i]) || refname(r.u); return { ...r, v, pa: [n, m], a: D[n][0], b: D[n][0], seg: 'p' + n, lb: name + z('，这一段', ', this passage'), go: to(r.u, 'p' + n), whole: false }; }
  const m = x.trim().toLowerCase().replace(/\s+/g, '').match(/^([a-z][a-z-]*\d[\d.]*(?:-\d+)?)(?::([\d.]+)(?:[-–—](?:[a-z\d.-]+:)?([\d.]+))?)?$/); if (!m) return null; const c = colOf(m[1]); if (!BOOKS[c]) return null;
  const d = await toc(c); let u = m[1], i = d.ix.get(u), pre = null; if (i === undefined) { const n = +u.replace(/^.*?(\d+)$/, '$1'), h = u.replace(/\d+$/, ''); i = d.list.findIndex(y => { const r = y[0].match(/^(.*?)(\d+)-(\d+)$/); return r && r[1] === h && n >= +r[2] && n <= +r[3]; }); if (i < 0) return null; pre = u; u = d.list[i][0]; }
  const sg = (await pack('pli', c, d, i))[u], at = q => sg.findIndex(s => pre ? s[0] === `${pre}:${q}` : s[0].split(':').pop() === q); let a, b;
  if (m[2]) { a = at(m[2]); if (a < 0) a = sg.findIndex(s => s[0].split(':').pop() === m[2] + '.1'); if (a < 0) return null; b = m[3] ? at(m[3]) : a; if (b < a) b = a; }
  else if (pre) { a = sg.findIndex(s => s[0].startsWith(pre + ':') && s[2] && !'dh'.includes(s[1][0] || '-')); b = sg.findLastIndex(s => s[0].startsWith(pre + ':')); if (a < 0) { a = sg.findIndex(s => s[2] && !'dh'.includes(s[1][0] || '-')); b = a; } }
  else { a = sg.findIndex(s => s[2] && !['d', 'h'].includes(s[1][0])); const h = sg.findIndex(s => s[1] === 'h1'); if (a < h) a = sg.findIndex((s, k) => k > h && s[2] && s[1][0] !== 'h'); b = Math.min(sg.length - 1, a + 5); }
  return { u, c, d, i, a, b, seg: m[2] || pre ? (c === 'dhp' || pre ? sg[a][0] : sg[a][0].split(':').pop()) : '', lb: `${refname(m[1])}${m[2] ? ':' + m[2] + (m[3] ? '–' + m[3] : '') : ''}`, go: `r-${enc(u)}${m[2] || pre ? '---' + enc(c === 'dhp' || pre ? sg[a][0] : sg[a][0].split(':').pop()) : ''}`, whole: !m[2] && !pre };
}
async function passage(r, lim = 1e9, own) {
  const v = r.v || shownIn(r.d, r.i), D = (await pack(v, r.c, r.d, r.i))[r.u]; let h = '', n = 0, approx = false; if (r.pa) own = r.pa;
  if (CO(v)) { await loadHan(); if (own && (v === 'zhm' || r.pa)) return { v, h: D.slice(own[0], own[1] + 1).map(x => `<p class="${x[1]}">${esc(han(v, x[2]))}</p>`).join('') }; const Z = D.map((x, n) => Object.assign([...x], { n })).filter(x => x[0] !== null && x[1] !== 'h' && !PN.test(x[2])), sg = (await pack('pli', r.c, r.d, r.i))[r.u], R = D.map((x, n) => ({ n, k: x[0], kd: x[1], x: x[2] })).filter(x => x.k !== null), zp = v === 'zhm' && EXPL[r.u]?.zp, id = j => r.c === 'dhp' ? sg[j][0] : sg[j][0].split(':').pop(), p = estIn(R, sg, r.a, zp, id), q = r.whole ? { x: { n: 1e9 }, sure: true } : estIn(R, sg, r.b, zp, id); approx = !r.whole && !!p && !(p.sure && q.sure); for (const x of Z.filter(x => p && x.n >= p.x.n - (p.sure || r.whole ? 0 : 1) && x.n <= q.x.n + (q.sure ? 0 : 1))) if (x && n < lim) { h += `<p class="${x[1]}">${esc(han(v, x[2]))}</p>`; n += x[2].length; } else if (x) { h += '…'; break; } }
  else { const sg = (await pack('pli', r.c, r.d, r.i))[r.u], T = v === 'pli' ? sg.map(s => s[2]) : D.t; let o = ''; for (let k = r.a; k <= r.b; k++) { if (!T[k] || sg[k][1][0] === 'h') continue; if (n > lim) { o += '…'; break; } o += (o ? sg[k][1] === 'l' ? '<br>' : sg[k][1] ? '</p><p>' : ' ' : '') + latHTML(v === 'pli' ? convert(T[k], S.script) : T[k]); n += T[k].length; } h = o ? `<p>${o}</p>` : ''; }
  return { v, h, approx };
}
async function hydrate(root) {
  const seen = new Set(); for (const el of root ? root.querySelectorAll('.ref[data-ref]') : []) {
    const mv = !!el.closest('.mv'), r = await findRef(el.dataset.ref).catch(() => null); if (!el.isConnected) return; delete el.dataset.ref; if (!r) { el.className = 'ref bad'; el.textContent = z('（AI 给出的出处查不到，已略去）', '(reference not found, left out)'); continue; }
    const lb = r.lb, t1 = mv || seen.has(lb) ? null : await passage(r, 420).catch(() => null); if (!el.isConnected) return; const host = el.closest('li,p,h4,blockquote'), tt = title(r.d.list[r.i]); el.outerHTML = `<button class="ref" data-go="${r.go}">${esc(lb)}</button>`; if (!t1?.h) continue; seen.add(lb);
    const box = `<button class="cite" data-go="${r.go}"><b>${esc(lb)}${tt && tt !== lb ? ' · ' + esc(tt) : ''} · ${esc(vname(t1.v))}${r.whole ? z('（开头）', ' (opening)') : t1.approx ? z('（大致位置）', ' (approximate place)') : ''}</b><span lang="${t1.v === 'pli' ? 'pi' : CO(t1.v) ? 'zh' : t1.v}">${t1.h}</span></button>`;
    if (host.tagName === 'LI') host.insertAdjacentHTML('beforeend', box); else if (host.textContent.trim() === lb) host.outerHTML = box; else { let at = host; while (at.nextElementSibling?.matches('.cite')) at = at.nextElementSibling; at.insertAdjacentHTML('afterend', box); }
  }
}
const WHO = () => `<div class="who">${z('AI 讲解，不是经文', 'AI explanation, not scripture')}</div>`;
const live = x => md(x.replace(/\[\[[^\]\n]*\]?$/, '').replace(/\[$/, '').replace(/(^|\n)\s*>+[^\n]*$/, '$1'));
function md(s) { let o = '', list = ''; const inl = x => esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>').replace(/`([^`]+)`/g, '$1').replace(/\[\[([^\[\]\n]{2,60})\]\]/g, '<span class="ref" data-ref="$1">$1</span>'); const end = () => { if (list) { o += `</${list}>`; list = ''; } };
  for (const l of s.split('\n')) { let m; if ((m = l.match(/^\s*[-*•] +(.*)/))) { if (list !== 'ul') { end(); o += '<ul>'; list = 'ul'; } o += `<li>${inl(m[1])}</li>`; } else if ((m = l.match(/^\s*\d+[.、)] *(.*)/))) { if (list !== 'ol') { end(); o += '<ol>'; list = 'ol'; } o += `<li>${inl(m[1])}</li>`; } else if (!l.trim()) end(); else { end(); if ((m = l.match(/^\s*>>\s*\[*(.+?)\]*\s*$/))) o += `<p class="mv"><span class="ref" data-ref="${esc(m[1])}">${esc(m[1])}</span></p>`; else if ((m = l.match(/^#+ (.*)/))) o += `<h4>${inl(m[1])}</h4>`; else if ((m = l.match(/^> ?(.*)/))) o += `<blockquote>${inl(m[1])}</blockquote>`; else if (!/^-{3,}$/.test(l.trim())) o += `<p>${inl(l)}</p>`; } } end(); return o; }

// ---------- talking ----------
const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const cnNum = s => s.replace(/[零〇一二两兩三四五六七八九十百]+/g, x => { if (!/[十百]/.test(x)) return [...x].map(c => CN[c]).join(''); let n = 0, d = 0; for (const c of x) if (c === '百') { n += (d || 1) * 100; d = 0; } else if (c === '十') { n += (d || 1) * 10; d = 0; } else d = CN[c]; return n + d; });
const KNOWN = { 初转法轮: 'sn56.11', 转法轮经: 'sn56.11', 卡拉玛经: 'an3.65', 卡拉马经: 'an3.65', 慈经: 'snp1.8', 无我相经: 'sn22.59', 念处经: 'mn10', 念住经: 'mn10', 大念处经: 'dn22', 吉祥经: 'snp2.4', 宝经: 'snp2.1', 沙门果经: 'dn2', 大般涅槃经: 'dn16', 善生经: 'dn31', 六方礼经: 'dn31', 蛇喻经: 'mn22', 箭喻经: 'mn63', 燃烧经: 'sn35.28', 火焰经: 'sn35.28', 安那般那念经: 'mn118', 出入息念经: 'mn118', 法句经: 'dhp1-20', 'metta sutta': 'snp1.8', 'kalama sutta': 'an3.65', 'fire sermon': 'sn35.28', satipatthana: 'mn10', dhammapada: 'dhp1-20' };
const NIK = [['长部', 'dn'], ['中部', 'mn'], ['相应部', 'sn'], ['相应', 'sn'], ['增支部', 'an'], ['增支', 'an'], ['法句经', 'dhp'], ['法句', 'dhp'], ['自说经', 'ud'], ['如是语经', 'iti'], ['如是语', 'iti'], ['长老偈', 'thag'], ['长老尼偈', 'thig'], ['经集', 'snp'], ['本生', 'ja']];
// a place named in ordinary words: “相应部56.11”, “中部第十经”, “慈经”, “法句经第183颂”, “mn 10”
async function spot(q) {
  const s = cnNum(t2s(q).toLowerCase()).replace(/：/g, ':'); let m, id = null, hit = '';
  if ((m = s.match(/(?:^|[^a-z])((?:dn|mn|sn|an|kp|dhp|ud|iti|snp|vv|pv|thag|thig|ja|mil|ps|ne|pe|ds|vb|kv|bv|cp)\s*\d[\d.]*(?:-\d+)?(?::[\d.]+(?:-[\d.]+)?)?)/))) { hit = m[1]; id = hit.replace(/\s+/g, '').replace(/\.$/, ''); }
  if (!id) for (const [n, c] of NIK) if ((m = s.match(new RegExp(n + '(?:经)?\\s*的?第?\\s*(\\d+(?:[.·]\\d+)?)\\s*(?:相应|集|品|经|篇|颂|偈|首)?(?:的?第?\\s*(\\d+)\\s*(?:经|篇|颂|偈))?')))) { id = c + m[1].replace('·', '.') + (m[2] ? '.' + m[2] : ''); hit = m[0]; break; }
  if (!id) { const f = t2s(q).toLowerCase(); for (const n of Object.keys(KNOWN).sort((a, b) => b.length - a.length)) if (f.includes(n)) { id = KNOWN[n]; hit = n; break; }
    if ((!id || hit === '法句经') && /经|sutta|品|偈/.test(f)) { const T = await Promise.all(['dn', 'mn', 'sn', 'an', 'snp', 'ud', 'iti', 'kp'].map(toc)); let b = null; T.forEach(d => d.list.forEach(x => { const n = t2s(x[3] || ''); if ((n.length > 2 ? f.includes(n) : n && f.replace(/^(请|帮我)?(打开|翻到|读一?读?|看一?看?|去|我想看|我想读)/, '') === n) && (!b || n.length > b[1].length)) b = [x[0], n]; const p = fold(x[1]); if (p.length > 7 && fold(f).replace(/\s/g, '').includes(p.replace(/\s/g, '')) && (!b || p.length > b[1].length)) b = [x[0], p]; })); if (b) [id, hit] = b; } }
  if (!id) return null; const r = await findRef(id).catch(() => null); if (!r) return null; if (r.whole) r.seg = ''; r.rest = cnNum(t2s(q).toLowerCase()).replace(cnNum(hit), '|'); return r;
}
const size = d => { S.size = Math.round(Math.min(1.6, Math.max(.8, S.size + d)) * 100) / 100; save(); applyLook(); layout(); };
const theme = v => { S.theme = v; save(); applyLook(); };
async function command(q, c) {
  const s = q.trim().replace(/[。.!！?？,，~\s]+$/, '').replace(/^(请|帮我|麻烦|那就?|please)\s*/i, ''), T = x => new RegExp(`^(?:${x})$`, 'i').test(s);
  if (T('停|停下|停止|别念了|不念了|安静|关闭|退出|好了|谢谢|stop|quiet|close|thanks|thank you')) return true;
  if (T('(翻到|去|读)?(下|后)一?[章篇页经]|(go to )?(the )?next( chapter| page)?')) { flip(1); return 'keep'; } if (T('(翻到|去|读|回到)?(上|前)一?[章篇页经]|(go to )?(the )?(previous|last)( chapter| page)?|(go )?back')) { flip(-1); return 'keep'; }
  if (T('(给我)?(朗读|念|读)(给我听|一下|一遍|出来|吧|经文|这一?[章篇经]|整[章篇经]|这一?[章篇经]给我听)?|read( it| this)?( chapter)?( aloud| out loud| to me)*')) { c.read(); return 'stay'; }
  if (/^(把)?字.{0,4}大|^(larger|bigger) text/i.test(s)) { size(.15); return 'keep'; } if (/^(把)?字.{0,4}小|^smaller text/i.test(s)) { size(-.15); return 'keep'; }
  if (/^(切换?到?|换成|打开)?(深色|夜间|黑夜|暗色)(模式)?$|^dark( mode)?$/i.test(s)) { theme('dark'); return 'keep'; } if (/^(切换?到?|换成|打开)?(浅色|白天|日间|亮色)(模式)?$|^light( mode)?$/i.test(s)) { theme('light'); return 'keep'; }
  if (T('(加|添加|存|放)(一?个|到|进)?书签|bookmark( this)?')) { if (marked() < 0) ACT.mark(); return true; } if (T('(打开|看)?(我的)?书签|bookmarks')) { go('marks'); return true; } if (T('(打开|看)?目录|contents')) { go('nav'); return true; } if (T('(打开)?设置|settings')) { settings(); return true; }
  const f = s.match(/^(?:搜索?|搜一下|查找|search(?: for)?)\s*[“"「]?(.+?)[”"」]?$/i); if (f) { Q = { q: f[1], scope: cur.c }; go('search'); return true; }
  const r = await spot(s); if (r && !r.rest.replace(/\||请|帮我|打开|翻到|翻开|翻|转到|跳到|带我|去|到|看一?看?|读一?读?|我想|我要|给我|吧|的|《|》|open|go to|turn to|take me to|show me|read|the|please|sutta|\s/g, '')) { await goPlace(r); toast(r.lb); return 'keep'; }
  return false;
}
async function goPlace(r) { hideLayer(); leave(); closePanel(); if (comp.isOpen() && K) unpick(); if (cur.u !== r.u) await turnTo(r.u, r.seg); if (comp.isOpen() && !r.whole) lit(r.a, r.b, r.pa && [r.v, ...r.pa]); else if (r.seg) jumpSeg(r.seg); else if (comp.isOpen()) { toTop(); lit(r.a, r.b); } }
const SPEECH = { zh: 'zh-CN', zht: 'zh-TW', en: 'en-US', th: 'th-TH', si: 'si-LK', my: 'my-MM', km: 'km-KH', lo: 'lo-LA', vi: 'vi-VN', ja: 'ja-JP', ko: 'ko-KR', hi: 'hi-IN', id: 'id-ID', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', pt: 'pt-BR', ru: 'ru-RU', it: 'it-IT' };
let RL = [];  // what is being read aloud, piece by piece
comp = createCompanion({
  esc, toast, md, live, hydrate, sheet, errText: e => errText(e), who: () => WHO(), colors: ['#b8692a', '#dda050', '#c9853f'], prefs: S.voice, save, unlit, lit: (a, e, one) => one ? litEl(RL[a]) : lit(a, e), quiet: () => hideBar(),
  sys: g => SYS(g), readBy: () => S.readby, lang: () => SPEECH[S.lang] || 'en-US', textLang: () => { const v = mainV(); return CO(v) ? SPEECH[S.lang === 'zht' ? 'zht' : 'zh'] : SPEECH[v] || 'en-US'; }, guideLabel: () => z('带我读这一篇', 'Guide me through this text'),
  here: a => { const k = a?.k ?? litK() ?? topK(); return { id: cur.u, k, label: a?.k !== undefined && !CO(mainV()) && cur.segs[k][0].includes(':') ? `${cur.name} ${segId(k).split(':').pop()}` : cur.name }; },
  litAbout: a => a.n !== undefined ? lit(a.k, a.k, [mainV(), +a.n, +a.n]) : lit(a.k, a.k), context: async (k, a) => { aiSel = a.sel || ''; aiN = +(a.n ?? topEl()?.dataset.q ?? 0); return context(k); }, guideText,
  command, place: async q => { const r = await spot(q); return r && r.u !== cur.u ? r : null; }, goto: goPlace, home: atHome, leave, today: goToday, show, hide: () => { if (P) return; hide(); if (K) unpick(); }, picked, follow: async s => { const r = await findRef(s).catch(() => null); if (!r) return false; await goPlace(r); return true; },
  refName: async s => { const r = await findRef(s).catch(() => null); return r ? title(r.d.list[r.i]) || r.lb : ''; },
  book: 'the Pali Canon (Tipitaka)', voiceWhy: e => voiceErr(e, voiceSet(getAI()).provider || 'custom').split('\n')[0],
  builtin: async (k, a) => { if (!cur.ex) return null; const n = a?.n ?? topEl()?.dataset.q; let l = null; if (n !== undefined) { for (const x of main.querySelectorAll('.r.co .lt')) if (+x.closest('p').dataset.q <= +n) l = x; } const p = n !== undefined ? l && partOf({ parts: l.dataset.ks.split(',').map(Number) }).map(x => x[1]).join('') : nearPart(k); return p && !atStart() || p && a ? { label: cur.name, text: p } : { label: cur.name, text: cur.ex.intro }; },
  lines: async (k, q0) => { const v = mainV(); if (v === 'pli') { toast(z('巴利文没有合适的朗读声音，请先在“Aa”里选一个译本', 'No suitable voice for Pali. Choose a translation under “Aa” first')); return []; } RL = [...main.querySelectorAll(`.r[data-x="${v}"] ${CO(v) ? 'p:not(.pn)' : '.s'}`)]; let a = 0; const n = q0 ?? (k === undefined && !atStart() ? topEl()?.dataset.q : undefined); if (n !== undefined) a = Math.max(0, RL.findIndex(e => +e.dataset.q >= +n)); else if (k !== undefined || !atStart()) { const q = k ?? topK(); a = RL.findIndex(e => +e.dataset.i >= q); if (a < 0) a = Math.max(0, RL.findLastIndex(e => +e.dataset.i <= q)); } return RL.map((e, i) => { const c = e.cloneNode(true); c.querySelectorAll('.tn,.nt,.lt').forEach(x => x.remove()); return { k: i, text: c.textContent.replace(/[（(][^）)]*[A-Za-zāīūṁṅñṭḍṇḷ][^）)]*[）)]/g, '') }; }).slice(a); },
  next: async () => { if (!cur.next) return false; await flip(1); return true; },
});

// ---------- start from where you are ----------
async function topicView(id) {
  const T = TOPICS.find(x => x.id === id); if (!T) return navView('topics');
  const L = await Promise.all(T.p.map(async ([u, a, b, , , own]) => { const c = colOf(u), d = await toc(c), i = d.ix.get(u), sg = (await pack('pli', c, d, i))[u], at = q => sg.findIndex(s => s[0] === q || s[0].split(':').pop() === q); const r = { u, c, d, i, a: at(a), b: at(b) }; return { r, a, ...(await passage(r, 1e9, own)) }; }));
  page(z(T.zh, T.en), `<div class="pt"><p>${z(T.leadZh, T.leadEn)}</p></div>${T.p.map((p, k) => { const x = L[k]; return `<section class="tp"><h2>${esc(title(x.r.d.list[x.r.i]) || refname(p[0]))}<small>${esc(refname(p[0]))} · ${esc(vname(x.v))}</small></h2><div class="tx ${CO(x.v) ? 'cj' : ''}" lang="${x.v === 'pli' ? 'pi' : CO(x.v) ? 'zh' : x.v}">${x.h}</div><div class="r ex">${esc(z(p[3], p[4]))}</div><button class="btn s2" data-go="r-${enc(p[0])}---${enc(p[1])}">${z('打开这一篇', 'Open the text')}</button></section>`; }).join('')}<div class="tp"><button class="btn" data-act="tell">${z('说说你的处境', 'Say it in your own words')}</button></div>`, 'nav-topics');
}
// Says what went wrong with the AI, in plain words, and adds the service's own words.
const errText = (e, a = getAI()) => {
  if (e.kind === 'auth') e = Object.assign(new Error(e.message === 'auth' ? '' : e.message), { status: e.status || 401 }); else if (e.kind === 'quota') e = Object.assign(new Error(e.message === 'quota' ? '' : e.message), { status: 429 }); else if (e.kind === 'model') e = Object.assign(new Error(e.message === 'model' ? '' : e.message), { status: 404 });
  const who = a.provider === 'custom' || !PROVIDERS[a.provider] ? z('这家 AI 服务', 'The AI service') : PROVIDERS[a.provider].name.replace(/ \(.*/, ''), k = e.kind, n = e.status, m = String(e.message || ''), told = n || !k && m ? `\n${who}${n ? ' ' + n : ''}${m ? z('：', ': ') + m : ''}` : '';
  return (e.refusal ? z('AI 没有回答这个问题，请换个问法。', 'The AI declined this question. Try wording it differently.')
    : e.name === 'TimeoutError' ? z('等了一分钟没有回答，稍后再试，或者换一个模型。', 'No answer within a minute. Try again later, or another model.')
    : k === 'key' ? z('密钥里有不该有的字符，请重新复制一次，只要密钥本身。', 'The key contains characters that cannot be part of it. Copy it again, only the key itself.')
    : k === 'address' ? z('接口地址不对，请检查。', 'The address is not valid.')
    : k === 'header' ? z('这家服务的实时语音在网页里连不上，要用手机 App。', 'Live voice from this service cannot be reached from a web page, only from the iPhone app.')
    : k === 'mic' ? z('没有话筒权限。请到系统设置里允许使用话筒，再试一次。', 'There is no access to the microphone. Allow it in the system settings and try again.')
    : k === 'sound' ? z('话筒和喇叭没能一起打开，已经自动试过几次。点一下光可以再试；正在打电话或录音时打不开。', 'Microphone and loudspeaker could not be opened together, after several tries. Tap the light to try again. They cannot be opened during a call or a recording.') + (m && m !== 'sound' ? ` (${m})` : '')
    : k === 'setup' ? z(`${who} 没有接受这次连接的设置：`, `${who} did not accept the settings: `) + m
    : k === 'offline' ? z('现在没有网络。', 'There is no network connection.')
    : k === 'blocked' ? z(`网络是通的，但浏览器读不到 ${who} 的回答。多半是这家服务不允许网页直接连接，不一定是密钥的问题。可以换一家（Claude 和 Gemini 允许网页直连），或者用手机 App。`, `The network works, but the browser may not read the answer of ${who}. Most likely this service does not allow direct requests from web pages; the key may be fine. Choose another service (Claude and Gemini allow it) or use the iPhone app.`)
    : k === 'net' ? z(`连不上 ${who}。请检查网络和接口地址，稍后再试。`, `Could not reach ${who}. Check the connection and the address, then try again.`)
    : k === 'empty' ? z(`${who} 没有返回文字。请再试一次，或者换一个模型。`, `${who} returned no text. Try again, or choose another model.`)
    : n === 401 || n === 403 ? z(`${who} 没有接受这个密钥。请检查有没有复制完整，服务商有没有选对。`, `${who} did not accept this key. Check that it is complete and that the right provider is chosen.`)
    : n === 402 ? z(`${who} 账户余额不足，充值后再试。`, `The balance of the ${who} account is used up.`)
    : n === 404 || n === 400 && /model/i.test(m) ? z('这个模型用不了，可能已经停用。请到 AI 设置里另选一个。', 'This model is not available; it may have been withdrawn. List the models in AI settings and choose another.')
    : n === 429 ? z('请求太多或额度用完了，稍后再试。', 'Rate limit or quota reached. Try again later.')
    : k === 'busy' ? z(`${who} 现在太忙，自动重试了几次还没有成功。过一会儿就好，不是你的设置有问题。`, `${who} is overloaded at the moment, also after several tries. It passes; your settings are fine.`)
    : n >= 500 ? z(`${who} 那边出了问题，稍后再试。`, `${who} is having trouble. Try again later.`)
    : z('AI 服务出错了。', 'The AI service reported an error.')) + told;
};
const brand = p => p === 'custom' ? z('其他', 'Other') : { gemini: 'Gemini', qwen: z('千问', 'Qwen'), anthropic: 'Claude' }[p] || PROVIDERS[p].name;
const maker = p => ({ gemini: 'Google', openai: 'GPT', qwen: z('阿里云', 'Alibaba Cloud'), deepseek: z('深度求索', 'DeepSeek'), anthropic: 'Anthropic', openrouter: z('多家模型', 'Many models'), custom: z('OpenAI 兼容', 'OpenAI-compatible') })[p];
const tiles = (act, L, now, name, note) => `<div class="pv" role="radiogroup">${L.map(p => `<button type="button" role="radio" aria-checked="${p === now}" data-act="${act}" data-p="${p}"><b>${esc(name(p))}</b><small>${esc(note(p))}</small></button>`).join('')}</div>`;
const keyLink = u => u ? `${z('还没有密钥？在这里申请：', 'No key yet? Get one: ')}<a href="${u}" target="_blank" rel="noopener">${u.replace('https://', '')}</a>` : '';
const aiTabs = now => [['ans', z('回答', 'Answers')], ['voice', z('语音', 'Voice')]].map(([k, n]) => `<button role="tab" aria-selected="${k === now}" data-act="aitab" data-t="${k}">${n}</button>`).join('');
// Two separate settings: which AI answers, and who does the listening and reading aloud. Neither touches the other.
let aiTab = 'ans';
function aiSettings(tab = 'ans') { aiTab = tab; openPanel({ sys: 1, view: () => aiTab === 'voice' ? voiceSettings() : answerSettings() }); }
function answerSettings() { const a = getAI(), p = PROVIDERS[a.provider] ? a.provider : 'deepseek';
  frame(aiTabs('ans'), `<form id="aif"><p>${z('你的问题由这里选的 AI 来回答，打字问、开口问都一样。', 'The AI chosen here answers your questions, whether you type or speak.')}${t('keynote')}</p>${inPreview() ? `<p class="note">${z('这是预览页，浏览器限制它连接外部 AI 服务，所以在这里填的密钥不能用。预览里直接提问即可，会使用你登录的 Claude 账号。', 'This is a preview page and cannot connect to outside AI services, so a key entered here will not work. Just ask: the preview uses your signed-in Claude account.')}</p>` : ''}
  <div class="fd"><span>${z('一、选一家 AI', '1. Choose an AI service')}</span><div id="pvs">${tiles('prov', ['deepseek', 'anthropic', 'gemini', 'openai', 'qwen', 'openrouter', 'custom'], p, brand, maker)}</div></div><input type="hidden" name="provider" value="${p}">
  <label class="fd"><span>${z('二、贴上你的密钥', '2. Paste your key')}</span><input name="key" type="password" autocomplete="off" spellcheck="false" value="${esc(a.key || '')}"></label><p class="hint" id="keylink"></p>
  <div class="btns"><button class="btn">${z('三、保存并试一次', '3. Save and test')}</button>${a.key ? `<button type="button" class="btn s2" data-act="aidel">${z('删除密钥', 'Delete the key')}</button>` : ''}</div><p class="note" id="aist" role="status" hidden></p>
  <div class="fd" id="mdl"><span id="mdlt">${z('模型（点一下就选中）', 'Model (tap to choose)')}</span><input id="mdq" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${z('找模型', 'Find a model')}" aria-label="${z('找模型', 'Find a model')}" hidden><div id="mdr" role="radiogroup" aria-labelledby="mdlt"></div><p class="hint" id="mds" role="status"></p><button type="button" class="btn s2" data-act="models" hidden>${z('读取可用模型', 'List available models')}</button></div>
  <details class="g" id="mdx"><summary><span style="font-family:var(--ui);font-size:16px">${z('手动填写', 'Enter by hand')}</span></summary><label class="fd"><span>${z('模型名称', 'Model name')}</span><input name="model" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(a.model || PROVIDERS[p].model)}"></label>
  <label class="fd"><span>${z('接口地址（一般不用改）', 'Base URL (usually leave as is)')}</span><input name="base" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(a.base || PROVIDERS[p].base)}"></label></details></form>`);
  const f = $('#aif'), link = () => { $('#keylink').innerHTML = keyLink(PROVIDERS[f.provider.value].key); }; link();
  MD = null; f.provider.onchange = () => {
    const v = PROVIDERS[f.provider.value], now = f.provider.value, k = cleanKey(f), o = keyOwner(k, now), a = getAI(); f.base.value = v.base; f.model.value = v.model; MD = null; $('#aist').hidden = true;
    for (const b of $('#pvs').querySelectorAll('[data-p]')) b.setAttribute('aria-checked', b.dataset.p === now);
    if (now === a.provider) { f.key.value = a.key || ''; f.model.value = a.model || v.model; f.base.value = a.base || v.base; } else if (k && (k === a.key || o && o !== now)) f.key.value = '';  // a key goes only to the service it belongs to
    link(); $('#mdx').open = now === 'custom'; offer();
  };
  f.key.onchange = () => { const k = keyOwner(cleanKey(f), f.provider.value); if (k && k !== f.provider.value && f.provider.value !== 'custom') { const v = f.key.value; f.provider.value = k; f.provider.onchange(); f.key.value = v; } MD = null; offer(); };
  f.key.onpaste = () => setTimeout(() => f.isConnected && f.key.onchange());
  f.base.onchange = () => { MD = null; offer(); }; f.model.onchange = () => drawModels(); $('#mdq').oninput = () => drawModels(); offer();
  f.onsubmit = async e => {
    e.preventDefault(); if (!cleanKey(f)) return aiSay(z('请先填密钥', 'Enter a key first')); const b = f.querySelector('.btns .btn'); if (b.disabled) return; b.disabled = true;
    try {
      if (!f.model.value.trim() && !MD) { aiSay(z('正在读取能用的模型……', 'Reading the available models…')); await showModels(); if (!f.isConnected) return; }
      if (!f.model.value.trim() && MD?.length) { f.model.value = pickModel(f.provider.value, MD); drawModels(); }
      const v = formAI(f); if (!v.model) return aiSay($('#mds').textContent || z('请先选一个模型', 'Choose a model first')); setAI(v); if (inPreview()) { toast(z('已保存在这台设备上', 'Saved on this device')); return closePanel(); }
      aiSay(z('已保存在这台设备上，正在试一次……', 'Saved on this device. Testing…'));
      try { const w = await tryAI(v); setAI({ ...w, live: getAI().live }); if (!f.isConnected) return; f.model.value = w.model; f.base.value = w.base; drawModels(); aiSay(z(`连上了，可以提问了。模型：${w.model}`, `It works. You can ask now. Model: ${w.model}`)); } catch (x) { if (f.isConnected) aiSay(errText(x, v)); }
    } finally { b.disabled = false; }
  };
}
// Listening and reading aloud: the device's own voice, or a service of the reader's choice. It never answers.
function voiceSettings() {
  const a = getAI(), l = voiceSet(a), own = inPreview() ? z('页面自带', 'Built in') : z('设备自带', 'This device'), now = l.off || !l.provider ? 'device' : l.provider, who = a.key && PROVIDERS[a.provider] ? a.provider === 'custom' ? z('你填的服务', 'the service you entered') : brand(a.provider) : inPreview() ? 'Claude' : '';
  frame(aiTabs('voice'), `<form id="vof"><p>${z('接上一家语音服务后，平常的话由它直接接。要讲经文、查原文时，它先说一句“我想想”，交给', 'A voice service, once connected, chats with you directly. For anything about the text it says “let me think” and asks ')}${who ? z(`“回答”里选的 ${who} 去想，再念给你听。`, `${who}, chosen under “Answers”, then reads you the answer.`) : z('“回答”里选的 AI 去想，再念给你听。', 'the AI chosen under “Answers”, then reads you the answer.')}</p>${who ? '' : `<p class="note">${z('回答用的 AI 还没有接上，先去接它。', 'No AI for the answers is connected yet. Connect it first.')} <button type="button" class="btn s2" data-act="aitab" data-t="ans">${z('去“回答”', 'Go to “Answers”')}</button></p>`}${inPreview() ? `<p class="note">${z('这是预览页，浏览器限制它连接外部语音服务，会用页面自带的语音。', 'This is a preview page and cannot connect to outside voice services; it uses the voice built into the page.')}</p>` : ''}
  <div class="fd"><span>${z('用谁的语音', 'Whose voice')}</span><div id="vvs">${tiles('voice', ['device', ...Object.keys(LIVE)], now, p => p === 'device' ? own : brand(p), p => p === 'device' ? z('免费，不用密钥', 'Free, no key') : p === 'custom' ? z('OpenAI Realtime 格式', 'OpenAI Realtime format') : p === 'qwen' && !liveWorks(p) ? z('只在手机 App 里能用', 'Only in the iPhone app') : maker(p))}</div></div><input type="hidden" name="provider" value="${now}"><div id="vob"></div><p class="note" id="aist" role="status" hidden></p></form>`);
  const f = $('#vof'); drawVoice();
  f.onsubmit = async e => {
    e.preventDefault(); const p = f.provider.value; if (p === 'device') return; const a = getAI(), key = f.lkey.value = f.lkey.value.replace(/\s+/g, ''), base = f.lbase?.value.trim() || '', v = { ...a, live: { provider: p, key, model: f.lmodel?.value.trim() || '', base } }, c = liveCfg(v), b = f.querySelector('.btns .btn');
    if (!c) return aiSay(z('请先填密钥', 'Enter a key first')); if (p === 'custom' && !base) return aiSay(z('请填上地址', 'Enter the address')); if (b.disabled) return; setAI(v); if (inPreview()) return aiSay(z('已保存在这台设备上', 'Saved on this device')); if (!liveWorks(p)) return aiSay(z('已保存。这家的语音在网页里连不上，这里先用设备自带的。', 'Saved. This voice cannot be reached from a web page, so this device’s own is used here.'));
    b.disabled = true; aiSay(z('已保存在这台设备上，正在试一次……', 'Saved on this device. Testing…'));
    try { const r = await tryLive(c, SPEECH[S.lang] || 'en-US', z('语音接好了。', 'The voice is ready.')), n = getAI(); if (n.live?.provider === p) setAI({ ...n, live: { ...n.live, base: r.base } }); if (!f.isConnected) return;
      aiSay(r.deaf ? z('服务接通了，但是这台设备的声音没有打开。', 'The service works, but the sound of this device did not open. ') + voiceErr(r.deaf, p) + (r.mute ? '\n' + voiceErr(r.mute, p) : '') : r.mute ? z('听的这一半接通了；念的这一半这次没有成功。对话时每一段都会再试，不行的那一段才用设备自带的声音念。', 'Listening works. Reading aloud did not work this time. In a talk it is tried again for every part, and only the part that fails is read by this device’s own voice. ') + voiceErr(r.mute, p) : r.desk ? z('接通了，但它现在不能直接对话，只用它听写和念。', 'It works, but it cannot hold the conversation itself now, so it only listens and reads aloud. ') + voiceErr(r.desk, p) : r.silent ? z('接通了。这家没有你所选语言的声音，回答会用设备自带的声音念。', 'It works. This service has no voice for your language, so this device’s own voice will read the answers.') : z('接通了。你应该听到了一句“语音接好了”。点一下光就能说话，随时可以打断。要讲经文时，它会先去问“回答”里的 AI。', 'It works. You should have heard “The voice is ready”. Tap the light to talk, and cut in whenever you like.')); }
    catch (x) { if (f.isConnected) aiSay(voiceErr(x, p)); } finally { b.disabled = false; }
  };
}
function drawVoice() {
  const f = $('#vof'), p = f.provider.value, a = getAI(), l = voiceSet(a), mine = l.provider === p ? l : {}, shared = p !== 'custom' && p === a.provider && a.key;
  for (const b of $('#vvs').querySelectorAll('[data-p]')) b.setAttribute('aria-checked', b.dataset.p === p); $('#aist').hidden = true;
  $('#vob').innerHTML = p === 'device' ? `<p class="hint">${z('正在用。听你说完，再把回答念出来。声音好不好听，要看这台设备。', 'In use. It listens until you finish, then reads the answer aloud. How it sounds depends on this device.')}</p>` : `<p class="hint">${z(`声音更自然，随时可以打断。你说的话和要念的回答会发给${p === 'custom' ? '这家服务' : brand(p).replace(/^[A-Z].*/, ' $& ')}，按它的语音价格从你的账户扣费。`, `A more natural voice, and you can cut in at any time. What you say and the answers to be read go to ${p === 'custom' ? 'this service' : brand(p)}, at its voice price, charged to your account.`)}</p>
  ${p === 'custom' ? `<label class="fd"><span>${z('地址（wss:// 开头）', 'Address (starts with wss://)')}</span><input name="lbase" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="wss://…/v1/realtime" value="${esc(mine.base || '')}"></label><label class="fd"><span>${z('模型名称', 'Model name')}</span><input name="lmodel" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(mine.model || '')}"></label>` : ''}
  <label class="fd"><span>${z('它的密钥', 'Its key')}</span><input name="lkey" type="password" autocomplete="off" spellcheck="false" placeholder="${shared ? z('留空就用“回答”里的那一个', 'Leave empty to use the one under “Answers”') : ''}" value="${esc(mine.key || '')}"></label>${shared || p === 'custom' ? '' : `<p class="hint" id="keylink">${keyLink(PROVIDERS[p].key)}</p>`}
  <div class="btns"><button class="btn">${z('保存并试一次', 'Save and test')}</button>${mine.key ? `<button type="button" class="btn s2" data-act="voicedel">${z('删除密钥', 'Delete the key')}</button>` : ''}</div>`;
  if (f.lkey) { f.lkey.onchange = () => { const k = f.lkey.value.replace(/\s+/g, ''), o = keyOwner(k, p); if (o && o !== p && LIVE[o] && p !== 'custom') { f.provider.value = o; drawVoice(); f.lkey.value = k; } }; f.lkey.onpaste = () => setTimeout(() => f.lkey?.isConnected && f.lkey.onchange()); }
}
// The device's own voice takes effect at once and leaves the key of a service in its place; a service is used once it is saved.
function pickVoice(p) { const f = $('#vof'); f.provider.value = p; if (p === 'device') { const a = getAI(), l = voiceSet(a); if (l.provider) setAI({ ...a, live: { ...l, off: 1 } }); } drawVoice(); }
function voiceErr(e, p) {
  const who = p === 'custom' ? z('这家语音服务', 'The voice service') : brand(p); return e.kind === 'model' && !(e.status === 429) ? z(`在 ${who} 没有找到可用的语音模型。`, `No usable voice model was found at ${who}. `) + (e.message !== 'model' ? '\n' + e.message : '') : e.kind === 'empty' ? z(`${who} 没有返回声音。`, `${who} returned no sound.`) : e.kind === 'other' ? '' : errText(e, { provider: p });
}
const pickModel = (p, L) => L.find(m => m === PROVIDERS[p].model) || (p === 'gemini' ? L.filter(m => /^gemini-[\d.]+-flash$/.test(m)).sort((a, b) => parseFloat(b.slice(7)) - parseFloat(a.slice(7)))[0] : p === 'openai' ? L.filter(m => /^gpt-[\d.]+$/.test(m)).sort((a, b) => parseFloat(b.slice(4)) - parseFloat(a.slice(4)))[0] : p === 'qwen' ? L.find(m => /^qwen.*plus$/.test(m)) : '') || (L.length === 1 ? L[0] : '');
const cleanKey = f => f.key.value = f.key.value.replace(/\s+/g, '');
// Saving the answers leaves the voice as it is. If the voice shared the key and the service is now another one, the voice keeps its key.
const formAI = f => { const a = getAI(), l = voiceSet(a), p = f.provider.value; if (l.provider && !l.key && l.provider === a.provider && p !== a.provider && a.provider !== 'custom') l.key = a.key; return { provider: p, key: cleanKey(f), model: f.model.value.trim(), base: f.base.value.trim(), live: l }; };
const aiSay = m => { const p = $('#aist'); if (!p) return; p.textContent = m; p.hidden = false; p.scrollIntoView({ block: 'nearest' }); };
// The models stand in the page as rows; a tap chooses one. MD: the names the service gave, or null while they are not known.
let MD = null, mdrun = 0, mdall = false;
const mdSay = m => { const p = $('#mds'); if (p) p.textContent = m; };
function drawModels() {
  const f = $('#aif'); if (!f) return; const now = f.model.value.trim(), q = $('#mdq').value.trim().toLowerCase(), rec = PROVIDERS[f.provider.value].model, many = !!MD && MD.length > 8; $('#mdq').hidden = !many;
  let L = MD ? MD.filter(m => m.toLowerCase().includes(q)) : now ? [now] : []; const n = L.length; if (many && !q && !mdall) L = [...new Set([...(MD.includes(now) ? [now] : []), ...L])].slice(0, 8);
  $('#mdr').innerHTML = L.map(m => `<button type="button" class="md" role="radio" aria-checked="${m === now}" data-act="model" data-m="${esc(m)}"><i></i><span>${esc(m)}</span>${m === rec ? `<small>${z('推荐', 'Suggested')}</small>` : ''}</button>`).join('') + (L.length < n ? `<button type="button" class="md more" data-act="modelall">${z(`全部 ${n} 个`, `All ${n}`)}</button>` : '');
}
function chooseModel(m) {
  const f = $('#aif'), a = getAI(); f.model.value = m; for (const b of f.querySelectorAll('.md[data-m]')) b.setAttribute('aria-checked', b.dataset.m === m); $('#aist').hidden = true;
  if (a.key && a.key === cleanKey(f) && a.provider === f.provider.value) { setAI({ ...a, model: m }); mdSay(z(`已换成 ${m}`, `Now using ${m}`)); } else mdSay(z(`选了 ${m}。点“保存并试一次”。`, `${m} chosen. Now tap “Save and test”.`));
}
// Reads the list at once when it is clear whose key it is; otherwise there is a button for it.
function offer() {
  const f = $('#aif'), k = cleanKey(f), p = f.provider.value, o = keyOwner(k, p), b = $('[data-act=models]', f), sure = k && f.base.value.trim() && (o ? o === p || p === 'custom' : k === getAI().key && p === getAI().provider || ['openai', 'deepseek', 'qwen', 'custom'].includes(p)); mdrun++; mdall = false; $('#mdq').value = ''; drawModels();
  b.hidden = !k || sure || inPreview(); mdSay(k || inPreview() ? '' : z('填好密钥，这里会列出能用的模型。', 'Once the key is entered, the available models are listed here.')); if (sure && !inPreview()) showModels();
}
async function showModels() {
  const f = $('#aif'), b = $('[data-act=models]', f); if (!cleanKey(f)) return mdSay(z('请先填密钥', 'Enter a key first')); const my = ++mdrun, v = formAI(f); b.hidden = true; mdSay(z('正在读取能用的模型……', 'Reading the available models…'));
  try {
    const all = await listModels(v); if (my !== mdrun || !f.isConnected) return; const talk = all.filter(m => !/embed|whisper|tts|dall-e|image|moderation|audio|realtime|transcribe|sora|veo|lyria|aqa/i.test(m)), L = talk.length ? talk : all;
    if (!L.length) { $('#mdx').open = true; return mdSay(z('这家服务没有列出模型，请在下面手动填写。', 'The service lists no models. Enter the name by hand below.')); }
    MD = L; const was = f.model.value.trim(), rec = PROVIDERS[v.provider].model, saved = getAI(); let now = L.includes(was) ? was : L.includes(rec) ? rec : v.provider === 'deepseek' ? L.find(m => /flash/.test(m)) || L[0] : pickModel(v.provider, L) || ''; f.model.value = now; drawModels();
    mdSay(now && was && now !== was ? z(`原来的 ${was} 已经不能用，换成了 ${now}，也可以点别的。`, `${was} is no longer available; ${now} is chosen instead. Tap another to change.`) : now ? z(`有 ${L.length} 个能用，现在选的是 ${now}。`, `${L.length} available. Chosen: ${now}.`) : z(`有 ${L.length} 个能用，点一个选中。`, `${L.length} available. Tap one to choose it.`));
    if (now && now !== was && was && saved.key === v.key && saved.provider === v.provider) setAI({ ...saved, model: now });
  } catch (x) { if (my !== mdrun || !f.isConnected) return; mdSay(errText(x, v)); b.hidden = false; }
}

// ---------- settings ----------
const seg = (name, val, opts) => `<div class="seg">${opts.map(([v, n]) => `<button aria-pressed="${v === val}" data-set="${name}" data-v="${v}">${n}</button>`).join('')}</div>`;
// Who reads scripture aloud. The talk has its own setting, beside the key.
function readVoice() {
  const c = liveCfg(), ok = c && liveWorks(c.provider) && !inPreview(), who = !c || c.provider === 'custom' ? z('你填的服务', 'the service you entered') : brand(c.provider), own = S.readby === 'own';
  return `<div class="fd"><span>${z('朗读声音', 'Reading voice')}</span>${seg('readby', own ? 'own' : 'device', [['device', z('本机声音', 'This device')], ['own', z('我接入的模型', 'My own service')]])}<p class="hint" id="rvh" style="margin:10px 0 0">${!own ? z('“读给我听”用这台设备自带的声音，免费。', '“Read to me” uses this device’s own voice. Free.') : ok ? z(`“读给我听”用${who.replace(/^[A-Z].*/, ' $& ')}来念，声音更自然。要念的经文会发给它，按它的语音价格从你的账户扣费。`, `“Read to me” uses ${who}, a more natural voice. The text to be read is sent there, at its voice price, charged to your account.`) : inPreview() ? z('预览页里接不了自己的模型，仍用页面自带的声音。', 'The preview cannot reach your own service, so the built-in voice is still used.') : z('还没有接上语音服务，现在仍用本机声音。', 'No voice service is connected yet, so this device’s voice is still used.')}</p>${own && !ok && !inPreview() ? `<button class="lnk" data-act="aitab" data-t="voice"><span>${z('去接上', 'Connect one')}</span>${ic('next')}</button>` : ''}</div>`;
}
function settings() { openPanel({ key: 'set', sys: 1, view: () => { const all = ['pli', 'zhm', ...BOOKS[cur.c].langs].filter((v, i, a) => VNAME[v] && a.indexOf(v) === i && (v !== 'zhm' || BOOKS[cur.c].langs.includes(v))), near = all.filter(v => S.vers.includes(v) || ['pli', 'en', S.lang].includes(v) || isZh() && CO(v)), rest = all.filter(v => !near.includes(v)), ck = v => `<button class="ck" aria-pressed="${S.vers.includes(v)}" data-ver="${v}"><span>${esc(vname(v))}</span><small>${all.includes(v) && hasV(cur.d, v, cur.i) ? '' : z('此篇没有', 'not for this text')}</small></button>`, open = $('#allv')?.open;
  frame(`<button aria-selected="true">${z('阅读', 'Reading')}</button>`, `<div class="fd"><span>${z('正在读', 'Reading now')}</span><button class="lnk vr" data-go="shelf"><span>${esc(vname(S.vers[0]))}</span><small>${z('换版本', 'Change')}</small>${ic('next')}</button></div><div class="fd"><span>${z('加上别的版本对照', 'Compare with')}</span>${isZh() || S.lang === 'en' || all.includes(S.lang) ? '' : `<p class="hint">No openly licensed translation in this language has been found for this book yet, so English is shown.</p>`}${S.vers.slice(1).map(ck).join('')}${near.filter(v => !S.vers.includes(v)).map(ck).join('')}${rest.length ? `<details class="g" id="allv" ${open ? 'open' : ''}><summary><span style="font-family:var(--ui);font-size:16px">${z(`其他版本（${rest.length}）`, `More versions (${rest.length})`)}</span></summary>${rest.map(ck).join('')}</details>` : ''}${isZh() ? `<button class="ck" aria-pressed="${S.inline}" data-act="expl"><span>${hans('把解读直接写在经文下面')}</span><small>${cur.ex ? '' : hans('此篇还没有')}</small></button>` : ''}</div>
  ${S.vers.length > 1 && innerWidth >= 700 ? `<div class="fd"><span>${t('layout')}</span>${seg('layout', S.layout, [['inter', t('inter')], ['cols', t('columns')]])}</div>` : ''}
  <div class="fd"><span>${t('font')}</span>${faces()}</div>
  <div class="fd"><span>${t('size')}</span><input type="range" min="0.8" max="1.6" step="0.05" value="${S.size}" data-range="size" aria-label="${t('size')}"></div>
  <div class="fd"><span>${z('怎样翻页', 'Moving through the text')}</span>${seg('flow', S.flow, [['scroll', z('上下滑动', 'Scroll')], ['page', z('左右翻页', 'Turn pages')]])}</div>
  ${readVoice()}
  <div class="fd"><span>${t('theme')}</span>${seg('theme', S.theme, [['auto', t('auto')], ['light', t('light')], ['dark', t('dark')]])}</div>
  <div class="fd"><span>${z('巴利文用什么文字显示', 'Pali script')}</span>${seg('script', S.script, SCRIPTS)}</div>
  <label class="fd"><span>${t('language')}</span><select data-sel="lang">${LANGS.map(([k, n]) => `<option value="${k}" ${k === S.lang ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
  <button class="lnk" data-act="aiset"><span>${t('aikey')}</span>${ic('next')}</button><button class="lnk" data-go="licences"><span>${t('sources')}</span>${ic('next')}</button><p class="hint" style="margin-top:16px">${z('完全免费。没有广告，没有内购，不收集任何资料。', 'Free. No ads, no purchases, no data collection.')}</p>${inPreview() ? '<claude-share></claude-share>' : ''}`); } }); }
async function rerender() { const o = P, k = atStart() ? 0 : topK(), e = k && spotOf(k), off = e ? e.getBoundingClientRect().top : 0, last = { ...S.last }; await reader(cur.u, null, true); S.last = last; if (k) { const n = spotOf(k); if (paged()) reveal(n, true); else if (n) scrollBy(0, n.getBoundingClientRect().top - off); } if (o) { P = o; o.el = null; drawPanel(); }  if (atHome()) home(); }

// ---------- search, sources ----------
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
let Q = { q: '', scope: 'titles' }, srun = 0;
function searchView() {
  const sc = [['titles', z('标题与编号', 'Titles and numbers')], ...GROUPS.flatMap(g => [...g[3], ...g[4]]).filter(c => BOOKS[c]).map(c => [c, bookName(c)])];
  page(t('search'), `<form id="sf"><label class="fld">${ic('search')}<input name="q" type="search" value="${esc(Q.q)}" enterkeyhint="search" autocomplete="off" aria-label="${t('search')}" placeholder="${z('经名、编号、中文或巴利词', 'Title, number, or words')}"></label><div class="sel"><select name="scope" aria-label="${z('在哪里找', 'Where')}">${sc.map(([v, n]) => `<option value="${v}" ${v === Q.scope ? 'selected' : ''}>${esc(v === 'titles' ? n : z('全文：', 'Full text: ') + n)}</option>`).join('')}</select></div></form><div id="sr"></div>`, 'nav');
  const f = $('#sf'), run = () => { Q = { q: f.q.value.trim(), scope: f.scope.value }; doSearch(); }; f.onsubmit = async e => { e.preventDefault(); const x = f.q.value.trim(), r = f.scope.value === 'titles' && /\d/.test(x) ? await spot(x) : null; if (r && !r.rest.replace(/[|\s]/g, '')) return go(to(r.u, r.seg)); run(); f.q.blur(); }; f.scope.onchange = () => f.q.value.trim() && run(); if (Q.q) doSearch(); else f.q.focus();
}
async function doSearch() {
  const run = ++srun, out = $('#sr'), q = Q.q; if (!q || !out) return; out.innerHTML = `<p class="dots">${t('loading')}</p>`; await loadHan(); const f = fold(t2s(q)), zh = /[\u3400-\u9fff]/.test(q); let n = 0, h = '';
  const id = q.toLowerCase().replace(/\s+/g, '').replace(/：/g, ':');
  if (Q.scope === 'titles') {
    const all = Object.keys(BOOKS); const T = await Promise.all(all.map(toc)); if (run !== srun) return; const L = [];
    T.forEach((d, k) => d.list.forEach(x => { const s = x[0] === id ? 3 : x[0].startsWith(id) && /\d/.test(id) ? 2 : fold(t2s(x[3] || '')).includes(f) || fold(x[1]).includes(f) || fold(x[2]).includes(f) ? 1 : 0; if (s) L.push([s, x]); })); L.sort((a, b) => b[0] - a[0]);
    out.innerHTML = `<p class="hint">${z(`${L.length} 篇`, `${L.length} texts`)}</p>` + (L.slice(0, 200).map(([, x]) => `<button class="item" data-go="r-${enc(x[0])}"><b>${esc(title(x))}</b> <i>${esc(x[1])}</i><small>${esc(refname(x[0]))}</small></button>`).join('') || `<p>${t('none')}</p>`); if (!L.length) out.innerHTML += `<p class="hint">${z('可以把“在哪里找”换成某一部经，做全文搜索。', 'Choose a book under “Where” to search its full text.')}</p>`; return;
  }
  const c = Q.scope, d = await toc(c), packs = [...new Set(d.pack)], langs = zh ? ['zhm', 'zh'].filter(v => BOOKS[c].langs.includes(v)) : ['pli', ...(isZh() ? ['en'] : [S.lang in VNAME ? S.lang : 'en', 'en'])].filter((v, i, a) => a.indexOf(v) === i && (v === 'pli' || BOOKS[c].langs.includes(v)));
  if (zh && !langs.length) { out.innerHTML = `<p>${z('这一部还没有中文译本，请用英文或巴利文搜索。', 'No Chinese translation for this book.')}</p>`; return; }
  out.innerHTML = '<p class="hint"></p><div></div>'; const head = out.firstChild, list = out.lastChild;
  for (const p of packs) for (const v of langs) {
    const D = await get(`${v}/${c}-${p}.json`).catch(() => null); if (run !== srun || !$('#sr')) return; if (!D) continue; const PL = v === 'pli' ? null : await get(`pli/${c}-${p}.json`); h = '';
    for (const u in D) { const rows = v === 'pli' ? D[u].map((s, i) => [i, s[2]]) : CO(v) ? D[u].map(s => [s[0], s[2]]) : D[u].t.map((s, i) => [i, s]); for (const [i, s] of rows) { if (!s || i === null) continue; const x = fold(CO(v) ? t2s(s) : s), a = x.indexOf(f); if (a < 0) continue; if (++n > 300) break; const sgs = v === 'pli' ? D[u] : PL[u], key = c === 'dhp' ? null : sgs[i]?.[0].split(':').pop(); const from = Math.max(0, a - 40), cut = CO(v) ? han(v, s) : s.replace(/_/g, ''); h += `<button class="item" data-go="r-${enc(u)}${key ? '---' + enc(key) : ''}"><b style="font-size:15px">${esc(refname(u))} ${esc(title(d.list[d.ix.get(u)]))}</b>${langs.length > 1 && zh ? ` <i style="font-family:var(--ui);font-style:normal;font-size:12.5px">${v === 'zhm' ? '白话' : hans('元亨寺')}</i>` : ''}<small>${from ? '…' : ''}${esc(cut.slice(from, a))}<mark>${esc(cut.slice(a, a + f.length))}</mark>${esc(cut.slice(a + f.length, a + f.length + 90))}</small></button>`; } if (n > 300) break; }
    list.insertAdjacentHTML('beforeend', h); head.textContent = z(`找到 ${Math.min(n, 300)} 处${n > 300 ? '（只显示前 300 处）' : ''}`, `${Math.min(n, 300)} found`); if (n > 300) return;
  }
  if (!n) list.innerHTML = `<p>${t('none')}</p>`;
}
const sources = () => page(t('sources'), `<div class="prose">${isZh() ? hans(SOURCES.zh) : SOURCES.en}</div>`);

// ---------- events ----------
function hideBar() { bar.hidden = true; }
let booking = 0; const openBook = () => { leave(); ACT.unlayer(); };
const ACT = {
  reload: () => location.reload(), close: closePanel, unlayer: () => { hideLayer(); try { history.replaceState(null, '', atHome() ? location.pathname + location.search : '#' + to(cur.u)); } catch {} }, settings, aiset: () => { if (comp.isOpen()) comp.close(); aiSettings(); }, models: showModels, model: b => chooseModel(b.dataset.m), modelall: () => { mdall = true; drawModels(); }, pback: () => openPanel(P.back), prov: b => { const f = $('#aif'); f.provider.value = b.dataset.p; f.provider.onchange(); }, aitab: b => aiSettings(b.dataset.t), voice: b => pickVoice(b.dataset.p), voicedel: () => { const a = getAI(); setAI({ ...a, live: { provider: voiceSet(a).provider, off: 1 } }); $('#vof').provider.value = 'device'; drawVoice(); toast(z('密钥已删除', 'Key deleted')); }, aidel: () => { const l = voiceSet(getAI()); setAI(l.key ? { live: l } : null); toast(z('密钥已删除', 'Key deleted')); closePanel(); },
  tell: () => { comp.open({ listen: false }); document.querySelector('[data-c=life]')?.click(); }, expl: () => { S.inline = !S.inline; save(); rerender(); },
  plain: b => { const ks = b.dataset.ks.split(',').map(Number), k = ks[0]; const el = b.closest('.co p'); mark(k, null, el); const f = () => openPanel({ i: k, tab: 'plain', parts: ks, txt: el?.textContent, el }); pick({ i: k, n: el?.dataset.q, open: f }); f(); }, intro: () => openPanel({ view: () => frame(`<button aria-selected="true">${hans('导读')}</button>`, `<div class="card"><h3>${esc(cur.ex.title)}</h3><p>${esc(cur.ex.intro)}</p><p class="hint">${hans('本 App 编写，不是经文。')}</p></div>`, `<div class="pf"><button data-act="readall">${z('读给我听', 'Read it to me')}</button></div>`) }), readall: () => { closePanel(); comp.read(0); },
  readhere: () => { const k = P.i, n = P.el?.dataset.q; closePanel(); comp.read(k, n); },
  // A tap on a cover opens that book where the reader was. The cover answers at once and stays marked until the text is here.
  book: async b => {
    const v = b.dataset.b, me = ++booking; if (S.vers[0] === v) return openBook(); const sh = $('#layer .lb');
    sh.classList.add('opening'); sh.querySelectorAll('.shelf button').forEach(x => { x.setAttribute('aria-pressed', x === b); x.classList.toggle('busy', x === b); }); b.querySelector('small').textContent = z('正在打开…', 'Opening…');
    try { await toc(cur.c).then(d => { const i = d.ix.get(cur.u); return hasV(d, v, i) ? pack(v, cur.c, d, i) : null; }); } catch { if (me === booking && b.isConnected) { shelfView(); toast(z('没有打开，请检查网络后再点一次', 'Could not open it. Check the connection and tap again')); } return; }
    if (me !== booking || !b.isConnected || !layerOpen()) return;
    S.vers = S.vers.includes(v) ? [v, ...S.vers.filter(x => x !== v)] : [v, ...S.vers.slice(1)]; save(); leave(); await rerender(); if (me === booking) openBook();
  },
  home: () => { hideLayer(); try { history.replaceState(null, '', location.pathname + location.search); } catch {} home(); }, enter: () => leave(), today: b => goToday(+b?.dataset?.n || 0),
  pnote: () => { if (!K) { const s = topEl(), k = +(s.dataset.i ?? s.dataset.a), el = s.closest('.co') && s.dataset.i ? s : undefined, l = el?.querySelector('.lt'); mark(k, null, el); pick({ i: k, n: el?.dataset.q, open: () => openPanel({ i: k, txt: el?.textContent, el, tab: l ? 'plain' : null, parts: l?.dataset.ks.split(',').map(Number) }) }); } K.open(); }, pword: () => { const x = bar.hidden ? K?.x : bar.x; hideBar(); getSelection().removeAllRanges(); x?.open(); }, bnote: () => { hideBar(); getSelection().removeAllRanges(); bar.open?.(); },
  mark: () => { const k = marked(); if (k >= 0) { S.marks.splice(k, 1); toast(z('已取消书签', 'Bookmark removed')); } else { S.marks.unshift({ u: cur.u, s: S.last?.s, t: cur.name }); toast(z('已加书签', 'Bookmarked')); } save(); setTop(); },
  bcopy: async () => { const s = bar.dataset.t; try { await navigator.clipboard.writeText(s); toast(z('已复制', 'Copied')); } catch { toast(z('这里不能自动复制，请用系统菜单', 'Use the system menu to copy')); } hideBar(); }, bword: () => { const w = (bar.dataset.t.match(WORD_RE) || [])[0]; const i = +bar.dataset.i; hideBar(); getSelection().removeAllRanges(); openPanel({ i, tab: 'word', word: bar.dataset.w || w }); },
};
// What is under the finger, or under the selected words: k the passage, x a word or term with its short meaning, open() the notes.
function hit(t, cx, cy) {
  const w = t?.closest('.w'), s = t?.closest('#main .s, #main .co p, #main .ln, #main .ex[data-k]'); if (!s) return null;
  const co = s.closest('.co') && !s.matches('.ex'), k = +(s.dataset.k ?? s.dataset.i ?? s.querySelector('.s')?.dataset.i), txt = co ? s.textContent : undefined, el = co ? s : undefined; let x = null, o = { i: k, txt, el, tab: null };
  if (w) { const q = norm(w.dataset.w || w.textContent); x = { t: w.textContent.replace(/[“”‘’"',.;:?!–—…]/g, ''), w: q, open: () => openPanel({ i: k, tab: 'word', word: q }) }; }
  else if (co) { const g = zhTerm({ clientX: cx, clientY: cy }), l = s.querySelector('.lt'); if (g) x = { t: g.zh.split(/[（、]/)[0], g: convert(g.id, S.script), open: () => openPanel({ i: k, txt, el, tab: 'word', word: g.id }) }; if (l) Object.assign(o, { tab: 'plain', parts: l.dataset.ks.split(',').map(Number) }); }
  else if (s.matches('.ex')) Object.assign(o, { tab: 'plain', parts: [k] }); else if (t.closest('.nt')) o.tab = 'nt';
  return { k, n: el?.dataset.q, el, at: el || s, x, open: () => openPanel({ ...o }) };
}
// One tap never opens anything over the text: it brings the buttons or sends them away. Two quick taps on a passage open its notes; a long press looks a word up.
let tap1 = null, tap2 = -9e9, late = 0;
function doubled(e) { const a = tap1, two = a && e.timeStamp - a.t < 380 && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 32; tap1 = two ? null : { t: e.timeStamp, x: e.clientX, y: e.clientY }; if (two) tap2 = e.timeStamp; return two; }
document.addEventListener('click', async e => {
  const b = e.target.closest('button,[data-go]');
  if (b) { const d = b.dataset; if (d.act) return ACT[d.act](b); if (d.go !== undefined) return go(d.go); if (d.flip) return flip(+d.flip); if (d.nt) return navView(d.nt); if (d.tab) { P.tab = d.tab; return drawPanel(); } if (d.term) return termPanel(d.term); if (d.word) return wordPanel(d.word);
    if (d.find) { closePanel(); Q = { q: d.find, scope: 'sn' }; return go('search'); } if (d.unmark) { S.marks.splice(+d.unmark, 1); save(); setTop(); return navView('marks'); }
    if (d.set) { S[d.set] = d.v; save(); applyLook(); return d.set === 'readby' || d.set === 'theme' || d.set === 'font' && !paged() ? drawPanel() : rerender(); } if (d.ver) { const v = d.ver, k = S.vers.indexOf(v); if (!k) return; if (k > 0) S.vers.splice(k, 1); else if (v === 'pli') S.vers.push(v); else S.vers.splice(S.vers.indexOf('pli') > 0 ? S.vers.indexOf('pli') : S.vers.length, 0, v); save(); b.setAttribute('aria-pressed', S.vers.includes(v)); return rerender(); } return; }
  const pw = e.target.closest('#panel .w'); if (pw) return wordPanel(pw.dataset.w || pw.textContent);
  if (!cur || e.target.closest('#layer,#panel,#talk,#home')) return; const two = doubled(e) || !!e.target.closest('.nt'), sel = getSelection(); if (two) sel?.removeAllRanges(); else if (sel && !sel.isCollapsed || e.timeStamp - tap2 < 500) return; clearTimeout(late); if (comp.reading()) return isUp() ? hide() : show(4000);
  const h = hit(e.target, e.clientX, e.clientY), deck = document.body.classList.contains('deck');
  if (two && h) { if (deck) comp.fold(); if (comp.isOpen()) unlit(); hideBar(); mark(h.k, null, h.el); pick({ i: h.k, n: h.n, open: h.open }, wide() ? h.at : null); return h.open(); }
  if (deck) return comp.fold(); if (P) return h && wide() ? 0 : closePanel(); if (!isUp()) return show(); late = setTimeout(() => { hide(); if (K) unpick(); }, h ? 300 : 0);  // waits a moment: it may be the first of two
});
// a tap on a Chinese technical term opens that term
function zhTerm(e) { let n, o; const p = document.caretPositionFromPoint?.(e.clientX, e.clientY); if (p) { n = p.offsetNode; o = p.offset; } else { const r = document.caretRangeFromPoint?.(e.clientX, e.clientY); if (r) { n = r.startContainer; o = r.startOffset; } } if (!n || n.nodeType !== 3) return null; const s = t2s(n.data); let best = null; for (const g of GLOSS) for (const nm of t2s(g.zh).split(/[（）、]/).filter(Boolean)) { if (nm.length < 2 && !'苦慈悲戒定慧受想行识蕴漏取贪嗔痴'.includes(nm)) continue; for (let a = s.indexOf(nm); a >= 0; a = s.indexOf(nm, a + 1)) if (o >= a && o <= a + nm.length && (!best || nm.length > best.n)) best = { g, n: nm.length }; } return best && best.g; }
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (P) closePanel(); else if (layerOpen()) ACT.unlayer(); else hide(); hideBar(); } });
document.addEventListener('input', e => { if (e.target.dataset.range) { S[e.target.dataset.range] = +e.target.value; save(); applyLook(); layout(); } });
document.addEventListener('change', async e => { if (e.target.dataset.sel === 'lang') { S.lang = e.target.value; S.script = null; S.vers = null; const u = cur.u; cur = null; S.last = { ...S.last, u, s: null }; await boot(true); settings(); } });
document.addEventListener('selectionchange', () => { clearTimeout(document._s); document._s = setTimeout(() => { const s = getSelection(); if (!cur) return hideBar(); if (performance.now() - tap2 < 600) return s?.removeAllRanges(); if (!s || s.isCollapsed || !s.rangeCount) { if (K) K.sel = ''; return hideBar(); } const r = s.getRangeAt(0), host = (r.startContainer.parentElement || main).closest('#main .r'); if (!host) return hideBar(); const T = s.toString().trim(); if (!T) return; const el = r.startContainer.parentElement, sg = el.closest('.s,[data-i]') || host.querySelector('[data-i]'); const q = r.getBoundingClientRect(), wd = el.closest('.w'); bar.dataset.t = T; bar.dataset.n = el.closest('[data-q]')?.dataset.q ?? ''; bar.dataset.i = sg ? sg.dataset.i : host.closest('.b').dataset.a; bar.dataset.w = wd ? norm(wd.dataset.w || wd.textContent) : '';
  // the word itself first: looked for under the beginning, the middle and the end of what is selected
  const Q = [...r.getClientRects()].filter(c => c.width), A = Q[0] || q, Z = Q[Q.length - 1] || q, in2 = n => (n.nodeType === 3 ? n.parentElement : n); let h = null; for (const [n, x, y] of [[r.startContainer, A.left + Math.min(6, A.width / 2), A], [r.startContainer, (A.left + A.right) / 2, A], [r.endContainer, Z.right - Math.min(6, Z.width / 2), Z]]) { const g = hit(in2(n), x, (y.top + y.bottom) / 2); if (g && (!h || g.x && !h.x)) h = g; }
  const i = +bar.dataset.i; pick({ i, sel: T, n: bar.dataset.n || undefined, open: h?.open || (() => openPanel({ i })) }); const x = K.x = bar.x = h?.x; bar.open = K.open;
  bar.innerHTML = `${x ? `<button data-act="pword"><b>${esc(x.t)}</b><span>${esc(x.g || '')}</span></button>` : ''}${!x ? host.classList.contains('pi') ? `<button data-act="bword">${z('查词', 'Look up')}</button>` : `<button data-act="bnote">${t('notes')}</button>` : ''}<button data-act="bcopy">${t('copy')}</button>`; if (x?.w) look(x.w).then(f => { if (bar.x === x && !bar.hidden) { x.g = short(f.r); const e = $('#bar span'); if (e) e.textContent = x.g; put(); } }); const y = scrollY + Math.min(q.bottom + 12, innerHeight - 58), put = () => { bar.hidden = false; bar.style.left = 0; bar.style.left = Math.max(8, Math.min(innerWidth - bar.offsetWidth - 8, q.left + q.width / 2 - bar.offsetWidth / 2)) + 'px'; bar.style.top = y + 'px'; }; put(); }, 250); });

initShell({ can: d => !!(d > 0 ? cur?.next : cur?.prev), flip: d => { closePanel(); hideBar(); return turnTo((d > 0 ? cur.next : cur.prev)[0]); }, moved, resized: () => cur && S.layout === 'cols' && S.vers.length > 1 && (innerWidth >= 700) !== !!main.querySelector('.cols') && rerender(), down: () => comp.isOpen() || unpick() });
halfPanel = halfSheet(panel, '.pb', closePanel); dragDown($('#layer'), () => $('#layer .lb'), () => { hideLayer(true); ACT.unlayer(); });

// ---------- start ----------
const HN = { zh: '巴利三藏', en: 'The Pali Tipitaka', th: 'พระไตรปิฎก', si: 'ත්‍රිපිටකය', my: 'ပိဋကတ်တော်', km: 'ព្រះត្រៃបិដក', lo: 'ພຣະໄຕປິດົກ', vi: 'Tam tạng Pāli', ja: 'パーリ三蔵', ko: '팔리 삼장', hi: 'त्रिपिटक', id: 'Tipitaka Pali', es: 'Canon pali', fr: 'Canon pali', de: 'Pali-Kanon', pt: 'Cânone páli', ru: 'Палийский канон' }, ownName = () => isZh() ? hans(HN.zh) : HN[S.lang] || HN.en;
const DAY = [1, 2, 3, 4, 5, 13, 19, 21, 24, 25, 33, 35, 42, 49, 50, 51, 54, 60, 61, 62, 63, 64, 65, 69, 76, 77, 78, 80, 81, 82, 96, 100, 103, 110, 111, 112, 116, 118, 120, 121, 122, 129, 130, 131, 133, 145, 146, 158, 159, 160, 161, 163, 165, 167, 172, 173, 182, 183, 186, 197, 201, 202, 204, 208, 216, 221, 222, 223, 224, 227, 228, 234, 239, 252, 256, 258, 276, 277, 278, 279, 280, 281, 286, 290, 291, 304, 305, 314, 320, 321, 327, 333, 354, 360, 362, 379, 380];  // verses of the Dhammapada
async function todays(d, i) { const n = DAY[(d * 3 + i) * 37 % DAY.length], r = await findRef('dhp' + n); let p = await passage(r); if (p.approx) p = await passage({ ...r, v: isZh() ? 'zhm' : 'en' }); return { r, n, html: p.h.replace(/<\/p><p[^>]*>/g, '<br>').replace(/<\/?p[^>]*>/g, ''), long: p.h.length > (isZh() ? 90 : 190), lang: p.v === 'pli' ? 'pi' : CO(p.v) ? 'zh' : p.v, lb: `${bookName('dhp')} ${n}` }; }
async function goToday(i) { const { r } = await todays(F.day(), i ?? +($('#home .td')?.dataset.n || 0)); await goPlace(r); const el = main.querySelector('.r.co') && [...main.querySelectorAll('.r.co [data-q]')].filter(e => +e.dataset.i <= r.a && !e.matches('.h,.pn')).pop(), k = el ? +el.dataset.i : r.a, l = el?.querySelector('.lt'), q = el?.dataset.q; mark(k, null, el); if (!comp.isOpen()) pick({ i: k, n: q, open: () => openPanel({ i: k, txt: el?.textContent, el: el || undefined, tab: l ? 'plain' : null, parts: l?.dataset.ks.split(',').map(Number) }) }, el || spotOf(k)); return { k, sel: '', n: q }; }
const placeName = () => cur.name === bookName(cur.c) ? cur.name : !isZh() ? (cur.c === 'dhp' ? refname(cur.u).replace('-', '–') : cur.name) : cur.c === 'dhp' ? `${bookName(cur.c)} · ${cur.name}` : cur.name;
// ---------- the first page: the name, passages for today, and the way back into the text ----------
// The passages are chosen by hand from the text and take turns by date; what is shown is the reader's own version, word for word.
const F = window.FIRST;  // js/first.js has drawn this page already, from what was kept of it
const cleanQ = s => { const st = [], bad = new Set(), c = [...s]; c.forEach((x, i) => { if ('「『'.includes(x)) st.push(i); else if ('」』'.includes(x)) { const k = st.at(-1); if (k !== undefined && '「『'.indexOf(c[k]) === '」』'.indexOf(x)) st.pop(); else bad.add(i); } }); st.forEach(i => bad.add(i)); return c.filter((_, i) => !bad.has(i)).join(''); };  // half of a pair of quotation marks, left over where the passage is cut out of a longer speech
const lines = h => h.replace(/(<[^>]*>|&[a-z]+;)|[^<&，；。：！？\n]+[，；。：！？]+[”’」』）]*/g, (m, tag) => tag || `<i>${m}</i>`);  // Chinese breaks between phrases, not inside them
const reading = () => `<div class="rdg"><button class="op" data-act="enter" aria-hidden="true" tabindex="-1">${bookCover(S.vers[0])}</button><div><button class="pc" data-act="enter"><small>${firstTime() ? z('开始读', 'Start reading') : z('接着读', 'Continue')}</small><b>${esc(placeName())}</b></button><button class="vn" data-go="shelf"><span>${esc(vname(S.vers[0]))}</span><small>${z('换版本', 'Change')}${ic('next')}</small></button></div></div>`;
const rowKey = () => [S.lang, S.vers[0], S.script].join(), dayKey = () => [S.lang, S.vers.find(v => v !== 'pli') || 'pli', S.script].join();
const firstRow = () => `<h1 class="sr">${esc(ownName())}</h1><div class="fst">${reading()}`;
async function dayParts(d) {
  const L = (await Promise.all([0, 1, 2].map(i => todays(d, i).then(x => ({ ...x, n: i })).catch(() => null)))).filter(Boolean).sort((a, b) => a.long - b.long);
  const td = x => `<button class="td" data-act="today" data-n="${x.n}"><span class="q ${x.long ? 'long' : ''}" lang="${x.lang}" ${false ? 'dir="rtl"' : ''}>${/^(zh|ja)/.test(x.lang) ? lines(cleanQ(x.html)) : cleanQ(x.html)}</span><b>${esc(x.lb)}</b></button>`;
  return Object.assign([L[0] ? `<small>${z('今日经文', 'Today')}{D}</small>${td(L[0])}` : '', L[1] ? `<div class="mr">${L.slice(1).map(td).join('')}</div>` : ''], { all: L.length === 3 });
}
async function parts(d) { const k = dayKey(), have = await F.parts(k, d); if (have) { F.keep(k, d, have); return have; } const p = await dayParts(d); if (p.all && k === dayKey()) F.keep(k, d, p); return p; }
// what the next visit starts with
function remember() { if (!cur) return; const c = $('.rdg .cov'), w = c?.offsetWidth, o = { kr: rowKey(), row: firstRow(), look: F.look() }; if (w && F.cur.startsWith('<div class="hb">' + o.row)) o.fs = parseFloat(c.querySelector('.ct').style.fontSize) / w; F.save(o); }
addEventListener('pagehide', remember); document.addEventListener('visibilitychange', () => document.hidden && remember());
async function home() {
  const d = F.day(), row = firstRow(), draw = p => { showHome(F.page(row, p), ACT.enter); fitCovers($('#home')); tint(); }, wait = parts(d), quick = await Promise.race([wait.catch(() => null), new Promise(ok => setTimeout(ok, 60))]);
  if (quick || !F.cur.startsWith('<div class="hb">' + row) || !atHome()) draw(quick || undefined);
  setTop(); show(); $('#orb').dataset.h = z('点一下光，说话或打字', 'Tap the light to talk or type'); remember();
  if (!quick) wait.then(p => atHome() && row === firstRow() && draw(p)).catch(() => {}); wait.then(() => setTimeout(() => parts(d + 1).catch(() => {}), 6000)).catch(() => {});
}
F.make = async () => { const n = DAY.length % 3 ? DAY.length : DAY.length / 3, td = []; for (let d = 0; d < n; d++) td.push(await dayParts(d)); remember(); const o = JSON.parse(localStorage.getItem('tipitaka-first')); return { row: { kr: o.kr, kt: dayKey(), lg: o.look.lang, row: o.row, fs: o.fs }, td, all: td.every(x => x.all) }; };  // for tools/make_first.js
function leave() { if (!atHome()) return; leaveHome(); tint(); setTop(); $('#orb').classList.remove('hintme'); $('#orb').dataset.h = z('读的时候我会收起来，轻点经文就回来', 'Tap the page to bring me back'); if (!comp.isOpen()) greet(); teach(); }
// the colour of the page goes to the light and to the edges of the window
function tint() { const h = atHome(); comp?.dark(h || darkNow()); $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue(h ? '--hb' : '--bg').trim(); }
// the light shows itself for a moment, says how to call it back, and leaves the page to the text
const greet = () => { const first = !S.voice.seen; show(first ? 7000 : 2600); if (first) setTimeout(() => isUp() && !atHome() && $('#orb').classList.add('hintme'), 600); };
async function boot(again) {
  if (S.lang === 'zht') await loadHan(); setLang(S.lang, s2t); defaults(); applyLook(); save();
  const v = cv(); [BOOKS, ZB, GLOSS, EXPL] = await Promise.all([get('books.json'), get(`content/books-${v}.json`), get(`content/glossary-${v}.json`), get(`content/explain-${v}.json`)]); glossIx = new Map(); GLOSS.forEach(g => [g.id, ...g.forms].forEach(f => { if (!glossIx.has(f)) glossIx.set(f, g); })); applyLook(); 
  const deep = location.hash.startsWith('#r-'); await route(); if (atHome() || !again && !deep) await home(); if (!again) { if (!atHome()) greet(); else if (!S.voice.seen) setTimeout(() => atHome() && !comp.isOpen() && $('#orb').classList.add('hintme'), 500); } if (!again && 'serviceWorker' in navigator && !window.BUNDLED && !inPreview() && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
  F.ready();
}
boot().catch(e => { console.error(e); F.ready(); leaveHome(); main.innerHTML = '<div class="rd"><p class="note">没有载入成功，请刷新重试。 / Could not load, please refresh.</p></div>'; });
