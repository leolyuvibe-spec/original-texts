import { t, z, isZh, setLang, detect, LANGS, AI_LANG } from './i18n.js';
import { ask, aiState, getAI, setAI, PROVIDERS, previewReady, inPreview, keyOwner, listModels, tryAI } from './ai.js';
import { LIVE, liveCfg, liveWorks, tryLive, voiceSet } from './live.js';
import { SOURCES } from './sources.js';
import { NAME, WITHOUT } from './config.js';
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
const S = Object.assign({ lang: detect(), theme: 'auto', font: 'song', size: 1, layout: 'inter', vers: null, inline: false, flow: 'scroll', voice: {}, last: null, marks: [] }, ls.get('bible', {}));
const save = () => ls.set('bible', S);
const OWN = { zh: 'cuvs', zht: 'cuvt', en: 'kjv', de: 'lut1912', fr: 'lsg', es: 'rv1909', pt: 'pmb', ru: 'rst', ja: 'jk1955', ko: 'ko1961', vi: 'vi1934', th: 'thkjv', my: 'jvb', hi: 'irv' };
// id: [name shown in Chinese, name elsewhere, language, year]
const VER = { cuvs: ['和合本（简体）', '和合本 (Chinese Union, simplified)', 'zh-Hans'], cuvt: ['和合本（繁体）', '和合本 (Chinese Union, traditional)', 'zh-Hant'], feb: ['中文白话新约 FEB（只有新约）', '中文 FEB (Chinese, plain modern; New Testament)', 'zh-Hans'], wenli: ['文理和合译本（文言）', '文理和合譯本 (Classical Chinese)', 'zh-Hant'], bsb: ['英文 BSB（现代英语）', 'Berean Standard Bible', 'en'], web: ['英文 WEB（现代英语）', 'World English Bible', 'en'], kjv: ['英文 KJV 钦定本', 'King James Version', 'en'], asv: ['英文 ASV 1901', 'American Standard Version', 'en'], orig: ['原文（希伯来文、希腊文）', 'Hebrew and Greek', ''], thkjv: ['泰文 KJV 译本', 'ไทย · Thai KJV', 'th'], jvb: ['缅甸文 耶德逊译本', 'မြန်မာ · Judson', 'my'], irv: ['印地文 IRV', 'हिन्दी · IRV', 'hi'], vi1934: ['越南文 1934', 'Tiếng Việt · 1934', 'vi'], jk1955: ['日文 口语译 1955', '日本語 · 口語訳', 'ja'], ko1961: ['韩文 改译 1961', '한국어 · 개역한글', 'ko'], lut1912: ['德文 路德译本 1912', 'Deutsch · Luther 1912', 'de'], lsg: ['法文 Louis Segond 1910', 'Français · Louis Segond 1910', 'fr'], martin: ['法文 Martin 1744', 'Français · Martin 1744', 'fr'], rv1909: ['西班牙文 RV 1909', 'Español · Reina-Valera 1909', 'es'], pmb: ['葡萄牙文 世界译本', 'Português · Bíblia Mundial', 'pt'], rst: ['俄文 主教会议译本', 'Русский · Синодальный', 'ru'], vd: ['阿拉伯文 凡戴克译本', 'العربية · فان دايك', 'ar'] };
for (const v of WITHOUT) { delete VER[v]; for (const l in OWN) if (OWN[l] === v) delete OWN[l]; }
const vname = v => z(VER[v][0], VER[v][1]), CJ = v => /^(zh|ja|ko)/.test(VER[v][2]);
// The version most used in churches, among those that may be shared freely, comes first.
function defaults() {
  if (S.vers && !S.rev) { const o = OWN[S.lang] || 'kjv'; if (S.vers.length === 1 && S.vers[0] === 'bsb' || S.vers.length === 2 && S.vers[1] === 'bsb') S.vers = [o]; S.vers = S.vers.map(v => v === 'martin' ? 'lsg' : v); }
  S.rev = 2; if (S.vers) S.vers = S.vers.filter(v => VER[v]); if (!S.vers?.length) S.vers = [OWN[S.lang] || 'kjv'];
}
let s2tMap = new Map(); async function loadHan() { const [a, b] = (await get('content/s2t.json')).map(x => [...x]); s2tMap = new Map(a.map((c, i) => [c, b[i]])); }
const s2t = s => [...s].map(c => s2tMap.get(c) || c).join(''), hans = s => S.lang === 'zht' ? s2t(s) : s, cv = () => S.lang === 'zht' ? 'hant' : 'hans';
const darkNow = () => S.theme === 'dark' || S.theme === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches;
// ---------- typefaces ----------
// Each choice is a set: the Chinese face named on the button, and beside it one of the same character for every other script. The sets are in css/app.css, the files in faces/.
const FACES = [['song', '宋体', 'Gentium', "'Noto Serif SC','Songti SC',serif", "'Gentium Book Plus',serif", '明朝体', '명조'], ['kai', '楷体', 'Alegreya', "'LXGW WenKai',KaiTi,serif", 'Alegreya,serif', '教科書体', '바탕'], ['fang', '仿宋', 'Garamond', "'Zhuque Fangsong',FangSong,serif", "'EB Garamond',serif", '古風明朝', '옛명조'], ['sys', '黑体', 'System', 'var(--ui)', 'var(--ui)', 'ゴシック体', '고딕']];
function need(n) { if ($('#f-' + n)) return; const l = document.createElement('link'); l.id = 'f-' + n; l.rel = 'stylesheet'; l.href = `faces/${n}.css`; document.head.append(l); }
const vlang = v => VER[v]?.[2] || (v === "orig" ? "he" : "");
function face(r) {
  const f = FACES.some(x => x[0] === S.font) ? S.font : 'song', L = [S.lang, ...(cur?.vers || []), ...(S.vers || [])].map((x, i) => i ? vlang(x) : x); if (f === 'song') delete r.dataset.font; else r.dataset.font = f;
  if (f === 'kai' || f === 'fang') need('faces'); if (f === 'kai') need('alegreya'); if (f !== 'sys') { if (L.includes('ja')) need('ja'); if (L.includes('ko')) need('ko'); if (f !== 'song') need('he'); }
}
function faces() {
  const c = isZh(), own = S.lang === 'ja' ? 5 : S.lang === 'ko' ? 6 : 0; need('faces'); if (!c) need('alegreya');
  return `<div class="fnt">${FACES.map(x => `<button data-set="font" data-v="${x[0]}" aria-pressed="${x[0] === S.font}"><b ${own ? `class="own" data-face="${x[0]}"` : `style="font-family:${x[c ? 3 : 4]}"`}>${c ? hans('经') : own ? (own === 5 ? '経' : '경') : 'Aa'}</b><span>${c ? hans(x[1]) : own ? x[own] : x[2]}</span>${x[0] === 'song' ? `<small>${z('默认', 'Default')}</small>` : x[0] === 'sys' && c ? `<small>${hans('跟随系统')}</small>` : ''}</button>`).join('')}</div>`;
}
document.fonts?.addEventListener?.('loadingdone', () => { layout(); fitCovers(document); });
function applyLook() { const r = document.documentElement; if (S.theme === 'auto') delete r.dataset.theme; else r.dataset.theme = S.theme; r.style.setProperty('--size', S.size); face(r); r.lang = { zh: 'zh-Hans', zht: 'zh-Hant' }[S.lang] || S.lang; r.classList.toggle('paged', S.flow === 'page'); tint(); }
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => applyLook());

// ---------- books ----------
let IX, B = {}, GLOSS = [], EXPL = {}, GZ = {}, NAMES = {}, ORDER = [], stIx = new Map();
const bname = b => isZh() ? B[b].zh : (NAMES[S.lang] || NAMES.en)[ORDER.indexOf(b)];
const label = (b, c, v) => `${bname(b)} ${c ?? ''}${v ? ':' + v : ''}`.trim();
const nth = (b, c) => `第 ${c} ${b === 'PSA' ? '篇' : '章'}`;
const uid = (b, c) => `r-${b.toLowerCase()}-${c}`;
const pack = async (v, b) => { const n = IX.have[v][b]; return n === undefined ? null : (await get(v === 'orig' ? `orig/${n}.json` : v === 'xref' ? `xref/${n}.json` : `v/${v}-${n}.json`))[b]; };

// ---------- where we are ----------
// The reader is always there; everything else is a layer over it.
let cur = null, comp = null;
function go(h) { if ('#' + h === location.hash || (!h && !location.hash)) return route(h); try { location.hash = h; } catch { route(h); } }
addEventListener('hashchange', () => route());
const LAST = () => S.last && IX.canon[S.last.b] ? [S.last.b, S.last.c, S.last.v] : ['GEN', 1, 0];
async function route(h) {
  if (!ORDER.length) return;  // not loaded yet: boot() routes when it is
  h = h ?? location.hash.slice(1); closePanel(); hideBar(); let m;
  try {
    if ((m = h.match(/^r-([0-9a-z]+)-(\d+)(?:---(\d+))?$/)) && IX.canon[m[1].toUpperCase()]) { hideLayer(); leave(); return await reader(m[1].toUpperCase(), +m[2], +m[3] || 0); }
    if (!cur) await reader(...LAST());
    if ((m = h.match(/^c-([0-9a-z]+)$/)) && IX.canon[m[1].toUpperCase()]) navView('books', m[1].toUpperCase());
    else if ((m = h.match(/^nav(?:-(\w+))?$/))) navView(m[1] || 'books'); else if ((m = h.match(/^t-(\w+)$/))) await topicView(m[1]); else if (h === 'glossary') navView('terms'); else if (h === 'search') searchView(); else if (h === 'shelf') shelfView(); else if (h === 'marks') navView('marks'); else if (h === 'licences') sources(); else hideLayer();
  } catch (e) { console.error(e); main.innerHTML = `<div class="rd"><p class="note">${z('没有载入成功，请检查网络后重试。', 'Could not load. Check the connection and try again.')}</p><button class="btn" data-act="reload">${z('重试', 'Try again')}</button></div>`; }
}
const page = (title, html, back) => { const b = showLayer(esc(title), html, { closeLabel: t('close'), back, backLabel: t('contents'), extra: atHome() ? '' : `<button class="ib" data-act="home" aria-label="${z('首页', 'Home')}">${ic('home')}</button>` }); b.scrollTop = 0; return b; };
function setTop() { if (atHome()) { $('#dock .dr').innerHTML = `<button class="pl" data-go="nav"><span>${t('contents')}</span>${ic('down')}</button><button class="ib" data-act="settings" aria-label="${t('settings')}"><span class="aa">Aa</span></button>`; return; } $('#dock .dr').innerHTML = `<button class="pl" data-go="nav" aria-label="${t('contents')}"><span>${esc(bname(cur.b))}</span><b>${cur.c}</b>${ic('down')}</button><button class="ib nt1 ${K ? 'on' : ''}" data-act="pnote" aria-label="${t('notes')}">${isZh() ? '注' : ic('note')}</button><button class="ib ${marked() >= 0 ? 'on' : ''}" data-act="mark" aria-label="${t('bookmark')}">${ic('mark')}</button><button class="ib" data-act="settings" aria-label="${t('settings')}"><span class="aa">Aa</span></button>`; }
const marked = () => S.marks.findIndex(m => m.b === cur.b && m.c === cur.c);

