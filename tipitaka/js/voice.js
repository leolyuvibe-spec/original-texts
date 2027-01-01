// Speaking and listening. In the hosted preview the page's own speech service is used; elsewhere the browser's or the phone's.
const hosted = !!(window.claude && claude.use), synth = window.speechSynthesis, Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
let T = null, D = null, noEar = false, noMouth = false;
if (hosted) { claude.use('tts').then(x => { T = x; if (x) x.onLine(({ id }) => id !== undefined && cur?.onLine?.(id)); }).catch(() => {}); claude.use('dictation').then(x => { D = x; if (x) wire(x); }).catch(() => {}); }
export const canHear = () => !noEar && !!(D || (!hosted && Rec));
export const canSpeak = () => !noMouth && !!(T || (synth && window.SpeechSynthesisUtterance));

// ---------- listening ----------
let ear = null;  // { said, onText, onDone, onError, timer, stop }
const heard = () => (ear.said + ' ' + (ear.part || '')).trim();
function quiet(ms) { clearTimeout(ear.timer); const me = ear; ear.timer = setTimeout(() => ear === me && me.stop(), ms); }
function finish(err) { if (!ear) return; const e = ear, s = heard(); clearTimeout(e.timer); ear = null; err ? e.onError?.(err) : e.onDone?.(s); }
function wire(d) {
  d.onPartial(({ text }) => { if (!ear) return; ear.part = text; ear.onText?.(heard()); quiet(2600); });
  d.onFinal(({ text }) => { if (!ear) return; ear.said = (ear.said + ' ' + text).trim(); ear.part = ''; ear.onText?.(heard()); quiet(1500); });
  d.onState(({ state }) => { if (state === 'idle' && ear?.live) finish(); else if (state === 'listening' && ear) { ear.live = true; ear.onReady?.(); quiet(ear.wait || 9000); } });
}
// Ends by itself after a pause; onDone gets everything that was said. wait: how long to wait for the first word. auto: it was not started by a tap,
// which some browsers do not allow, so a refusal then says nothing about later taps.
export function listen(o) {
  hush(); if (ear) stopListening(true); ear = { said: '', part: '', ...o };
  if (D) { const me = ear; me.stop = () => D.stop().then(() => ear === me && finish()).catch(() => ear === me && finish()); D.start().catch(e => { if (ear !== me) return; if (e?.code === 'not_granted' && !me.auto) noEar = true; finish(e?.code || 'error'); }); return true; }
  if (hosted || !Rec) { ear = null; return false; }
  const r = new Rec(), me = ear; r.lang = o.lang || navigator.language; r.interimResults = true; r.continuous = true; let bad = null;
  r.onstart = () => { if (ear === me) { me.onReady?.(); quiet(me.wait || 9000); } };
  r.onresult = e => { if (ear !== me) return; me.said = [...e.results].filter(x => x.isFinal).map(x => x[0].transcript).join(' '); me.part = [...e.results].filter(x => !x.isFinal).map(x => x[0].transcript).join(' '); me.onText?.(heard()); quiet(me.part ? 2600 : 1300); };
  r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { if (!me.auto) noEar = true; bad = 'not_granted'; } else if (e.error !== 'no-speech' && e.error !== 'aborted') bad = e.error; };
  r.onend = () => { if (ear === me) finish(bad); }; me.stop = () => { try { r.stop(); } catch { finish(); } }; me.drop = () => { try { r.abort ? r.abort() : r.stop(); } catch {} };
  try { r.start(); } catch { ear = null; return false; } return true;
}
export function stopListening(drop) { if (!ear) return; const e = ear; if (drop) { clearTimeout(e.timer); ear = null; } (drop && e.drop || e.stop)?.(); }
export const listening = () => !!ear;

