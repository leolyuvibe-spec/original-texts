// Pali script conversion: the text is always kept in Roman; other scripts are only for display.
const CONS = ['kh','gh','ch','jh','ṭh','ḍh','th','dh','ph','bh','k','g','ṅ','c','j','ñ','ṭ','ḍ','ṇ','t','d','n','p','b','m','y','r','l','v','s','h','ḷ'];
const VOW = ['a','ā','i','ī','u','ū','e','o'];
const order = ['k','kh','g','gh','ṅ','c','ch','j','jh','ñ','ṭ','ṭh','ḍ','ḍh','ṇ','t','th','d','dh','n','p','ph','b','bh','m','y','r','l','v','s','h','ḷ'];
const mk = (cons, ind, dep, virama, nig, digits) => {
  const c = {}; [...cons.split(' ')].forEach((x, i) => c[order[i]] = x);
  return { c, ind: ind.split(' '), dep: ['', ...dep.split(' ')], virama, nig, digits };
};
const S = {
  deva: mk('क ख ग घ ङ च छ ज झ ञ ट ठ ड ढ ण त थ द ध न प फ ब भ म य र ल व स ह ळ', 'अ आ इ ई उ ऊ ए ओ', 'ा ि ी ु ू े ो', '\u094d', '\u0902'),
  sinh: mk('ක ඛ ග ඝ ඞ ච ඡ ජ ඣ ඤ ට ඨ ඩ ඪ ණ ත ථ ද ධ න ප ඵ බ භ ම ය ර ල ව ස හ ළ', 'අ ආ ඉ ඊ උ ඌ එ ඔ', 'ා ි ී ු ූ ෙ ො', '\u0dca', '\u0d82'),
  khmr: mk('ក ខ គ ឃ ង ច ឆ ជ ឈ ញ ដ ឋ ឌ ឍ ណ ត ថ ទ ធ ន ប ផ ព ភ ម យ រ ល វ ស ហ ឡ', 'អ អា ឥ ឦ ឧ ឩ ឯ ឱ', 'ា ិ ី ុ ូ េ ោ', '\u17d2', '\u17c6'),
  mymr: mk('က ခ ဂ ဃ င စ ဆ ဇ ဈ ဉ ဋ ဌ ဍ ဎ ဏ တ ထ ဒ ဓ န ပ ဖ ဗ ဘ မ ယ ရ လ ဝ သ ဟ ဠ', 'အ အာ ဣ ဤ ဥ ဦ ဧ ဩ', 'ာ ိ ီ ု ူ ေ ော', '\u1039', '\u1036'),
  thai: mk('ก ข ค ฆ ง จ ฉ ช ฌ ญ ฏ ฐ ฑ ฒ ณ ต ถ ท ธ น ป ผ พ ภ ม ย ร ล ว ส ห ฬ', 'อ อา อิ อี อุ อู เอ โอ', 'า ิ ี ุ ู เ โ', '\u0e3a', '\u0e4d'),
  laoo: mk('ກ ຂ ຄ ຆ ງ ຈ ຉ ຊ ຌ ຎ ຏ ຐ ຑ ຒ ຓ ຕ ຖ ທ ຘ ນ ປ ຜ ພ ຠ ມ ຍ ຣ ລ ວ ສ ຫ ຬ', 'ອ ອາ ອິ ອີ ອຸ ອູ ເອ ໂອ', 'າ ິ ີ ຸ ູ ເ ໂ', '\u0eba', '\u0ecd'),
};
export const SCRIPTS = [['latn','Roman'],['sinh','සිංහල'],['thai','ไทย'],['mymr','မြန်မာ'],['khmr','ខ្មែរ'],['laoo','ລາວ'],['deva','देवनागरी']];
export const SCRIPT_FONT = { sinh: 'Noto Serif Sinhala', thai: 'Noto Serif Thai', mymr: 'Noto Serif Myanmar', khmr: 'Noto Serif Khmer', laoo: 'Noto Serif Lao', deva: 'Noto Serif Devanagari' };
function tokens(w) {
  const out = []; let i = 0;
  while (i < w.length) {
    const two = w.slice(i, i + 2);
    if (CONS.includes(two)) { out.push(['c', two]); i += 2; continue; }
    const ch = w[i]; i++;
    if (CONS.includes(ch)) out.push(['c', ch]); else if (VOW.includes(ch)) out.push(['v', ch]); else if (ch === 'ṁ' || ch === 'ṃ') out.push(['n', ch]); else out.push(['x', ch]);
  }
  return out;
}
function word(w, sc) {
  const T = S[sc], tk = tokens(w); let out = '', i = 0;
  while (i < tk.length) {
    const [k, ch] = tk[i];
    if (k === 'v') { out += T.ind[VOW.indexOf(ch)]; i++; continue; }
    if (k === 'n') { if ((sc === 'thai') && out.endsWith('\u0e34')) out = out.slice(0, -1) + '\u0e36'; else out += T.nig; i++; continue; }
    if (k === 'x') { out += ch; i++; continue; }
    const cl = []; while (i < tk.length && tk[i][0] === 'c') cl.push(tk[i++][1]);
    let v = null; if (i < tk.length && tk[i][0] === 'v') v = VOW.indexOf(tk[i++][1]);
    if (sc === 'thai' || sc === 'laoo') {
      const last = cl.length - 1;
      cl.forEach((c, j) => {
        if (j < last || v === null) out += T.c[c] + T.virama;
        else out += v >= 6 ? T.dep[v] + T.c[c] : T.c[c] + T.dep[v];
      }); continue;
    }
    if (sc === 'mymr') { out += burmese(cl, v, T); continue; }
    cl.forEach((c, j) => { if (j) out += T.virama + (sc === 'sinh' && (c === 'y' || c === 'r') ? '\u200d' : ''); out += T.c[c]; });
    out += v === null ? (sc === 'khmr' ? '\u17d1' : T.virama) : T.dep[v];
  }
  return out;
}
function burmese(cl, v, T) {
  const MED = { y: '\u103b', r: '\u103c', v: '\u103d', h: '\u103e' }; let s = '', base = '';
  for (let j = 0; j < cl.length; j++) {
    const c = cl[j], n = cl[j + 1];
    if (c === 'ṅ' && n && !MED[n]) { s += '\u1004\u103a\u1039'; continue; }
    if (c === 'ñ' && n === 'ñ') { s += 'ည'; base = 'ñ'; j++; continue; }
    if (c === 's' && n === 's') { s += '\u103f'; base = 's'; j++; continue; }
    if (s && MED[c] && base) { s += MED[c]; continue; }
    s += (base ? '\u1039' : '') + T.c[c]; base = base || c;
  }
  if (v === null) return s + '\u103a';
  const tall = cl.length === 1 && ['kh','g','ṅ','d','p','v'].includes(cl[0]);
  if (v === 1) return s + (tall ? '\u102b' : '\u102c');
  if (v === 7) return s + '\u1031' + (tall ? '\u102b' : '\u102c');
  return s + T.dep[v];
}
export const WORD_RE = /[a-zāīūṁṃṅñṭḍṇḷ]+/gi;
export function convert(text, sc) {
  if (!sc || sc === 'latn' || !S[sc]) return text;
  return text.replace(WORD_RE, w => word(w.toLowerCase().replace(/ṃ/g, 'ṁ'), sc));
}
