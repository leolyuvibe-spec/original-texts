// The covers. Each version has its own, with the name that version gives the book, in its own language.
// t: title, line by line; s: the line at the foot; l: language; c: colours. tools/make_covers.py reads the words from here to cut the fonts.
export const COVERS = {
  cuvs: { t: ['圣经'], s: '和合本', l: 'zh-Hans', c: 'clay' }, cuvt: { t: ['聖經'], s: '和合本', l: 'zh-Hant', c: 'slate' }, feb: { t: ['新约'], s: '免费的易读圣经', l: 'zh-Hans', c: 'sage' }, wenli: { t: ['聖經'], s: '文理和合譯本', l: 'zh-Hant', c: 'sand' },
  kjv: { t: ['Holy', 'Bible'], s: 'King James Version', l: 'en', c: 'sand' }, bsb: { t: ['Holy', 'Bible'], s: 'Berean Standard Bible', l: 'en', c: 'sage' }, web: { t: ['Holy', 'Bible'], s: 'World English Bible', l: 'en', c: 'slate' }, asv: { t: ['Holy', 'Bible'], s: 'American Standard Version', l: 'en', c: 'clay' },
  orig: { t: ['תורה', 'נביאים', 'וכתובים'], s: 'Ἡ Καινὴ Διαθήκη', l: 'he', c: 'stone' },
  thkjv: { t: ['พระ', 'คัมภีร์'], s: 'Thai KJV', l: 'th', c: 'clay' }, jvb: { t: ['သမ္မာ', 'ကျမ်းစာ'], s: 'Judson', l: 'my', c: 'sand' }, irv: { t: ['पवित्र', 'बाइबिल'], s: 'IRV', l: 'hi', c: 'plum' }, vi1934: { t: ['Kinh', 'Thánh'], s: '1934', l: 'vi', c: 'sage' },
  jk1955: { t: ['聖書'], s: '口語訳', l: 'ja', c: 'stone' }, ko1961: { t: ['성경', '전서'], s: '개역한글', l: 'ko', c: 'plum' }, lut1912: { t: ['Die', 'Bibel'], s: 'Martin Luther, 1912', l: 'de', c: 'plum' },
  lsg: { t: ['La Sainte', 'Bible'], s: 'Louis Segond, 1910', l: 'fr', c: 'slate' }, martin: { t: ['La Sainte', 'Bible'], s: 'David Martin, 1744', l: 'fr', c: 'stone' }, rv1909: { t: ['La Santa', 'Biblia'], s: 'Reina-Valera, 1909', l: 'es', c: 'clay' }, pmb: { t: ['Bíblia', 'Sagrada'], s: 'Bíblia Portuguesa Mundial', l: 'pt', c: 'sage' },
  rst: { t: ['Библия'], s: 'Синодальный перевод', l: 'ru', c: 'plum' }, vd: { t: ['الكتاب', 'المقدس'], s: 'فان دايك', l: 'ar', c: 'slate' },
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function cover(v) {
  const c = COVERS[v], rtl = /^(he|ar)$/.test(c.l);
  return `<span class="cov ${c.c} ${rtl ? 'rtl' : ''}" lang="${c.l}" ${rtl ? 'dir="rtl"' : ''}><span class="ct">${c.t.map(x => `<span>${esc(x)}</span>`).join('')}</span><span class="cs" ${rtl ? 'dir="auto"' : ''}>${esc(c.s)}</span></span>`;
}
// Every line is measured, and leaves air around it, so nothing can run over the edge, whatever font the device has.
export function fitCovers(root) {
  root.querySelectorAll('.cov').forEach(c => {
    const t = c.querySelector('.ct'), u = c.offsetWidth / 156, L = [...t.children], cj = /^(zh|ja|ko)/.test(c.lang), W = t.clientWidth; if (!W) return; t.style.fontSize = '20px';
    const w = Math.max(...L.map(x => x.getBoundingClientRect().width / (c.getBoundingClientRect().width / c.offsetWidth))); t.style.fontSize = Math.min(20 * W / w * .84, (cj ? 43 : 32) * u, 90 * u / (L.length * parseFloat(getComputedStyle(t).lineHeight) / 20)).toFixed(2) + 'px';
  });
}