// ---------- finding a place ----------
let NT = 'books';
// The two parts of the book, by the name each language gives them. They are kept apart everywhere: first page, contents, headings.
const PART = { zh: ['旧约', '新约'], en: ['Old Testament', 'New Testament'], th: ['พันธสัญญาเดิม', 'พันธสัญญาใหม่'], si: ['පැරණි ගිවිසුම', 'අලුත් ගිවිසුම'], my: ['ဓမ္မဟောင်းကျမ်း', 'ဓမ္မသစ်ကျမ်း'], km: ['គម្ពីរសញ្ញាចាស់', 'គម្ពីរសញ្ញាថ្មី'], lo: ['ພັນທະສັນຍາເດີມ', 'ພັນທະສັນຍາໃໝ່'], vi: ['Cựu Ước', 'Tân Ước'], ja: ['旧約聖書', '新約聖書'], ko: ['구약', '신약'], hi: ['पुराना नियम', 'नया नियम'], id: ['Perjanjian Lama', 'Perjanjian Baru'], es: ['Antiguo Testamento', 'Nuevo Testamento'], fr: ['Ancien Testament', 'Nouveau Testament'], de: ['Altes Testament', 'Neues Testament'], pt: ['Antigo Testamento', 'Novo Testamento'], ru: ['Ветхий Завет', 'Новый Завет'] };
const partOf = b => ORDER.indexOf(b) < 39 ? 0 : 1, part = n => isZh() ? hans(PART.zh[n]) : (PART[S.lang] || PART.en)[n];
const PO = ['<i lang="he" dir="rtl">תורה נביאים וכתובים</i>', '<i lang="el">Καινὴ Διαθήκη</i>'];
const KIND = [['律法书', 'Law', 0, 5], ['历史书', 'History', 5, 17], ['诗歌智慧', 'Poetry and wisdom', 17, 22], ['先知书', 'Prophets', 22, 39], ['福音书与使徒行传', 'Gospels and Acts', 39, 44], ['书信', 'Letters', 44, 65], ['启示录', 'Revelation', 65, 66]];
function grid(b) { const ex = c => isZh() && EXPL[`${b}.${c}`]; return `<div class="grid" data-grid="${b}">${isZh() ? `<p>${esc(B[b].d)}</p>` : ''}${Array.from({ length: IX.canon[b].length }, (_, i) => `<button data-go="${uid(b, i + 1)}" class="${ex(i + 1) ? 'has' : ''} ${cur.b === b && cur.c === i + 1 ? 'here' : ''}">${i + 1}</button>`).join('')}</div>`; }
// the shelf: one cover for each version, the one being read first; another one, when tapped, takes its place
const bookCover = v => cover(v);
// Versions always stand in the same place: those in the reader's language first, then English, then the original and the other languages. The one being read is only marked.
function shelfView() {
  const all = Object.keys(VER), of = l => all.filter(v => vlang(v).slice(0, 2) === l), me = S.lang.slice(0, 2), own = of(me), G = [[z('中文', LANGS.find(x => x[0] === S.lang)[1]), own]]; if (me !== 'en') G.push([z('英文', 'English'), of('en')]); 
  const rest = all.filter(v => !G.some(g => g[1].includes(v)) && v !== 'orig'); G.push([z('原文与其他语言', 'Original and other languages'), ['orig', ...rest]]);
  const b = page(z('书架', 'Versions'), `<p class="hint">${z('选好的版本会一直用下去，不用每次选。想几个版本一起看，在经文页的 Aa 里加对照。', 'Your choice is kept until you change it. To read versions side by side, add them under Aa in the text.')}</p>${G.filter(g => g[1].length).map(([n, L]) => `<p class="gt">${esc(n)}</p><div class="shelf">${L.map(v => `<button data-act="book" data-b="${v}" aria-pressed="${v === S.vers[0]}">${bookCover(v)}<small>${v === S.vers[0] ? `<i>${z('正在读', 'Reading now')}</i>` : ''}${esc(vname(v))}</small></button>`).join('')}</div>`).join('')}`);
  fitCovers(b); const x = b.querySelector('[aria-pressed=true]'); if (x) { const t = x.getBoundingClientRect(), h = b.getBoundingClientRect(); if (t.bottom > h.bottom - 20) b.scrollTop += t.top - h.top - h.height * .3; }
}
function navView(tab, book) {
  NT = tab; const TB = [['books', z('经卷', 'Books')], ['topics', z('从处境读起', 'By situation')], ['terms', t('glossary')], ['marks', t('bookmarks')]]; let h = '', half = 0;
  if (tab === 'ot' || tab === 'nt') { half = tab === 'nt' ? 1 : 0; tab = NT = 'books'; if (!book && partOf(cur.b) !== half) book = '-'; } else half = partOf(book || cur.b);
  if (tab === 'books') { const o = book || cur.b; h = `<div class="half" role="tablist">${[0, 1].map(n => `<button role="tab" data-nt="${n ? 'nt' : 'ot'}" aria-selected="${n === half}"><b>${esc(part(n))}</b><small>${z(n ? '27 卷' : '39 卷', n ? '27' : '39')}</small></button>`).join('')}</div>` + KIND.filter(k => (k[2] < 39 ? 0 : 1) === half).map(([zh, en, a, e]) => `<p class="gt">${z(zh, en)}</p><div class="bk">${ORDER.slice(a, e).map(b => `<button data-bk="${b}" aria-expanded="${b === o}">${esc(bname(b))}</button>${b === o ? grid(b) : ''}`).join('')}</div>`).join('') + (isZh() ? `<p class="hint">${hans('有颜色的章有白话解读。')}</p>` : ''); }
  else if (tab === 'topics') h = TOPICS.map(x => `<button class="item big" data-go="t-${x.id}"><b>${z(x.zh, x.en)}</b></button>`).join('') + `<div class="btns"><button class="btn" data-act="tell">${z('说说你的处境', 'Say it in your own words')}</button></div>`;
  else if (tab === 'terms') h = `<p class="hint">${z('圣经里最常见、也最容易望文生义的词。', 'The words that matter most, and are most easily misread.')}</p>` + GLOSS.map(g => `<button class="item" data-term="${esc(g.id)}"><b>${esc(isZh() ? g.zh : g.en)}</b>${isZh() ? ` <i>${esc(g.en)}</i><small>${esc(g.short)}</small>` : ''}</button>`).join('');
  else h = S.marks.map((m, k) => `<div class="mk"><button class="item" data-go="${uid(m.b, m.c)}${m.v ? '---' + m.v : ''}"><b>${esc(label(m.b, m.c, m.v))}</b><small>${esc(m.q || '')}</small></button><button class="ib" data-unmark="${k}" aria-label="${t('del')}">${ic('x')}</button></div>`).join('') || `<p class="hint">${z('还没有书签。阅读时点底部的书签图标即可添加。', 'No bookmarks yet. Tap the bookmark icon while reading.')}</p>`;
  const b = page(z('翻到哪里', 'Go to'), `<button class="fld" data-go="search">${ic('search')}${z('搜经文，或输入“约3:16”', 'Search, or type “John 3:16”')}</button><div class="tabs2" role="tablist">${TB.map(([k, n]) => `<button role="tab" data-nt="${k}" aria-selected="${k === tab}">${esc(n)}</button>`).join('')}</div>${h}`);
  if (tab === 'books' && (book || !atHome())) { const e = b.querySelector('.grid'); if (e && e.offsetTop > b.clientHeight * .6) b.scrollTop = e.offsetTop - 240; }
}
function pickBook(b, el) { const g = $('#layer .grid'), was = g?.dataset.grid; g?.remove(); document.querySelectorAll('#layer [data-bk]').forEach(x => x.setAttribute('aria-expanded', 'false')); if (was === b) return; el.setAttribute('aria-expanded', 'true'); el.insertAdjacentHTML('afterend', grid(b)); el.nextElementSibling.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }

// ---------- reader ----------
const wtext = w => w[0].replace(/[\/¶]/g, '').trim();
let rid = 0;
async function reader(b, c, v, force) {
  const nc = IX.canon[b].length; c = Math.min(Math.max(1, c), nc); const he = ORDER.indexOf(b) < 39;
  if (cur && cur.b === b && cur.c === c && !force) { if (v) jump(v); return; }
  const me = ++rid, slow = setTimeout(() => me === rid && (main.innerHTML = `<div class="rd"><p class="dots">${t('loading')}</p></div>`), 350);
  let vers = S.vers.filter(x => VER[x]), P1; if (!vers.length) vers.push('kjv');
  try { P1 = await Promise.all(vers.map(x => pack(x, b))); } finally { clearTimeout(slow); } if (me !== rid) return;
  const D = {}; vers.forEach((x, i) => D[x] = P1[i]); const lack = vers.filter(x => !D[x]); if (lack.length) { vers = vers.filter(x => D[x]); if (!vers.length) { const o = OWN[S.lang] || 'kjv'; vers = [o]; D[o] = await pack(o, b); if (me !== rid) return; } }
  const O = D.orig, count = IX.canon[b][c - 1], ex = isZh() ? EXPL[`${b}.${c}`] : null; cur = { u: `${b}.${c}`, b, c, D, vers, ex, he, count }; face(document.documentElement);
  const cols = S.layout === 'cols' && vers.length > 1 && innerWidth >= 700; const first = vers.find(x => x !== 'orig'); let body = '';
  for (let i = 1; i <= count; i++) {
    const rows = vers.map(x => {
      if (x === 'orig') { const W = O?.[`${c}.${i}`]; return W ? `<div class="r or ${he ? 'he' : ''}" lang="${he ? 'he' : 'el'}" ${he ? 'dir="rtl"' : ''}>${W.map((w, k) => `${w[5] && !W[k - 1]?.[5] ? '<span class="vr">〔' : ''}<span class="w" data-k="${k}">${esc(wtext(w))}</span>${w[5] && !W[k + 1]?.[5] ? '〕</span>' : ''}`).join(' ')}</div>` : '<div></div>'; }
      const s = D[x]?.[c - 1]?.[i - 1]; if (s === '↑') return `<div class="r gap">${z('（与上一节合并）', '(joined with the verse above)')}</div>`; if (!s) return `<div class="r gap">${z('（这个版本这里没有这一节）', '(this version has no such verse here)')}</div>`;
      return `<div class="r ${CJ(x) ? 'cj' : 'lat'}" lang="${VER[x][2]}" ${x === 'vd' ? 'dir="rtl"' : ''} data-x="${x}">${x === first && ex?.parts[i] && !S.inline ? esc(s).replace(/(&[a-z]+;|.)$/u, m => `<span class="nb">${m}<button class="lt" data-act="plain" aria-label="${t('plain')}"></button></span>`) : esc(s)}</div>`;
    }).join('');
    body += `<div class="b" data-v="${i}" style="--n:${vers.length}">${rows.replace(/^(<div class="r[^>]*>)/, `$1<sup class="no">${i}</sup>`)}${ex?.parts[i] && S.inline ? `<div class="r ex">${esc(ex.parts[i])}</div>` : ''}</div>`;
  }
  const i = ORDER.indexOf(b), p = c > 1 ? [b, c - 1] : i > 0 ? [ORDER[i - 1], IX.canon[ORDER[i - 1]].length] : null, n = c < nc ? [b, c + 1] : i < 65 ? [ORDER[i + 1], 1] : null;
  main.innerHTML = `<article class="rd ${cols ? 'cols' : ''} ${vers.length === 1 ? 'one' : ''} ${/^zh/.test(VER[vers[0]][2]) ? 'hz' : ''}"><header class="hd ${c === 1 ? 'first' : ''}">${c === 1 && (b === 'GEN' || b === 'MAT') ? `<div class="part"><b>${esc(part(he ? 0 : 1))}</b>${PO[he ? 0 : 1]}</div>` : ''}${c === 1 ? otitle(b) : ''}<div class="c">${esc(part(he ? 0 : 1))} · ${esc(bname(b))}</div><h1>${z(nth(b, c), String(c))}</h1>${ex ? `<button class="p u lead" data-act="intro">${esc(ex.title)}</button>` : c === 1 && isZh() ? `<div class="p u">${esc(B[b].d)}</div>` : ''}</header>
  ${lack.length ? `<p class="note">${z(`${lack.map(vname).join('、')}没有这一卷。`, `Not available for this book: ${lack.map(vname).join(', ')}.`)}</p>` : ''}${ex && S.inline ? `<div class="intro"><b>${hans('导读')}</b>${esc(ex.intro)} <small>${hans('（本 App 编写，不是经文）')}</small></div>` : ''}${body}
  <p class="credit">${vers.map(x => esc(vname(x))).join(z('；', '; '))}</p><nav class="nav">${p ? `<button data-flip="-1"><small>${z('上一章', t('prev'))}</small>${esc((partOf(p[0]) !== partOf(b) ? part(partOf(p[0])) + ' · ' : '') + label(...p))}</button>` : ''}${n ? `<button data-flip="1"><small>${z('下一章', t('next'))}</small>${esc((partOf(n[0]) !== partOf(b) ? part(partOf(n[0])) + ' · ' : '') + label(...n))}</button>` : ''}</nav></article>`;
  Object.assign(cur, { prev: p, next: n }); document.title = `${label(b, c)} · ${appName()}`; S.last = { b, c, v: v || 0 }; save(); setTop(); resetPage(); layout(); if (!comp?.reading()) hide(); if (K) unpick(); if (comp?.isOpen()) comp.refresh(); teach();
  if (v) jump(v, true); else toTop();
}
// next or previous chapter, without piling up steps for the back button
async function turnTo(p, v) { try { history.replaceState(null, '', '#' + uid(...p) + (v ? '---' + v : '')); } catch {} await reader(...p, v || 0); }
const block = v => main.querySelector(`.b[data-v="${v}"]`);
function jump(v, now) { const e = block(v); if (!e) return; reveal(e, now); if (now) setTimeout(() => e.isConnected && reveal(e, true), 60); mark(v); }
function mark(v, w) { main.querySelectorAll('.b.on,.w.on').forEach(e => e.classList.remove('on')); block(v)?.classList.add('on'); w?.classList.add('on'); }
// the passage the talk has lit, while it can be seen
const litK = () => { const e = main.querySelector('.b.has'), r = e?.getBoundingClientRect(); return r && r.bottom > 0 && r.top < innerHeight ? +e.dataset.v : 0; };
const topV = () => +(topBlock()?.dataset.v || 1);
function lit(a, e, one) { unlit(); for (let i = a; i <= e; i++) { const b = block(i); if (!b) continue; b.classList.add('has');  } document.body.classList.add('focus'); reveal(block(a)); }
function unlit() { document.body.classList.remove('focus'); main.querySelectorAll('.has').forEach(e => e.classList.remove('has')); }
let stm; const moved = () => { if (paged()) hideBar(); clearTimeout(stm); stm = setTimeout(() => { if (cur && S.last?.b === cur.b && S.last.c === cur.c) { S.last.v = atStart() ? 0 : topV(); save(); } }, 400); };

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
  if (atHome() || !K) return null; const note = P && !P.sys, r = block(K.i)?.getBoundingClientRect(); if (!note && !(r && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth)) return null;
  const box = note ? $('.pb', panel)?.innerText : K.x ? `${K.x.t}: ${K.x.g || ''}` : ''; return { k: K.i, sel: K.sel, n: K.n, box: (box || '').replace(/\s+/g, ' ').trim().slice(0, 900) };
}