// ---------- speaking ----------
let cur = null, unlocked = false;  // cur = { onLine, onEnd, open, busy, q }
export const speaking = () => !!cur;
// Settles once the device has really stopped speaking, which takes a moment after hush.
export const still = async () => { for (let i = 0; i < 10 && synth && (synth.speaking || synth.pending); i++) await new Promise(r => setTimeout(r, 50)); };
// Phones only let a page speak if speech first happens during a tap.
export function unlock() { if (unlocked || T || !synth) return; unlocked = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } catch {} }
const cut = (s, n) => { const o = []; let b = ''; for (const x of s.match(/[^。！？；.!?;\n]+[。！？；.!?;\n”’」』）)]*|\S+/g) || [s]) { if (b && (b + x).length > n) { o.push(b); b = ''; } b += x; } if (b.trim()) o.push(b); return o.flatMap(x => x.length > n * 2 ? x.match(new RegExp(`[\\s\\S]{1,${n * 2}}`, 'g')) : [x]); };
let voices = []; if (synth) { const f = () => voices = synth.getVoices(); f(); try { synth.addEventListener('voiceschanged', f); } catch {} }
const best = l => { const a = l.toLowerCase().replace('_', '-'), L = voices.filter(v => v.lang.toLowerCase().replace('_', '-').startsWith(a.slice(0, 2))); const R = v => (v.lang.toLowerCase().replace('_', '-') === a ? 4 : 0) + (/natural|premium|enhanced|neural|online|google/i.test(v.name) ? 2 : 0) + (v.default ? 1 : 0); return L.sort((x, y) => R(y) - R(x))[0]; };
let rate = 1; export const setRate = r => { rate = r; try { T?.setRate(r); } catch {} };
// o: { lines: [{ id, text }], lang, open, onLine(id), onEnd(reason) }. With open, more lines may follow through say.add, until say.close().
export function say(o) {
  hush(); const me = cur = { ...o, busy: 0, q: [] }; if (!canSpeak()) { cur = null; o.onEnd?.('none'); return me; } add(o.lines || []); return me;
}
export function add(lines) {
  const me = cur; if (!me) return; const L = lines.map(l => ({ ...l, text: l.text.replace(/\s+/g, ' ').trim() })).filter(l => /[\p{L}\p{N}]/u.test(l.text));
  if (T) { const X = L.flatMap(l => cut(l.text, 900).map((x, i) => ({ text: x, rate, ...(i ? {} : { id: l.id }), ...(me.lang && !me.open ? { language: me.lang } : {}) }))); if (X.length) { me.busy++; const p = me.began ? T.add(X) : T.speak(X); me.began = true; p.then(() => { me.busy--; check(me); }, e => { if (cur !== me) return; cur = null; if (e?.code === 'not_granted') noMouth = true; me.onEnd?.(e?.code || 'error'); }); } }
  else { for (const l of L) cut(l.text, 90).forEach((x, i) => me.q.push({ text: x, id: i ? undefined : l.id })); if (!me.on) next(me); }
  if (!me.open) check(me);
}
export function close() { if (cur) { cur.open = false; check(cur); } }
function check(me) { if (cur === me && !me.open && !me.busy && !me.q.length && !me.on) { cur = null; me.onEnd?.('done'); } }
function next(me) {
  if (cur !== me) return; const x = me.q.shift(); if (!x) { me.on = null; return check(me); } const u = me.on = new SpeechSynthesisUtterance(x.text), v = best(me.lang || navigator.language); if (me.lang) u.lang = me.lang; if (v) u.voice = v; u.rate = rate;
  u.onstart = () => { me.ok = true; if (cur === me && x.id !== undefined) me.onLine?.(x.id); }; u.onend = () => next(me); u.onerror = e => { if (cur !== me) return; if (e.error === 'not-allowed' || !me.ok) { cur = null; me.onEnd?.('error'); } else next(me); }; synth.speak(u);
  setTimeout(() => { if (cur === me && me.on === u && !me.ok && !synth.speaking) { cur = null; try { synth.cancel(); } catch {} me.onEnd?.('error'); } }, 4000);
}
export function hush() { const me = cur; cur = null; if (T) try { T.stop(); } catch {} if (synth && me && !T) synth.cancel(); }
export function pause(on) { if (T) { try { on ? T.pause() : T.resume(); } catch {} } else if (synth) on ? synth.pause() : synth.resume(); }
