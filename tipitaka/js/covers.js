// The covers. Each version has its own, with the name that language gives the Tipitaka.
// t: title, line by line; s: the line at the foot; l: language; c: colours. tools/make_covers.py reads the words from here to cut the fonts.
export const COVERS = {
  pli: { t: ['tipiṭaka'], s: 'pāḷi', l: 'pi', c: 'leaf' },
  zhm: { t: ['巴利', '三藏'], s: '白话', l: 'zh-Hans', c: 'saffron' }, zh: { t: ['漢譯', '南傳', '大藏經'], s: '元亨寺', l: 'zh-Hant', c: 'indigo' },
  en: { t: ['Pali', 'Tipiṭaka'], s: 'English', l: 'en', c: 'olive' }, de: { t: ['Palikanon'], s: 'Deutsch', l: 'de', c: 'umber' }, ru: { t: ['Типитака'], s: 'Русский', l: 'ru', c: 'indigo' }, fr: { t: ['Tipiṭaka'], s: 'Français', l: 'fr', c: 'saffron' }, es: { t: ['Tipiṭaka'], s: 'Español', l: 'es', c: 'olive' }, it: { t: ['Tipiṭaka'], s: 'Italiano', l: 'it', c: 'umber' },
  ja: { t: ['パーリ', '三蔵'], s: '日本語', l: 'ja', c: 'indigo' }, vi: { t: ['Tam Tạng', 'Pāli'], s: 'Tiếng Việt', l: 'vi', c: 'olive' }, th: { t: ['พระ', 'ไตรปิฎก'], s: 'ภาษาไทย', l: 'th', c: 'saffron' }, lo: { t: ['ພຣະ', 'ໄຕປິດົກ'], s: 'ພາສາລາວ', l: 'lo', c: 'indigo' }, hi: { t: ['त्रिपिटक'], s: 'हिन्दी', l: 'hi', c: 'umber' },
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// pali: turns a Pali word into the reader's script; han: into the reader's kind of Chinese
export function cover(v, pali, han) {
  const c = COVERS[v], p = v === 'pli', f = p ? x => { const y = pali(x); return y === x ? x[0].toUpperCase() + x.slice(1) : y; } : /^zh/.test(c.l) ? x => han(v, x) : x => x;
  return `<span class="cov ${c.c}" lang="${c.l}"><span class="ct">${c.t.map(x => `<span>${esc(f(x))}</span>`).join('')}</span><span class="cs">${esc(f(c.s))}</span></span>`;
}
// Every line is measured, and leaves air around it, so nothing can run over the edge, whatever font the device has.
export function fitCovers(root) {
  root.querySelectorAll('.cov').forEach(c => {
    const t = c.querySelector('.ct'), u = c.offsetWidth / 156, L = [...t.children], cj = /^(zh|ja|ko)/.test(c.lang), W = t.clientWidth; if (!W) return; t.style.fontSize = '20px';
    const w = Math.max(...L.map(x => x.getBoundingClientRect().width / (c.getBoundingClientRect().width / c.offsetWidth))); t.style.fontSize = Math.min(20 * W / w * .84, (cj ? 43 : 32) * u, 102 * u / (L.length * parseFloat(getComputedStyle(t).lineHeight) / 20)).toFixed(2) + 'px';
  });
}