// ---------- the sheet ----------
let P = null, halfPanel = null;
function openPanel(o) { P = o; panel.hidden = false; document.body.classList.add('pan'); document.body.classList.toggle('noted', !!K && !o.sys); drawPanel(); if (o.i && !wide()) setTimeout(() => P === o && reveal(block(o.i), 'if'), 60); }
function closePanel() { panel.hidden = true; halfPanel?.half(); P = null; document.body.classList.remove('pan', 'noted'); }
const frame = (tabs, body, foot = '') => { const y = $('.pb', panel)?.scrollTop, same = panel.dataset.k === (P?.key || ''); panel.dataset.k = P?.key || ''; panel.innerHTML = `<div class="ph"><i class="grab"></i><div class="tabs" role="tablist">${tabs}</div><button class="x" data-act="close" aria-label="${t('close')}">${ic('x')}</button></div><div class="pb">${body}</div>${foot}`; if (same && P?.key) $('.pb', panel).scrollTop = y; };
const askBar = () => `<div class="pf"><button data-act="readhere">${z('从这里读给我听', 'Read aloud from here')}</button></div>`;
function segText(v, k) { if (v === 'orig') return (cur.D.orig?.[`${cur.c}.${k}`] || []).map((w, i, W) => (w[5] && !W[i - 1]?.[5] ? '〔' : '') + wtext(w) + (w[5] && !W[i + 1]?.[5] ? '〕' : '')).join(' '); let s = cur.D[v]?.[cur.c - 1]?.[k - 1] || ''; while (s === '↑' && k > 1) s = cur.D[v][cur.c - 1][--k - 1]; return s; }
const mainV = () => cur.vers.find(v => v !== 'orig') || 'orig';
const words = async k => ((await pack('orig', cur.b))?.[`${cur.c}.${k}`]) || [];
const STOPZ = new Set([...'的了在是不人我你他她它们和也这那有以上下中就与对说来去到个一']);
// which original words probably stand behind the tapped word: compares the glosses, so it is offered only as a hint
function hits(W, tap, v) {
  if (!tap) return new Set(); const r = new Set(); const low = tap.toLowerCase();
  W.forEach((w, i) => { const g = GZ[w[3]] || ''; if (/[\u3400-\u9fff]/.test(tap)) { if (g && !STOPZ.has(tap) && g.replace(/（.*?）/g, '').includes(tap)) r.add(i); } else if (/^en$/.test(VER[v]?.[2]) && low.length > 2) { const G = w[2].toLowerCase().match(/[a-z]+/g) || []; if (G.some(x => x === low || (low.length > 4 && x.length > 3 && (x.startsWith(low.slice(0, -2)) || low.startsWith(x.slice(0, -1)))))) r.add(i); } });
  return r.size > 4 ? new Set() : r;
}
const gz = w => isZh() ? GZ[w[3]] || '' : '';
function terms(k, W) { const st = new Set(W.map(w => w[3])), tx = cur.vers.filter(CJ).map(v => segText(v, k)).join(' '); const T = GLOSS.filter(g => isZh() ? g.zh.split('、').some(n => n.length > 1 && tx.includes(n)) || (g.zh.split('、').some(n => n.length === 1 && tx.includes(n)) && g.st.some(s => st.has(s))) : false); return T.filter(g => !T.some(o => o !== g && o.zh.split('、').some(a => g.zh.split('、').every(b2 => a !== b2 && a.includes(b2)))) || g.st.some(s => st.has(s))); }
async function drawPanel() {
  if (!P) return; const me = P; if (P.view) return P.view(); const k = P.i, W = await words(k), T = terms(k, W), X = (await pack('xref', cur.b))?.[`${cur.c}.${k}`] || []; if (P !== me) return;
  const part = cur.ex?.parts[k], tabs = []; if (part) tabs.push(['plain', t('plain')]); if (T.length) tabs.push(['term', t('glossary')]); tabs.push(['orig', t('original')]); if (X.length) tabs.push(['xref', z('串珠', 'Cross references')]);
  if (!tabs.some(x => x[0] === P.tab)) P.tab = P.term ? 'term' : part ? 'plain' : 'orig';
  const th = tabs.map(([id, n]) => `<button role="tab" aria-selected="${id === P.tab}" data-tab="${id}">${esc(n)}</button>`).join(''), head = `<p class="qt"><b>${esc(label(cur.b, cur.c, k))}</b> ${esc(segText(mainV(), k))}</p>`; let h = head;
  if (P.tab === 'plain') h += `<div class="card"><p style="font-size:17px">${esc(part)}</p><p class="hint">${hans('本 App 编写的白话解读，初稿，欢迎指正。')}</p></div>`;
  else if (P.tab === 'term') { const f = P.term ? [...T].sort((a, b) => (b.id === P.term) - (a.id === P.term)) : T; h += f.map(termCard).join('') + `<p class="hint">${hans('本 App 编写，初稿。')}</p>`; }
  else if (P.tab === 'orig') { const H = hits(W, P.tap, P.x); h += (H.size ? `<p class="hint">${z(`标亮的词可能对应“${esc(P.tap)}”。`, `Highlighted: probably behind “${esc(P.tap)}”.`)}</p>` : '') + `<div>${W.map((w, i) => `<button class="ow ${H.has(i) ? 'hit' : ''}" data-st="${esc(w[3])}" data-k="${i}"><span class="a" ${cur.he ? 'dir="rtl" lang="he"' : 'lang="el"'}>${esc(wtext(w))}</span><i>${esc(w[1].replace(/\//g, ''))}</i>${w[5] ? `<em class="tag">${z('有的版本没有', 'not in every edition')}</em>` : ''}<span class="g">${esc(gz(w))} <small>${esc(w[2].replace(/[<>]/g, m => m === '<' ? '〈' : '〉').replace(/\//g, ' '))}</small></span></button>`).join('')}</div>${W.some(w => w[5]) ? `<p class="hint" style="margin-top:14px">${cur.he ? z('〔 〕里的词，通行的希伯来文本没有，据其他古代抄本或译本补入。', 'Words in 〔 〕 are not in the standard Hebrew text; they come from other ancient witnesses.') : z('〔 〕里的词，只见于一部分希腊文版本。古代抄本之间本来就有出入，所以各译本有的有这几个字，有的没有。', 'Words in 〔 〕 are found only in some Greek editions. Ancient manuscripts differ, which is why some translations have these words and others do not.')}</p>` : ''}<p class="hint" style="margin-top:14px">${z('点一个词看词典。逐词资料：STEP Bible（CC BY 4.0）；中文释义为本 App 补充。', 'Tap a word for the lexicon. Word data: STEP Bible (CC BY 4.0).')}</p>`; }
  else { frame(th, h + `<p class="dots">${t('loading')}</p>`); const v = mainV() === 'orig' ? OWN[S.lang] || 'kjv' : mainV(); const L = await Promise.all(X.map(async r => { const m = r.match(/^(\w+?)\.(\d+)\.(\d+)(?:-(?:(\d+)\.)?(\d+))?$/); const bk = await pack(v, m[1]), ch = bk?.[m[2] - 1] || []; const e = m[5] && !m[4] ? Math.min(+m[5], +m[3] + 3) : +m[3]; let s = ''; for (let j = +m[3]; j <= e; j++) if (ch[j - 1] && ch[j - 1] !== '↑') s += (s ? ' ' : '') + ch[j - 1]; return `<button class="xr" data-go="${uid(m[1], m[2])}---${m[3]}"><b>${esc(label(m[1], m[2], m[3]))}${m[5] ? `–${m[4] ? m[4] + ':' : ''}${m[5]}` : ''}</b><span>${esc(s.slice(0, 220))}${s.length > 220 ? '…' : ''}</span></button>`; })); h += L.join('') + `<p class="hint">${z('串珠：OpenBible.info（CC BY），按读者投票的相关程度排列。', 'Cross references: OpenBible.info (CC BY), most relevant first.')}</p>`; }
  if (P !== me) return; frame(th, h, askBar()); $('.tabs [aria-selected=true]', panel)?.scrollIntoView({ block: 'nearest', inline: 'center' }); if (P.tab === 'orig') $('.ow.hit', panel)?.scrollIntoView({ block: 'center' });
}
const termCard = g => `<div class="card" style="margin-bottom:26px"><h3>${esc(isZh() ? g.zh : g.en)}</h3>${isZh() ? `<p class="hint">${esc(g.en)}</p><p class="one1">${esc(g.short)}</p>${g.body.map(b => `<p>${esc(b)}</p>`).join('')}${g.not_ ? `<p class="no">${hans('别误会：')}${esc(g.not_)}</p>` : ''}` : ''}<div class="btns">${g.st.slice(0, 5).map(s => `<button class="btn s2" data-st="${s}">${s[0] === 'H' ? z('希伯来文', 'Hebrew') : z('希腊文', 'Greek')} ${esc(isZh() ? (GZ[s] || '').split(/[；（]/)[0] : s)}</button>`).join('')}</div></div>`;
async function lexCard(s) { const d = (await get(`lex/${s[0]}${Math.floor(+s.slice(1) / 500)}.json`).catch(() => ({})))[s]; if (!d) return `<p>${t('none')}</p>`; return `<h2 class="wd" lang="${s[0] === 'H' ? 'he' : 'el'}">${esc(d[0])}</h2><div class="ro" style="font:italic 17px var(--pali);color:var(--mute)">${esc(d[1])}</div>${isZh() && GZ[s] ? `<p class="gz">${esc(GZ[s])}</p>` : ''}${GLOSS.filter(g => isZh() && g.st.includes(s)).slice(0, 2).map(g => `<button class="btn s2" data-term="${g.id}">${esc(z(`“${g.zh.split('、')[0]}”详解`, g.en))}</button> `).join('')}<div class="lm"><h3>${esc(d[2])}<small>${z(`全书出现约 ${d[4]} 次`, `about ${d[4]} times`)}</small></h3><div class="lex">${esc(d[3])}</div></div><p class="hint" style="margin-top:16px">${esc(s)} · STEP Bible ${z('简明词典', 'brief lexicon')}（CC BY 4.0）</p>`; }
async function lexPanel(s) { const back = P && P.i ? { ...P } : P?.back || null; openPanel({ back, i0: back?.i, view: async () => frame(`${back ? `<button data-act="pback">← ${t('original')}</button>` : ''}<button aria-selected="true">${z('词典', 'Lexicon')}</button>`, await lexCard(s)) }); }
function termPanel(id) { const g = GLOSS.find(x => x.id === id); if (g) openPanel({ back: P?.i ? { ...P } : P?.back, view: () => frame(`<button aria-selected="true">${t('glossary')}</button>`, termCard(g) + `<p class="hint">${z('本 App 编写，初稿。', '')}</p>`) }); }

// ---------- AI ----------
const REFRULE = 'When you point to a passage, write only its reference in double square brackets with the three-letter book code, for example [[JHN 3:16]] or [[MAT 5:3-10]]. The app then shows the reader its own text of that passage. Never write out scripture from memory, not even part of a verse; a word or short phrase may be quoted only if it stands in the passage supplied. Leave out any reference you are not sure of.';
const SYS = guide => `You are the reading companion inside a Bible reading app. Reply in ${AI_LANG[S.lang]}.
How to explain: start with the point in one or two plain sentences, then unfold it with everyday examples, so that someone with no background keeps reading. Short paragraphs, no filler, no preaching.
Accuracy: never guess the meaning of a term from its Chinese characters or its everyday sense (for example 虚心, 义, 肉体, 道, 称义). Give the Hebrew, Aramaic or Greek word, what it meant in context, and the usual misunderstanding. Work from the passage and original words supplied; keep apart (1) what the text itself says, (2) historical and literary background, (3) your own reading. If you are unsure, or the passage does not answer the question, say so.
Neutral ground: explain the text, not the doctrine of any church. Do not speak for Catholic, Orthodox, Protestant or any other teaching, and do not bring up points on which they divide, such as the Trinity, the nature of Christ, the sacraments, Mary, or who is saved. If the reader asks about one, say briefly that people read this differently, show what the words of the text say, and stop there without ranking the views. Do not urge the reader to believe, join, convert or leave.
References: ${REFRULE}
For serious personal distress or abuse, be kind and suggest talking to someone they trust or a professional; never use a verse to tell someone to stay in danger.
Voice: the reader may be listening rather than reading, with the scripture open in front of them. Write the way a good teacher talks: short sentences, no headings, no tables. Keep an answer under about 150 words unless the reader asks for more.
Turning the page: a line that holds only “>> ” and one reference, for example “>> JHN 3:16-18”, makes the app turn to that passage and light it up. Put such a line first when the reader asks to be shown or taken somewhere, or before you explain a passage other than the one on screen. At most four in an answer, each on its own line. The reader then sees the words, so do not repeat them.
If the reader tells you about something in their life: first show in one or two sentences that you understood, without diagnosing or preaching. Then choose one passage that speaks to it, turn to it, say what it says in its own setting and why it may fit, and finish with one small next step or a gentle question.
Use simple Markdown only (paragraphs, bold, short lists).${guide ? `
Guided reading: you are leading the reader through one whole chapter, in the order of the text, in three to six steps, one step per reply, each under about 250 words. Begin a step with a bold line “step / total: short title”, then a “>> ” line with the reference of its verses. Then: what happens or is said there, in plain words; one word that is easily misread, with the original; one everyday comparison; and one short question that sends the reader back to the text. Then stop and wait. If the reader answers, respond honestly to the answer first, then go on. After the last step sum up the chapter in three sentences and name what the text leaves open.` : ''}`;
let aiW = [], aiSel = '';
function context(k) {
  const a = Math.max(1, k - 4), b = Math.min(cur.count, k + 4), v = mainV(); let s = `Passage: ${NAMES.en[ORDER.indexOf(cur.b)]} ${cur.c}:${k} (${label(cur.b, cur.c, k)})\n`;
  cur.vers.forEach(x => s += `${VER[x][1]}: ${segText(x, k)}\n`); s += `Context (${v}): `; for (let j = a; j <= b; j++) s += `${j} ${segText(v, j)} `;
  if (aiW.length) s += `\nOriginal words, in order: ${aiW.map(w => `${wtext(w)} (${w[1]}, ${w[3]}) “${w[2]}”${w[5] ? ' [only in some editions]' : ''}`).join('; ')}`; if (aiSel) s += `\nWords the reader selected: ${aiSel}`; return s + '\n';
}
async function guideText() {  // the whole chapter with verse numbers
  const v = mainV() === 'orig' ? 'kjv' : mainV(), D = cur.D[v] || await pack(v, cur.b), O = (await pack('orig', cur.b)) || {}, L = D?.[cur.c - 1] || []; let s = `${NAMES.en[ORDER.indexOf(cur.b)]} ${cur.c} (${label(cur.b, cur.c)}), ${VER[v][1]}:\n` + L.map((x, i) => x && x !== '↑' ? `${i + 1} ${x}` : '').filter(Boolean).join('\n');
  const o = L.map((_, i) => `${i + 1} ${(O[`${cur.c}.${i + 1}`] || []).map(wtext).join(' ')}`).join('\n'); return s + (o.length < 12000 ? `\n\nOriginal text:\n${o}` : '');
}
// A reference in an answer is only a pointer: the app checks that it exists and shows its own copy of the text.
function findRef(x) {
  let m = x.trim().match(/^([1-3]?[A-Za-z]{2,3})[ .](\d+)(?:[:.](\d+)(?:\s*[-–—]\s*(\d+))?)?$/), r = m && IX.canon[m[1].toUpperCase()] ? { b: m[1].toUpperCase(), c: +m[2], v: +m[3] || 0, e: +m[4] || 0 } : null;
  if (!r) { const e = (x.match(/[-–—]\s*(\d+)\s*节?$/) || [])[1]; r = parseRef(x.replace(/\s*[-–—]\s*\d+\s*节?$/, '')); if (r) r.e = +e || 0; }
  if (!r || !r.c || r.c > IX.canon[r.b].length || r.v > IX.canon[r.b][r.c - 1]) return null; r.e = Math.min(Math.max(r.v, r.e), IX.canon[r.b][r.c - 1]); return r;
}
const shown = () => (cur?.vers || S.vers).find(v => v !== 'orig') || 'kjv';
async function passage(b, c, v, e, nums) { const x = shown(); let ver = x, ch = (await pack(x, b))?.[c - 1]; if (!ch?.slice(v - 1, e).some(Boolean)) { ver = 'kjv'; ch = (await pack('kjv', b))?.[c - 1] || []; } let o = ''; for (let j = v; j <= e; j++) { const q = ch[j - 1]; if (q && q !== '↑') o += (nums ? `<sup>${j}</sup>` : o ? ' ' : '') + esc(q); } return { ver, html: CJ(ver) ? o.replace(/([\u3000-\u9fff\uff00-\uffef]) /g, '$1') : o }; }
const refLabel = r => label(r.b, r.c, r.v || undefined) + (r.e > r.v ? `–${r.e}` : '');
async function hydrate(root) {
  const seen = new Set(); for (const el of root ? root.querySelectorAll('.ref[data-ref]') : []) {
    const mv = !!el.closest('.mv'), r = findRef(el.dataset.ref); delete el.dataset.ref; if (!r) { el.className = 'ref bad'; el.textContent = z('（AI 给出的出处查不到，已略去）', '(reference not found, left out)'); continue; }
    const lb = refLabel(r), to = uid(r.b, r.c) + (r.v ? '---' + r.v : ''); el.outerHTML = `<button class="ref" data-go="${to}" data-lb="${esc(lb)}">${esc(lb)}</button>`; if (seen.has(lb) || !r.v || mv) continue; seen.add(lb);
    const btn = [...root.querySelectorAll('.ref[data-lb]')].filter(q => q.dataset.lb === lb)[0], host = btn.closest('li,p,h4,blockquote'); const last = Math.min(r.e, r.v + 5), t1 = await passage(r.b, r.c, r.v, last).catch(() => null); if (!t1?.html) continue;
    const box = `<button class="cite" data-go="${to}"><b>${esc(lb)} · ${esc(vname(t1.ver))}</b><span lang="${VER[t1.ver][2]}">${t1.html}${last < r.e ? '…' : ''}</span></button>`; if (host.tagName === 'LI') host.insertAdjacentHTML('beforeend', box); else if (host.textContent.trim() === lb) host.outerHTML = box; else { let at = host; while (at.nextElementSibling?.matches('.cite')) at = at.nextElementSibling; at.insertAdjacentHTML('afterend', box); }
  }
}
const WHO = () => `<div class="who">${z('AI 讲解，不是经文', 'AI explanation, not scripture')}</div>`;
const live = x => md(x.replace(/\[\[[^\]\n]*\]?$/, '').replace(/\[$/, '').replace(/(^|\n)\s*>+[^\n]*$/, '$1'));
function md(s) { let o = '', list = ''; const inl = x => esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>').replace(/`([^`]+)`/g, '$1').replace(/\[\[([^\[\]\n]{2,60})\]\]/g, '<span class="ref" data-ref="$1">$1</span>'); const end = () => { if (list) { o += `</${list}>`; list = ''; } };
  for (const l of s.split('\n')) { let m; if ((m = l.match(/^\s*[-*•] +(.*)/))) { if (list !== 'ul') { end(); o += '<ul>'; list = 'ul'; } o += `<li>${inl(m[1])}</li>`; } else if ((m = l.match(/^\s*\d+[.、)] *(.*)/))) { if (list !== 'ol') { end(); o += '<ol>'; list = 'ol'; } o += `<li>${inl(m[1])}</li>`; } else if (!l.trim()) end(); else { end(); if ((m = l.match(/^\s*>>\s*\[*(.+?)\]*\s*$/))) o += `<p class="mv"><span class="ref" data-ref="${esc(m[1])}">${esc(m[1])}</span></p>`; else if ((m = l.match(/^#+ (.*)/))) o += `<h4>${inl(m[1])}</h4>`; else if ((m = l.match(/^> ?(.*)/))) o += `<blockquote>${inl(m[1])}</blockquote>`; else if (!/^-{3,}$/.test(l.trim())) o += `<p>${inl(l)}</p>`; } } end(); return o; }

// ---------- talking ----------
const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const cnNum = s => s.replace(/[零〇一二两兩三四五六七八九十百]+/g, x => { if (!/[十百]/.test(x)) return [...x].map(c => CN[c]).join(''); let n = 0, d = 0; for (const c of x) if (c === '百') { n += (d || 1) * 100; d = 0; } else if (c === '十') { n += (d || 1) * 10; d = 0; } else d = CN[c]; return n + d; });
let NM = null;
function names() { return NM = NM || ORDER.flatMap((b, i) => [...new Set([B[b].zh, s2t(B[b].zh), ...Object.values(NAMES).map(x => x[i])])].map(x => [x.toLowerCase(), b, 1]).concat([...new Set([B[b].ab, s2t(B[b].ab)])].map(x => [x, b, 0]))).sort((x, y) => y[0].length - x[0].length); }
// a place named in ordinary words: “约翰福音三章十六节”, “Psalm 23”, “第五节”
function spot(q) {
  const s = q.toLowerCase(); let best = null; for (const [n, b, full] of names()) { const i = s.indexOf(n); if (i < 0 || best && (n.length <= best.n.length || i > best.i + 12)) continue; if (/^[a-z]/.test(n) && /[a-z]/.test((s[i - 1] || '') + (s[i + n.length] || ''))) continue; if (!full && !/^\s*第?[\d零〇一二两三四五六七八九十百]/.test(s.slice(i + n.length))) continue; if (/^(acts|job|mark|john|james|numbers|judges|ruth|约|歌|诗)$/.test(n) && !/^\s*(?:chapter\s*)?第?[\d一二三四五六七八九十]/.test(s.slice(i + n.length))) { if (s.trim().replace(/^(open|go to|turn to|read)\s+/, '') !== n) continue; } best = { n, b, i }; }
  if (best) { const tail = cnNum(s.slice(best.i + best.n.length)), m = tail.match(/^\s*(?:书)?\s*(?:chapter\s*)?第?\s*(\d+)\s*(?:章|篇|:|：|\.|,?\s*verses?\s|\s(?=\d))?\s*第?\s*(\d+)?\s*(?:节|節)?(?:\s*(?:到|至|-|–|to)\s*第?\s*(\d+)\s*(?:节|節)?)?/); const c = m ? +m[1] : 0; if (c > IX.canon[best.b].length) return null; const L = c ? IX.canon[best.b][c - 1] : 0, v = m && +m[2] <= L ? +m[2] || 0 : 0; return { b: best.b, c, v, e: m && v ? Math.min(L, Math.max(v, +m[3] || 0)) : 0, rest: (s.slice(0, best.i) + '|' + (m ? tail.slice(m[0].length) : tail)).trim() }; }
  const x = cnNum(s), c = x.match(/第\s*(\d+)\s*(?:章|篇)/), v = x.match(/第\s*(\d+)\s*(?:节|節)/); if (!c && !v) return null; const ch = c ? +c[1] : cur.c; if (ch > IX.canon[cur.b].length || ch < 1) return null; const vv = v && +v[1] <= IX.canon[cur.b][ch - 1] ? +v[1] : 0; if (!c && !vv) return null;
  return { b: cur.b, c: ch, v: vv, e: vv, rest: x.replace(/第\s*\d+\s*(?:章|篇|节|節)的?/g, '|') };
}
const size = d => { S.size = Math.round(Math.min(1.6, Math.max(.8, S.size + d)) * 100) / 100; save(); applyLook(); layout(); };
const theme = v => { S.theme = v; save(); applyLook(); };
async function command(q, c) {
  const s = q.trim().replace(/[。.!！?？,，~\s]+$/, '').replace(/^(请|帮我|麻烦|那就?|please)\s*/i, ''), T = x => new RegExp(`^(?:${x})$`, 'i').test(s);
  if (T('停|停下|停止|别念了|不念了|安静|关闭|退出|好了|谢谢|stop|quiet|close|thanks|thank you')) return true;
  if (T('(翻到|去|读)?(下|后)一?[章篇页]|(go to )?(the )?next( chapter| page)?')) { flip(1); return 'keep'; } if (T('(翻到|去|读|回到)?(上|前)一?[章篇页]|(go to )?(the )?(previous|last)( chapter| page)?|(go )?back')) { flip(-1); return 'keep'; }
  if (T('(给我)?(朗读|念|读)(给我听|一下|一遍|出来|吧|经文|这一?[章篇]|整[章篇]|这一?[章篇]给我听)?|read( it| this)?( chapter)?( aloud| out loud| to me)*')) { c.read(); return 'stay'; }
  if (/^(把)?字.{0,4}大|^(larger|bigger) text/i.test(s)) { size(.15); return 'keep'; } if (/^(把)?字.{0,4}小|^smaller text/i.test(s)) { size(-.15); return 'keep'; }
  if (/^(切换?到?|换成|打开)?(深色|夜间|黑夜|暗色)(模式)?$|^dark( mode)?$/i.test(s)) { theme('dark'); return 'keep'; } if (/^(切换?到?|换成|打开)?(浅色|白天|日间|亮色)(模式)?$|^light( mode)?$/i.test(s)) { theme('light'); return 'keep'; }
  if (T('(加|添加|存|放)(一?个|到|进)?书签|bookmark( this)?')) { if (marked() < 0) ACT.mark(); return true; } if (T('(打开|看)?(我的)?书签|bookmarks')) { go('marks'); return true; } if (T('(打开|看)?目录|contents')) { go('nav'); return true; } if (T('(打开)?设置|settings')) { settings(); return true; }
  const f = s.match(/^(?:搜索?|搜一下|查找|search(?: for)?)\s*[“"「]?(.+?)[”"」]?$/i); if (f) { Q = { ...Q, q: f[1], v: mainV() === 'orig' ? null : mainV() }; go('search'); return true; }
  const r = spot(s); if (r && !r.rest.replace(/\||请|帮我|打开|翻到|翻开|翻|转到|跳到|带我|去|到|看一?看?|读一?读?|我想|我要|给我|吧|的|open|go to|turn to|take me to|show me|read|the|book of|please|\s/g, '')) { await goPlace({ ...r, c: r.c || 1 }); toast(refLabel({ ...r, c: r.c || 1 })); return 'keep'; }
  return false;
}
async function goPlace(r) { hideLayer(); leave(); closePanel(); if (comp.isOpen() && K) unpick(); if (cur.b !== r.b || cur.c !== r.c) await turnTo([r.b, r.c], r.v); if (r.v) comp.isOpen() ? lit(r.v, r.e || r.v) : jump(r.v); }
const SPEECH = { zh: 'zh-CN', zht: 'zh-TW', en: 'en-US', th: 'th-TH', si: 'si-LK', my: 'my-MM', km: 'km-KH', lo: 'lo-LA', vi: 'vi-VN', ja: 'ja-JP', ko: 'ko-KR', hi: 'hi-IN', id: 'id-ID', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', pt: 'pt-BR', ru: 'ru-RU' };
const heardV = () => cur.vers.find(v => v !== 'orig' && v !== 'wenli') || OWN[S.lang] || 'kjv';
comp = createCompanion({
  esc, toast, md, live, hydrate, sheet, errText: e => errText(e), who: () => WHO(), colors: ['#e3a848', '#fbe3a6', '#f3c983'], prefs: S.voice, save, unlit, lit: (a, e, one) => lit(a, e, one), quiet: () => hideBar(),
  sys: g => SYS(g), readBy: () => S.readby, lang: () => SPEECH[S.lang] || 'en-US', textLang: () => { const l = VER[heardV()][2]; return SPEECH[{ 'zh-Hans': 'zh', 'zh-Hant': 'zht' }[l] || l] || 'ar-SA'; }, guideLabel: () => z(`带我读这一${cur.b === 'PSA' ? '篇' : '章'}`, 'Guide me through this chapter'),
  here: a => { const k = a?.k || litK() || topV(); return { id: cur.u, k, label: a?.k ? label(cur.b, cur.c, k) : label(cur.b, cur.c) }; },
  litAbout: a => lit(a.k, a.k), context: async (k, a) => { aiSel = a.sel || ''; aiW = await words(k); return context(k); }, guideText,
  command, place: (q, a) => { const r = spot(q); return r && r.c && !(r.b === cur.b && r.c === cur.c && (!r.v || a && a.k >= r.v && a.k <= (r.e || r.v))) ? r : null; }, goto: goPlace, home: atHome, leave, today: goToday, show, hide: () => { if (P) return; hide(); if (K) unpick(); }, picked, follow: async s => { const r = findRef(s); if (!r) return false; await goPlace(r); return true; },
  refName: s => { const r = findRef(s); return r ? isZh() ? `${bname(r.b)}${r.c}${r.b === 'PSA' ? '篇' : '章'}${r.v ? r.v + (r.e > r.v ? '到' + r.e : '') + '节' : ''}` : refLabel(r) : ''; },
  book: 'the Bible', voiceWhy: e => voiceErr(e, voiceSet(getAI()).provider || 'custom').split('\n')[0],
  builtin: async k => { const e = cur.ex; if (!e) return null; for (let j = k; j > 0 && j > k - 8; j--) if (e.parts[j]) return { label: label(cur.b, cur.c, j), text: e.parts[j] }; return { label: label(cur.b, cur.c), text: e.intro }; },
  lines: async k => { const v = heardV(), ch = (cur.D[v] || await pack(v, cur.b))?.[cur.c - 1] || [], a = k || (atStart() ? 1 : topV()), o = []; for (let i = a; i <= ch.length; i++) if (ch[i - 1] && ch[i - 1] !== '↑') o.push({ k: i, text: ch[i - 1] }); return o; },
  next: async () => { if (!cur.next) return false; await flip(1); return true; },
});

// ---------- start from where you are ----------
async function topicView(id) {
  const T = TOPICS.find(x => x.id === id); if (!T) return navView('topics'); const L = await Promise.all(T.p.map(([b, c, v, e]) => passage(b, c, v, e, true)));
  page(z(T.zh, T.en), `<div class="pt"><p>${z(T.leadZh, T.leadEn)}</p></div>${T.p.map(([b, c, v, e, zh, en], i) => { const r = { b, c, v, e }, to = `${uid(b, c)}---${v}`; return `<section class="tp"><h2>${esc(refLabel(r))}<small>${esc(vname(L[i].ver))}</small></h2><div class="tx ${CJ(L[i].ver) ? 'cj' : ''}" lang="${VER[L[i].ver][2]}">${L[i].html}</div><div class="r ex"><span class="tag">${z('解读', 'Note')}</span>${esc(z(zh, en))}</div><button class="btn s2" data-go="${to}">${z('打开这一章', 'Open the chapter')}</button></section>`; }).join('')}<div class="tp"><button class="btn" data-act="tell">${z('说说你的处境', 'Say it in your own words')}</button></div>`, 'nav-topics');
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
function settings() { openPanel({ key: 'set', sys: 1, view: () => { const own = OWN[S.lang], all = Object.keys(VER), near = all.filter(v => S.vers.includes(v) || v === own || VER[v][2].slice(0, 2) === S.lang.slice(0, 2) || ['orig', 'kjv'].includes(v)), rest = all.filter(v => !near.includes(v)), ck = v => `<button class="ck" aria-pressed="${S.vers.includes(v)}" data-ver="${v}"><span>${esc(vname(v))}</span></button>`, open = $('#allv')?.open;
  frame(`<button aria-selected="true">${z('阅读', 'Reading')}</button>`, `<div class="fd"><span>${z('正在读', 'Reading now')}</span><button class="lnk vr" data-go="shelf"><span>${esc(vname(S.vers[0]))}</span><small>${z('换版本', 'Change')}</small>${ic('next')}</button></div><div class="fd"><span>${z('加上别的版本对照', 'Compare with')}</span>${own ? '' : `<p class="hint">No openly licensed Bible in this language has been found yet, so English is shown.</p>`}${S.vers.slice(1).map(ck).join('')}${near.filter(v => !S.vers.includes(v)).map(ck).join('')}<details class="g" id="allv" ${open ? 'open' : ''}><summary><span style="font-family:var(--ui);font-size:16px">${z(`其他版本（${rest.length}）`, `More versions (${rest.length})`)}</span></summary>${rest.map(ck).join('')}</details>${isZh() ? `<button class="ck" aria-pressed="${S.inline}" data-act="expl"><span>${hans('把解读直接写在经文下面')}</span><small>${cur.ex ? '' : hans('此章还没有')}</small></button>` : ''}</div>
  ${S.vers.length > 1 && innerWidth >= 700 ? `<div class="fd"><span>${t('layout')}</span>${seg('layout', S.layout, [['inter', t('inter')], ['cols', t('columns')]])}</div>` : ''}
  <div class="fd"><span>${t('font')}</span>${faces()}</div>
  <div class="fd"><span>${t('size')}</span><input type="range" min="0.8" max="1.6" step="0.05" value="${S.size}" data-range="size" aria-label="${t('size')}"></div>
  <div class="fd"><span>${z('怎样翻页', 'Moving through the text')}</span>${seg('flow', S.flow, [['scroll', z('上下滑动', 'Scroll')], ['page', z('左右翻页', 'Turn pages')]])}</div>
  ${readVoice()}
  <div class="fd"><span>${t('theme')}</span>${seg('theme', S.theme, [['auto', t('auto')], ['light', t('light')], ['dark', t('dark')]])}</div>
  <label class="fd"><span>${t('language')}</span><select data-sel="lang">${LANGS.map(([k, n]) => `<option value="${k}" ${k === S.lang ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
  <button class="lnk" data-act="aiset"><span>${t('aikey')}</span>${ic('next')}</button><button class="lnk" data-go="licences"><span>${t('sources')}</span>${ic('next')}</button><p class="hint" style="margin-top:16px">${z('完全免费。没有广告，没有内购，不收集任何资料。', 'Free. No ads, no purchases, no data collection.')}</p>${inPreview() ? '<claude-share></claude-share>' : ''}`); } }); }
async function rerender() { const o = P, b = topBlock(), v = atStart() ? 0 : topV(), off = v ? b.getBoundingClientRect().top : 0, last = { ...S.last }; await reader(cur.b, cur.c, 0, true); S.last = last; if (v) { const n = block(v); if (paged()) reveal(n, true); else scrollBy(0, n.getBoundingClientRect().top - off); } if (o) { P = o; drawPanel(); }  if (atHome()) home(); }

// ---------- search, sources ----------
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u0591-\u05c7]/g, '');
// "约3:16", "约翰福音 3章16节", "1 Cor 13", "john 3.16"
function parseRef(q) {
  const m = q.trim().match(/^(.*?[^\d\s:：.])\s*(\d{1,3})?(?:\s*(?:[:：.,]|章|篇)\s*(\d{1,3})?)?\s*节?$/); if (!m) return null; const n = fold(m[1]).replace(/[\s.]/g, ''); if (!n) return null; let hit = null;
  for (const b of ORDER) { const i = ORDER.indexOf(b), L = [b, B[b].ab, B[b].zh, s2t(B[b].ab), s2t(B[b].zh), ...Object.values(NAMES).map(x => x[i])].map(x => fold(x).replace(/[\s.]/g, '')); if (L.includes(n)) { hit = b; break; } if (!hit && n.length > 1 && /^[1-3]?[a-z]/.test(n) && fold(NAMES.en[i]).replace(/\s/g, '').startsWith(n)) hit = b; }
  if (!hit) return null; const c = +m[2] || 0; if (c > IX.canon[hit].length) return null; return { b: hit, c, v: +m[3] || 0 };
}
let Q = { q: '', v: null, part: 'all' }, srun = 0;
function searchView() { const v = Q.v || S.vers.find(x => x !== 'orig') || 'kjv', opt = (L, s) => L.map(([k, n]) => `<option value="${k}" ${k === s ? 'selected' : ''}>${esc(n)}</option>`).join('');
  page(t('search'), `<form id="sf"><label class="fld">${ic('search')}<input name="q" type="search" value="${esc(Q.q)}" enterkeyhint="search" autocomplete="off" aria-label="${t('search')}" placeholder="${z('经文里的词，或“约3:16”', 'Words, or “John 3:16”')}"></label><div id="sg"></div><div class="sel"><select name="v" aria-label="${z('在哪个版本里找', 'Version')}">${opt(Object.keys(VER).filter(x => x !== 'orig').map(x => [x, vname(x)]), v)}</select><select name="part" aria-label="${z('范围', 'Where')}">${opt([['all', z('全书', 'Everything')], ['ot', z('旧约', 'Old Testament')], ['nt', z('新约', 'New Testament')]], Q.part)}</select></div></form><div id="sr"></div>`, 'nav');
  const f = $('#sf'), at = r => r.c ? uid(r.b, r.c) + (r.v ? '---' + r.v : '') : `c-${r.b.toLowerCase()}`; f.q.oninput = () => { const r = parseRef(f.q.value) || (f.q.value.length > 2 ? spot(f.q.value) : null); $('#sg').innerHTML = r ? `<button type="button" class="item" data-go="${at(r)}"><b>${esc(label(r.b, r.c || '', r.v))}</b> <small>${z('翻到这里', 'Go here')}</small></button>` : ''; };
  const run = () => { Q = { q: f.q.value.trim(), v: f.v.value, part: f.part.value }; doSearch(); }; f.onsubmit = e => { e.preventDefault(); const r = parseRef(f.q.value.trim()); if (r) return go(at(r)); run(); f.q.blur(); }; f.v.onchange = f.part.onchange = () => f.q.value.trim() && run(); if (Q.q) doSearch(); else f.q.focus(); }
async function doSearch() {
  const run = ++srun, out = $('#sr'), f = fold(Q.q); if (!f || !out) return; out.innerHTML = '<p class="hint"></p><div></div>'; const head = out.firstChild, list = out.lastChild; head.textContent = t('loading'); let n = 0; const L = ORDER.filter((_, i) => Q.part === 'all' || (Q.part === 'ot') === (i < 39));
  for (const b of L) { const D = await pack(Q.v, b).catch(() => null); if (run !== srun || !$('#sr')) return; let h = ''; (D || []).forEach((ch, c) => ch.forEach((s, v) => { if (!s) return; const x = fold(s), a = x.indexOf(f); if (a < 0 || ++n > 400) return; const from = Math.max(0, a - 50); h += `<button class="item" data-go="${uid(b, c + 1)}---${v + 1}"><b style="font-size:15px">${esc(label(b, c + 1, v + 1))}</b><small style="font-size:15.5px;color:var(--fg)">${from ? '…' : ''}${esc(s.slice(from, a))}<mark>${esc(s.slice(a, a + f.length))}</mark>${esc(s.slice(a + f.length, a + f.length + 110))}</small></button>`; })); if (h) list.insertAdjacentHTML('beforeend', h); head.textContent = z(`找到 ${Math.min(n, 400)} 节${n > 400 ? '（只显示前 400 节）' : ''}`, `${Math.min(n, 400)} verses${n > 400 ? ' (first 400 shown)' : ''}`); if (n > 400) return; }
  if (!n) list.innerHTML = `<p>${t('none')}</p>`;
}
const sources = () => page(t('sources'), `<div class="prose">${isZh() ? hans(SOURCES.zh) : SOURCES.en}</div>`);

// ---------- events ----------
function hideBar() { bar.hidden = true; }
let booking = 0; const openBook = () => { leave(); ACT.unlayer(); };
const ACT = {
  reload: () => location.reload(), close: closePanel, unlayer: () => { hideLayer(); try { history.replaceState(null, '', atHome() ? location.pathname + location.search : '#' + uid(cur.b, cur.c)); } catch {} }, settings, aiset: () => { if (comp.isOpen()) comp.close(); aiSettings(); }, models: showModels, model: b => chooseModel(b.dataset.m), modelall: () => { mdall = true; drawModels(); }, pback: () => openPanel(P.back), prov: b => { const f = $('#aif'); f.provider.value = b.dataset.p; f.provider.onchange(); }, aitab: b => aiSettings(b.dataset.t), voice: b => pickVoice(b.dataset.p), voicedel: () => { const a = getAI(); setAI({ ...a, live: { provider: voiceSet(a).provider, off: 1 } }); $('#vof').provider.value = 'device'; drawVoice(); toast(z('密钥已删除', 'Key deleted')); }, aidel: () => { const l = voiceSet(getAI()); setAI(l.key ? { live: l } : null); toast(z('密钥已删除', 'Key deleted')); closePanel(); },
  tell: () => { comp.open({ listen: false }); document.querySelector('[data-c=life]')?.click(); }, expl: () => { S.inline = !S.inline; save(); rerender(); },
  plain: b => { const k = +b.closest('.b').dataset.v; mark(k); const f = () => openPanel({ i: k, tab: 'plain' }); pick({ i: k, open: f }); f(); }, intro: () => openPanel({ view: () => frame(`<button aria-selected="true">${hans('导读')}</button>`, `<div class="card"><h3>${esc(cur.ex.title)}</h3><p>${esc(cur.ex.intro)}</p><p class="hint">${hans('本 App 编写，不是经文。')}</p></div>`, `<div class="pf"><button data-act="readall">${z('读给我听', 'Read it to me')}</button></div>`) }), readall: () => { closePanel(); comp.read(1); },
  readhere: () => { const k = P.i; closePanel(); comp.read(k); },
  // A tap on a cover opens that book where the reader was. The cover answers at once and stays marked until the text is here.
  book: async b => {
    const v = b.dataset.b, me = ++booking; if (S.vers[0] === v) return openBook(); const sh = $('#layer .lb');
    sh.classList.add('opening'); sh.querySelectorAll('.shelf button').forEach(x => { x.setAttribute('aria-pressed', x === b); x.classList.toggle('busy', x === b); }); b.querySelector('small').textContent = z('正在打开…', 'Opening…');
    try { await pack(v, cur.b); } catch { if (me === booking && b.isConnected) { shelfView(); toast(z('没有打开，请检查网络后再点一次', 'Could not open it. Check the connection and tap again')); } return; }
    if (me !== booking || !b.isConnected || !layerOpen()) return;
    S.vers = S.vers.includes(v) ? [v, ...S.vers.filter(x => x !== v)] : [v, ...S.vers.slice(1)]; save(); leave(); await rerender(); if (me === booking) openBook();
  },
  home: () => { hideLayer(); try { history.replaceState(null, '', location.pathname + location.search); } catch {} home(); }, enter: () => leave(), today: b => goToday(+b?.dataset?.n || 0),
  pnote: () => { if (!K) { const k = topV(); mark(k); pick({ i: k, open: () => openPanel({ i: k }) }); } K.open(); }, pword: () => { const x = bar.hidden ? K?.x : bar.x; hideBar(); getSelection().removeAllRanges(); x?.open(); },
  mark: () => { const k = marked(); if (k >= 0) { S.marks.splice(k, 1); toast(z('已取消书签', 'Bookmark removed')); } else { const v = +main.querySelector('.b.on')?.dataset.v || S.last?.v || 0; S.marks.unshift({ b: cur.b, c: cur.c, v, q: segText(mainV(), v || 1).slice(0, 60) }); toast(z('已加书签', 'Bookmarked')); } save(); setTop(); },
  bcopy: async () => { const s = bar.dataset.t; try { await navigator.clipboard.writeText(s); toast(z('已复制', 'Copied')); } catch { toast(z('这里不能自动复制，请用系统菜单', 'Use the system menu to copy')); } hideBar(); },
  borig: () => { const i = +bar.dataset.i, T = bar.dataset.t; hideBar(); getSelection().removeAllRanges(); mark(i); openPanel({ i, tab: 'orig', tap: /[\u3400-\u9fff]/.test(T) ? T.slice(0, 2) : T.split(/\s/)[0].replace(/[^\p{L}]/gu, ''), x: bar.dataset.x }); },
};
// What is under the finger, or under the selected words: k the verse, x a word or term with its short meaning, open() the notes.
function hit(el, cx, cy) {
  const at = el?.closest('#main .b'); if (!at) return null; const k = +at.dataset.v, w = el.closest('.w'), v = el.closest('.r')?.dataset.x, tp = v && tapped({ clientX: cx, clientY: cy }, v); let x = null;
  if (w) { const W = cur.D.orig[`${cur.c}.${k}`][+w.dataset.k]; x = { t: wtext(W), g: (gz(W) || W[2].replace(/[<>/]/g, ' ')).split(/[；;]/)[0], open: () => { P = { i: k, tab: 'orig' }; lexPanel(W[3]); } }; }
  else if (tp?.term) x = { t: tp.word, g: z('是什么意思', ''), open: () => openPanel({ i: k, tab: 'term', term: tp.term, tap: tp.word, x: v }) };
  return { k, at, x, open: () => openPanel(tp ? { i: k, tap: tp.word, x: v } : { i: k }) };
}
// One tap never opens anything over the text: it brings the buttons or sends them away. Two quick taps on a passage open its notes; a long press looks a word up.
let tap1 = null, tap2 = -9e9, late = 0;
function doubled(e) { const a = tap1, two = a && e.timeStamp - a.t < 380 && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 32; tap1 = two ? null : { t: e.timeStamp, x: e.clientX, y: e.clientY }; if (two) tap2 = e.timeStamp; return two; }
document.addEventListener('click', e => {
  const b = e.target.closest('button,[data-go]');
  if (b) { const d = b.dataset; if (d.act) return ACT[d.act](b); if (d.go !== undefined) return go(d.go); if (d.flip) return flip(+d.flip); if (d.bk) return pickBook(d.bk, b); if (d.nt) return navView(d.nt); if (d.tab) { P.tab = d.tab; return drawPanel(); } if (d.term) return termPanel(d.term); if (d.st) return lexPanel(d.st);
    if (d.unmark) { S.marks.splice(+d.unmark, 1); save(); setTop(); return navView('marks'); } if (d.set) { S[d.set] = d.v; save(); applyLook(); return d.set === 'readby' || d.set === 'theme' || d.set === 'font' && !paged() ? drawPanel() : rerender(); } if (d.ver) { const v = d.ver, k = S.vers.indexOf(v); if (!k) return; if (k > 0) S.vers.splice(k, 1); else S.vers.push(v); save(); b.setAttribute('aria-pressed', S.vers.includes(v)); return rerender(); } return; }
  if (!cur || e.target.closest('#layer,#panel,#talk,#home')) return; const two = doubled(e), sel = getSelection(); if (two) sel?.removeAllRanges(); else if (sel && !sel.isCollapsed || e.timeStamp - tap2 < 500) return; clearTimeout(late); if (comp.reading()) return isUp() ? hide() : show(4000);
  const h = hit(e.target, e.clientX, e.clientY), deck = document.body.classList.contains('deck');
  if (two && h) { if (deck) comp.fold(); if (comp.isOpen()) unlit(); hideBar(); mark(h.k, null); pick({ i: h.k, n: h.n, open: h.open }, wide() ? h.at : null); return h.open(); }
  if (deck) return comp.fold(); if (P) return h && wide() ? 0 : closePanel(); if (!isUp()) return show(); late = setTimeout(() => { hide(); if (K) unpick(); }, h ? 300 : 0);  // waits a moment: it may be the first of two
});
// the word or character under the finger; a technical term opens its explanation
function tapped(e, x) { let n, o; const p = document.caretPositionFromPoint?.(e.clientX, e.clientY); if (p) { n = p.offsetNode; o = p.offset; } else { const r = document.caretRangeFromPoint?.(e.clientX, e.clientY); if (r) { n = r.startContainer; o = r.startOffset; } } if (!n || n.nodeType !== 3) return null; const s = n.data;
  if (/^zh/.test(VER[x][2])) { let best = null; if (isZh()) for (const g of GLOSS) for (const nm of g.zh.split('、')) { if (nm.length < 2 && !'罪义爱约祭主神轭'.includes(nm)) continue; for (let a = s.indexOf(nm); a >= 0; a = s.indexOf(nm, a + 1)) if (o >= a && o <= a + nm.length && (!best || nm.length > best.n)) best = { term: g.id, word: nm, n: nm.length }; } return best || { word: s[Math.min(o, s.length - 1)] }; }
  if (/\s/.test(s)) { let a = o, b = o; while (a > 0 && /[\p{L}\p{M}’']/u.test(s[a - 1])) a--; while (b < s.length && /[\p{L}\p{M}’']/u.test(s[b])) b++; return { word: s.slice(a, b).replace(/[’']s$/, '') }; } return null; }
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (P) closePanel(); else if (layerOpen()) ACT.unlayer(); else hide(); hideBar(); } });
document.addEventListener('input', e => { if (e.target.dataset.range) { S[e.target.dataset.range] = +e.target.value; save(); applyLook(); layout(); } });
document.addEventListener('change', async e => { if (e.target.dataset.sel === 'lang') { S.lang = e.target.value; S.vers = null; cur = null; await boot(true); settings(); } });
document.addEventListener('selectionchange', () => { clearTimeout(document._s); document._s = setTimeout(() => { const s = getSelection(); if (!cur) return hideBar(); if (performance.now() - tap2 < 600) return s?.removeAllRanges(); if (!s || s.isCollapsed || !s.rangeCount) { if (K) K.sel = ''; return hideBar(); } const r = s.getRangeAt(0), host = r.startContainer.parentElement?.closest('#main .r'); if (!host) return hideBar(); const T = s.toString().trim(); if (!T) return; const q = r.getBoundingClientRect(), k = host.closest('.b').dataset.v; bar.dataset.t = T; bar.dataset.i = k; bar.dataset.x = host.dataset.x || '';
  // the word itself first: looked for under the beginning, the middle and the end of what is selected
  const Q = [...r.getClientRects()].filter(c => c.width), A = Q[0] || q, Z = Q[Q.length - 1] || q, in2 = n => (n.nodeType === 3 ? n.parentElement : n); let h = null; for (const [n, x, y] of [[r.startContainer, A.left + Math.min(6, A.width / 2), A], [r.startContainer, (A.left + A.right) / 2, A], [r.endContainer, Z.right - Math.min(6, Z.width / 2), Z]]) { const g = hit(in2(n), x, (y.top + y.bottom) / 2); if (g && (!h || g.x && !h.x)) h = g; }
  const i = +bar.dataset.i; pick({ i, sel: T, open: h?.open || (() => openPanel({ i })) }); const x = K.x = bar.x = h?.x; bar.open = K.open;
  bar.innerHTML = `${x ? `<button data-act="pword"><b>${esc(x.t)}</b><span>${esc(x.g || '')}</span></button>` : ''}${host.dataset.x ? `<button data-act="borig">${t('original')}</button>` : ''}<button data-act="bcopy">${t('copy')}</button>`; bar.hidden = false; bar.style.left = 0; bar.style.left = Math.max(8, Math.min(innerWidth - bar.offsetWidth - 8, q.left + q.width / 2 - bar.offsetWidth / 2)) + 'px'; bar.style.top = scrollY + Math.min(q.bottom + 12, innerHeight - 58) + 'px'; }, 250); });

initShell({ can: d => !!(d > 0 ? cur?.next : cur?.prev), flip: d => { closePanel(); hideBar(); return turnTo(d > 0 ? cur.next : cur.prev); }, moved, resized: () => cur && S.layout === 'cols' && S.vers.length > 1 && (innerWidth >= 700) !== !!main.querySelector('.cols') && rerender(), down: () => comp.isOpen() || unpick() });
halfPanel = halfSheet(panel, '.pb', closePanel); dragDown($('#layer'), () => $('#layer .lb'), () => { hideLayer(true); ACT.unlayer(); });

// ---------- start ----------
const TITLE = "GEN בראשית|EXO שמות|LEV ויקרא|NUM במדבר|DEU דברים|JOS יהושע|JDG שופטים|RUT רות|1SA שמואל א|2SA שמואל ב|1KI מלכים א|2KI מלכים ב|1CH דברי הימים א|2CH דברי הימים ב|EZR עזרא|NEH נחמיה|EST אסתר|JOB איוב|PSA תהלים|PRO משלי|ECC קהלת|SNG שיר השירים|ISA ישעיהו|JER ירמיהו|LAM איכה|EZK יחזקאל|DAN דניאל|HOS הושע|JOL יואל|AMO עמוס|OBA עובדיה|JON יונה|MIC מיכה|NAM נחום|HAB חבקוק|ZEP צפניה|HAG חגי|ZEC זכריה|MAL מלאכי|MAT ΚΑΤΑ ΜΑΘΘΑΙΟΝ|MRK ΚΑΤΑ ΜΑΡΚΟΝ|LUK ΚΑΤΑ ΛΟΥΚΑΝ|JHN ΚΑΤΑ ΙΩΑΝΝΗΝ|ACT ΠΡΑΞΕΙΣ ΑΠΟΣΤΟΛΩΝ|ROM ΠΡΟΣ ΡΩΜΑΙΟΥΣ|1CO ΠΡΟΣ ΚΟΡΙΝΘΙΟΥΣ Α|2CO ΠΡΟΣ ΚΟΡΙΝΘΙΟΥΣ Β|GAL ΠΡΟΣ ΓΑΛΑΤΑΣ|EPH ΠΡΟΣ ΕΦΕΣΙΟΥΣ|PHP ΠΡΟΣ ΦΙΛΙΠΠΗΣΙΟΥΣ|COL ΠΡΟΣ ΚΟΛΟΣΣΑΕΙΣ|1TH ΠΡΟΣ ΘΕΣΣΑΛΟΝΙΚΕΙΣ Α|2TH ΠΡΟΣ ΘΕΣΣΑΛΟΝΙΚΕΙΣ Β|1TI ΠΡΟΣ ΤΙΜΟΘΕΟΝ Α|2TI ΠΡΟΣ ΤΙΜΟΘΕΟΝ Β|TIT ΠΡΟΣ ΤΙΤΟΝ|PHM ΠΡΟΣ ΦΙΛΗΜΟΝΑ|HEB ΠΡΟΣ ΕΒΡΑΙΟΥΣ|JAS ΙΑΚΩΒΟΥ ΕΠΙΣΤΟΛΗ|1PE ΠΕΤΡΟΥ Α|2PE ΠΕΤΡΟΥ Β|1JN ΙΩΑΝΝΟΥ Α|2JN ΙΩΑΝΝΟΥ Β|3JN ΙΩΑΝΝΟΥ Γ|JUD ΙΟΥΔΑ ΕΠΙΣΤΟΛΗ|REV ΑΠΟΚΑΛΥΨΙΣ ΙΩΑΝΝΟΥ".split('|');
// The titles of the books in Hebrew and Greek, as printed in editions of the original texts. Each book opens with its own.
const otitle = b => { const x = TITLE.find(x => x.startsWith(b + ' '))?.slice(4); return x ? `<div class="on" lang="${/[α-ωΑ-Ω]/.test(x) ? 'el' : 'he" dir="rtl'}">${x}</div>` : ''; };
const HN = { zh: '圣经', en: 'Holy Bible', th: 'พระคัมภีร์', si: 'ශුද්ධ බයිබලය', my: 'သမ္မာကျမ်းစာ', km: 'ព្រះគម្ពីរបរិសុទ្ធ', lo: 'ພຣະຄຳພີ', vi: 'Kinh Thánh', ja: '聖書', ko: '성경', hi: 'पवित्र बाइबिल', id: 'Alkitab', es: 'Santa Biblia', fr: 'La Sainte Bible', de: 'Die Bibel', pt: 'Bíblia Sagrada', ru: 'Библия' }, ownName = () => isZh() ? hans(HN.zh) : HN[S.lang] || HN.en;
const DAY = 'GEN 1:3-4|GEN 8:22|GEN 50:20|EXO 23:9|LEV 19:18|DEU 31:8|JOS 1:9|RUT 1:16|1SA 16:7|1KI 19:12|JOB 8:9|JOB 14:7|JOB 28:28|PSA 1:3|PSA 4:8|PSA 8:3-4|PSA 15:2-3|PSA 16:11|PSA 18:28|PSA 19:1-3|PSA 23:1-3|PSA 23:4|PSA 27:14|PSA 30:5|PSA 34:8|PSA 34:18|PSA 37:7|PSA 37:8|PSA 39:4|PSA 42:1|PSA 46:10|PSA 56:3|PSA 62:5|PSA 90:12|PSA 94:19|PSA 100:5|PSA 103:15-16|PSA 118:24|PSA 119:105|PSA 121:1-2|PSA 126:5|PSA 130:6|PSA 131:2|PSA 133:1|PSA 139:9-10|PSA 145:18|PSA 147:3|PRO 3:5-6|PRO 3:27|PRO 6:6|PRO 10:12|PRO 11:25|PRO 12:18|PRO 12:25|PRO 13:12|PRO 14:29|PRO 15:1|PRO 15:17|PRO 16:9|PRO 16:18|PRO 16:32|PRO 17:17|PRO 17:22|PRO 18:21|PRO 19:11|PRO 20:3|PRO 24:16|PRO 25:11|PRO 27:1|ECC 1:9|ECC 3:1|ECC 3:4|ECC 4:9-10|ECC 5:2|ECC 5:15|ECC 7:9|ECC 11:4|ECC 11:7|SNG 8:7|ISA 1:17|ISA 26:3|ISA 40:8|ISA 40:29|ISA 40:31|ISA 41:10|ISA 43:2|JER 6:16|JER 29:11|LAM 3:22-23|LAM 3:25-26|EZK 36:26|AMO 5:24|MIC 6:8|HAB 3:17-18|MAT 5:3-4|MAT 5:7-9|MAT 5:14|MAT 5:44|MAT 6:21|MAT 6:26|MAT 6:28-29|MAT 6:34|MAT 7:3|MAT 7:7|MAT 7:12|MAT 11:28-30|MAT 13:31-32|MAT 18:21-22|MAT 25:40|MRK 4:39|MRK 12:43-44|LUK 6:31|LUK 10:41-42|LUK 12:15|LUK 15:20|JHN 1:5|JHN 4:14|JHN 8:7|JHN 8:32|JHN 12:24|JHN 13:34|JHN 14:27|JHN 16:33|ACT 20:35|ROM 5:3-4|ROM 7:19|ROM 8:38-39|ROM 12:15|ROM 12:21|ROM 13:10|1CO 10:13|1CO 13:1|1CO 13:4-7|2CO 4:8-9|2CO 4:16|2CO 4:18|2CO 9:6-7|2CO 12:9|GAL 5:22-23|GAL 6:2|GAL 6:9|EPH 4:26|EPH 4:29|EPH 4:32|PHP 2:3-4|PHP 4:6-7|PHP 4:8|PHP 4:11-12|COL 3:13|1TH 5:16-18|1TI 6:7-8|HEB 11:1|HEB 13:2|JAS 1:5|JAS 1:19|JAS 1:22|JAS 2:15-17|JAS 4:14|1PE 5:7|1JN 3:18|1JN 4:18|REV 21:4'.split('|');
async function todays(d, i) { const m = DAY[(d * 3 + i) * 37 % DAY.length].match(/^(\w+) (\d+):(\d+)(?:-(\d+))?$/), r = { b: m[1], c: +m[2], v: +m[3], e: +(m[4] || m[3]) }, p = await passage(r.b, r.c, r.v, r.e); return { r, html: p.html.replace(/^（[^）]*诗[^）]*）|^（[^）]*詩[^）]*）/, ''), txt: p.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), long: p.html.length > (isZh() ? 60 : 170), lang: VER[p.ver][2], rtl: p.ver === 'vd', lb: refLabel(r) }; }
async function goToday(i) { const D = await todays(F.day(), i ?? +($('#home .td')?.dataset.n || 0)), r = D.r, sel = r.e > r.v ? D.txt : ''; await goPlace(r); mark(r.v); for (let v = r.v + 1; v <= r.e; v++) block(v)?.classList.add('on'); if (!comp.isOpen()) { pick({ i: r.v, open: () => openPanel({ i: r.v }) }, block(r.v)); if (K) K.sel = sel; } return { k: r.v, sel }; }
const halves = () => `<div class="two">${[0, 1].map(n => `<button data-go="nav-${n ? 'nt' : 'ot'}"><b>${esc(part(n))}</b>${PO[n]}</button>`).join('')}</div>`, placeName = () => label(cur.b, cur.c);
// ---------- the first page: the name, passages for today, and the way back into the text ----------
// The passages are chosen by hand from the text and take turns by date; what is shown is the reader's own version, word for word.
const F = window.FIRST;  // js/first.js has drawn this page already, from what was kept of it
const cleanQ = s => { const st = [], bad = new Set(), c = [...s]; c.forEach((x, i) => { if ('「『'.includes(x)) st.push(i); else if ('」』'.includes(x)) { const k = st.at(-1); if (k !== undefined && '「『'.indexOf(c[k]) === '」』'.indexOf(x)) st.pop(); else bad.add(i); } }); st.forEach(i => bad.add(i)); return c.filter((_, i) => !bad.has(i)).join(''); };  // half of a pair of quotation marks, left over where the passage is cut out of a longer speech
const lines = h => h.replace(/(<[^>]*>|&[a-z]+;)|[^<&，；。：！？\n]+[，；。：！？]+[”’」』）]*/g, (m, tag) => tag || `<i>${m}</i>`);  // Chinese breaks between phrases, not inside them
const reading = () => `<div class="rdg"><button class="op" data-act="enter" aria-hidden="true" tabindex="-1">${bookCover(S.vers[0])}</button><div><button class="pc" data-act="enter"><small>${firstTime() ? z('开始读', 'Start reading') : z('接着读', 'Continue')}</small><b>${esc(placeName())}</b></button><button class="vn" data-go="shelf"><span>${esc(vname(S.vers[0]))}</span><small>${z('换版本', 'Change')}${ic('next')}</small></button></div></div>`;
const rowKey = () => [S.lang, S.vers[0], S.script].join(), dayKey = () => [S.lang, S.vers.find(v => v !== 'orig') || 'kjv', S.script].join();
const firstRow = () => `<h1 class="sr">${esc(ownName())}</h1><div class="fst">${reading()}${halves()}`;
async function dayParts(d) {
  const L = (await Promise.all([0, 1, 2].map(i => todays(d, i).then(x => ({ ...x, n: i })).catch(() => null)))).filter(Boolean).sort((a, b) => a.long - b.long);
  const td = x => `<button class="td" data-act="today" data-n="${x.n}"><span class="q ${x.long ? 'long' : ''}" lang="${x.lang}" ${x.rtl ? 'dir="rtl"' : ''}>${/^(zh|ja)/.test(x.lang) ? lines(cleanQ(x.html)) : cleanQ(x.html)}</span><b>${esc(x.lb)}</b></button>`;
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
F.make = async () => { const n = DAY.length % 3 ? DAY.length : DAY.length / 3, td = []; for (let d = 0; d < n; d++) td.push(await dayParts(d)); remember(); const o = JSON.parse(localStorage.getItem('bible-first')); return { row: { kr: o.kr, kt: dayKey(), lg: o.look.lang, row: o.row, fs: o.fs }, td, all: td.every(x => x.all) }; };  // for tools/make_first.js
function leave() { if (!atHome()) return; leaveHome(); tint(); setTop(); $('#orb').classList.remove('hintme'); $('#orb').dataset.h = z('读的时候我会收起来，轻点经文就回来', 'Tap the page to bring me back'); if (!comp.isOpen()) greet(); teach(); }
// the colour of the page goes to the light and to the edges of the window
function tint() { const h = atHome(); comp?.dark(h || darkNow()); $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue(h ? '--hb' : '--bg').trim(); }
// the light shows itself for a moment, says how to call it back, and leaves the page to the text
const greet = () => { const first = !S.voice.seen; show(first ? 7000 : 2600); if (first) setTimeout(() => isUp() && !atHome() && $('#orb').classList.add('hintme'), 600); };
async function boot(again) {
  await loadHan(); setLang(S.lang, s2t); defaults(); applyLook(); save(); const v = cv();
  [IX, B, GLOSS, EXPL, GZ, NAMES] = await Promise.all([get('index.json'), get(`content/books-${v}.json`), get(`content/glossary-${v}.json`), get(`content/explain-${v}.json`), get(`content/gloss-${v}.json`), get('content/names.json')]); ORDER = Object.keys(IX.canon);
  applyLook(); 
  const deep = location.hash.startsWith('#r-'); await route(); if (atHome() || !again && !deep) await home(); if (!again) { if (!atHome()) greet(); else if (!S.voice.seen) setTimeout(() => atHome() && !comp.isOpen() && $('#orb').classList.add('hintme'), 500); } if (!again && 'serviceWorker' in navigator && !window.BUNDLED && !inPreview() && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
  F.ready();
}
boot().catch(e => { console.error(e); F.ready(); leaveHome(); main.innerHTML = '<div class="rd"><p class="note">没有载入成功，请刷新重试。 / Could not load, please refresh.</p></div>'; });
