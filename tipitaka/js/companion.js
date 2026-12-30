// The companion: one light that listens, turns to the passage, lights it up and talks about it. It can also be used in silence, by typing.
// The app supplies the hooks `h`; everything the companion says about a passage is pinned to the app's own text.
import { createOrb } from './orb.js';
import * as V from './voice.js';
import { t, z } from './i18n.js';
import { ask, aiState, inPreview, previewReady } from './ai.js';

export function createCompanion(h) {
  const $ = s => document.querySelector(s), B = document.body.classList, esc = h.esc, talk = $('#talk'), orbEl = $('#orb'), orb = createOrb($('#orb canvas'), h.colors);
  talk.innerHTML = `<div class="veil"></div><div class="tk"><div class="tkh"><i class="grab"></i><button class="ib" data-c="new" aria-label="${z('新的对话', 'New conversation')}"><svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button><span></span><button class="ib" data-c="close" aria-label="${t('close')}"><svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="tkb"><div class="say" aria-live="polite"></div><div class="chips"></div><div id="chat"></div></div><form class="tkf"><textarea rows="1" enterkeyhint="send"></textarea><button type="button" class="ib mic" data-c="mic" aria-label="${z('说话', 'Speak')}"><svg class="i" viewBox="0 0 24 24"><path d="M12 4a3 3 0 00-3 3v5a3 3 0 006 0V7a3 3 0 00-3-3zM6 11.5a6 6 0 0012 0M12 17.5V21"/></svg></button><button class="ib go" aria-label="${t('send')}"><svg class="i" viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></form></div>`;
  const say = $('.say'), chips = $('.chips'), chat = $('#chat'), form = $('.tkf'), box = form.firstElementChild, body = $('.tkb');
  let mode = 'rest', C = [], about = null, ac = null, spoken = false, reading = null, turn = 0;
  const prefs = h.prefs;  // { voice: true|false }: whether the last question was spoken
  const set = s => orb.set(s);

  // ---------- open and close ----------
  function open(o = {}) {
    stopReading(); about = o.k !== undefined ? { k: o.k, sel: o.sel || '', n: o.n } : null; h.quiet(); mode = 'ask'; B.add('talking', 'ask'); B.remove('deck'); talk.hidden = false; orbEl.classList.remove('hintme'); prefs.seen = 1; h.save();
    chat.hidden = true; say.hidden = chips.hidden = false; body.scrollTop = 0; box.value = ''; grow(); box.placeholder = z('也可以打字', 'Or type here');
    const w = h.here(about); $('.tkh span').textContent = h.home() ? '' : w.label; line(about?.sel ? `“${about.sel.slice(0, 60)}”` : !V.canHear() ? z('想问什么？', 'What would you like to ask?') : prefs.voice === false ? z('想问什么？点光说话，或者打字', 'Tap the light to speak, or type') : '', about?.sel ? 'q' : 'idle');
    drawChips(); if (o.listen !== false && V.canHear() && prefs.voice !== false) hear(); else { set('rest'); if (o.type || !V.canHear()) focus(); }
  }
  const focus = () => { if (matchMedia('(hover:hover)').matches) box.focus({ preventScroll: true }); };
  function line(s, c = '') { say.className = 'say ' + c; say.textContent = s; }
  function close(keep) { V.stopListening(true); if (!keep) { ac?.abort(); V.hush(); } B.remove('talking', 'ask', 'deck'); h.hide(); talk.hidden = true; talk.style.removeProperty('--y'); mode = 'rest'; spoken = false; set('rest'); h.unlit(); box.blur(); }
  function deck() { mode = 'deck'; B.add('talking', 'deck'); B.remove('ask'); talk.hidden = false; say.hidden = chips.hidden = true; chat.hidden = false; box.placeholder = z('接着问', 'Ask a follow-up'); size(); }
  const size = () => document.documentElement.style.setProperty('--dk', $('.tk').offsetHeight + 'px');
  addEventListener('resize', () => mode === 'deck' && size());
  function drawChips() {
    if (h.home()) { const L = [['today', z('讲讲今天这一段', 'Tell me about today’s passage')], ['where', z('我该从哪里读起？', 'Where should I start?')], ['life', z('我心里有事', 'Something is on my mind')]]; if (C.length) L.unshift(['back', z('回到刚才的话', 'Back to our talk')]); chips.innerHTML = L.map(([a, s]) => `<button data-c="${a}">${esc(s)}</button>`).join(''); return; }
    const L = about?.sel || about ? [['q', z('这一段在说什么？', 'What is this passage saying?')], ['q', z('哪些词最容易误会？', 'Which words are easily misunderstood?')], ['q', z('和我的生活有什么关系？', 'What does it have to do with my life?')], ['read', z('从这里读给我听', 'Read aloud from here')]]
      : [['guide', h.guideLabel()], ['read', z('读给我听', 'Read it to me')], ['q', z('这里在说什么？', 'What is this about?')], ['life', z('我心里有事', 'Something is on my mind')]];
    if (C.length) L.unshift(['back', z('回到刚才的话', 'Back to our talk')]); chips.innerHTML = L.map(([a, s]) => `<button data-c="${a}">${esc(s)}</button>`).join('');
  }

  // ---------- listening ----------
  function hear() {
    if (mode === 'deck' || mode === 'rest') { const k = about; mode = 'ask'; B.add('talking', 'ask'); B.remove('deck'); talk.hidden = false; chat.hidden = true; say.hidden = chips.hidden = false; drawChips(); about = k; }
    ac?.abort(); V.unlock(); line(z('请说', 'Go ahead'), 'idle'); set('listen');
    const ok = V.listen({ lang: h.lang(), onReady: () => { line(z('我在听', 'I’m listening'), 'idle'); }, onText: s => { line(s); chips.hidden = true; orb.bump(.5); }, onDone: s => { if (mode !== 'ask') return; if (s) { spoken = true; prefs.voice = true; h.save(); send(s); } else { set('rest'); chips.hidden = false; line(z('没有听到。再点一下光，或者打字。', 'I heard nothing. Tap the light again, or type.'), 'idle'); } },
      onError: c => { if (mode !== 'ask') return; set('rest'); chips.hidden = false; prefs.voice = false; form.classList.toggle('deaf', !V.canHear()); line(c === 'not_granted' ? z('没有话筒权限。可以打字，也可以用键盘上的话筒。', 'No access to the microphone. You can type instead.') : z('想问什么？', 'What would you like to ask?'), 'idle'); } });
    if (!ok) { set('rest'); line(z('这里还不能直接听你说话。可以打字，也可以用键盘上的话筒。', 'This page cannot listen here. Type, or use the microphone on your keyboard.'), 'idle'); }
  }
  orbEl.onclick = () => {
    V.unlock();
    if (reading) { stopReading(); return open(); }
    if (mode === 'rest') return open(h.picked() || {});  // a passage that was tapped is what the question is about
    if (V.listening()) return V.stopListening();
    if (ac) { ac.abort(); return; }
    if (V.speaking()) V.hush(); if (V.canHear()) hear(); else { set('rest'); box.focus(); }
  };

  // ---------- asking ----------
  async function send(q, o = {}) {
    q = q.trim(); if (!q) return; V.stopListening(true); box.value = ''; grow(); const me = ++turn;
    if (!o.raw) { const done = await h.command(q, { close, read, setTurn: null }); if (me !== turn) return; if (done) { spoken = false; if (mode !== 'rest' && done !== 'stay') close(); return; } }
    if (aiState() === 'none' && inPreview()) await Promise.race([previewReady, new Promise(r => setTimeout(r, 6000))]);
    const place = await h.place(q); if (me !== turn) return; if (place) { about = null; await h.goto(place); }
    const home = h.home() && !about; h.leave();
    if (aiState() === 'none') return noKey(q, home);
    ac?.abort(); const my = ac = new AbortController(), w = h.here(about), key = `${w.id}|${about ? w.k + ':' + (about.n ?? '') : ''}|${about?.sel || ''}`; let content = q;
    if (o.guide) { content = `${await h.guideText()}\n\nRequest: guide me through this step by step. Start with step 1.`; C.guide = w.id; C.key = key; }
    else if (C.key !== key) { if (C.guide !== w.id) C.guide = 0; content = `${await h.context(w.k, about || {})}\n${home ? 'The reader asked this from the opening page and has not chosen the passage above; answer the question itself.\n' : ''}Question: ${q}`; C.key = key; }
    C.push({ role: 'user', show: q, content }); deck(); $('.tkh span').textContent = w.label; if (about) h.litAbout(about); set('think');
    chat.insertAdjacentHTML('beforeend', `<div class="turn"><p class="uq">${esc(q)}</p><div class="msg"><p class="dots">${z('正在想', 'Thinking')}</p></div></div>`); const el = chat.lastElementChild, out = el.lastElementChild; body.scrollTo({ top: el.offsetTop - 8 }); [...chat.querySelectorAll('.more')].forEach(x => x.remove());
    const talkOut = spoken && V.canSpeak(), feed = feeder(talkOut, () => my.signal.aborted || ac !== my && turn !== me); let text = '';
    const hist = C.length > 13 ? [C[0], ...C.slice(-12)] : C;  // the first message carries the text that is being read
    try {
      const r = await ask({ system: h.sys(!!C.guide), messages: hist.map(m => ({ role: m.role, content: m.content })), signal: my.signal, onText: x => { if (my.signal.aborted) return; text = x; out.innerHTML = h.who() + h.live(x); orb.bump(.12); feed(x); } });
      text = r.text + (r.truncated ? '\n\n…' : ''); C.push({ role: 'assistant', content: text }); feed(text, true);
    } catch (e) {
      if (!text) { C.pop(); C.key = null; if (my.signal.aborted) { el.remove(); if (ac === my) ac = null; if (!chat.children.length && mode === 'deck') close(); else if (mode === 'deck') set('rest'); return; } out.innerHTML = `<p>${esc(h.errText(e))}</p>`; set('rest'); if (ac === my) ac = null; return; }
      C.push({ role: 'assistant', content: text }); V.hush();
    }
    if (ac === my) ac = null; out.innerHTML = h.who() + h.md(text); h.hydrate(out); if (!V.speaking()) set('rest'); more(el, text);
  }
  function more(el, text) {
    const L = [...(C.guide ? [z('继续', 'Continue')] : []), z('讲简单一点', 'Simpler, please'), z('打个比方', 'Give me a comparison')];
    el.insertAdjacentHTML('beforeend', `<div class="more">${V.canSpeak() ? `<button data-c="aloud">${spoken ? z('再说一遍', 'Say it again') : z('念给我听', 'Say it aloud')}</button>` : ''}${L.map(q => `<button data-c="q">${esc(q)}</button>`).join('')}</div>`); el.dataset.t = text;
  }
  // Cuts an answer into speakable sentences as it arrives. A line “>> reference” turns the page, at the moment the voice gets there.
  function feeder(aloud, dead) {
    let pos = 0, id = 0, wait = null, moved = false, chain = Promise.resolve(), S = null; const goes = {};
    const nav = r => h.follow(r).then(ok => { if (ok) { moved = true; about = null; } });
    if (aloud) S = V.say({ lines: [], open: true, lang: h.lang(), onLine: i => { set('speak'); orb.bump(.3); if (goes[i]) nav(goes[i]); }, onEnd: () => { if (!ac && mode === 'deck') set('rest'); else if (mode === 'deck' && ac) set('think'); if (wait) nav(wait); } });
    return (s, last) => { if (dead()) return;
      for (;;) { while (/\s/.test(s[pos] || '')) pos++; const rest = s.slice(pos); if (!rest) break; const nl = rest.indexOf('\n');
        if (rest[0] === '>') { if (nl < 0 && !last) break; const m = (nl < 0 ? rest : rest.slice(0, nl)).match(/^>>\s*\[*(.+?)\]*\s*$/); pos += nl < 0 ? rest.length : nl + 1; if (m) { if (aloud) wait = m[1]; else if (!moved) { moved = true; nav(m[1]); } } continue; }
        const e = rest.match(/^[\s\S]*?(?:[。！？!?；][”’」』）)*]*|\.[”’)*]*(?=\s)|\n)/); if (!e && !last) break; const x = e ? e[0] : rest; pos += x.length;
        if (aloud) { const i = id++; if (wait) { goes[i] = wait; wait = null; } chain = chain.then(async () => { const p = await plainText(x); if (!dead()) V.add([{ id: i, text: p }]); }); } }
      if (last && aloud) chain.then(() => V.close());
    };
  }
  async function plainText(x) { let o = '', i = 0; for (const m of x.matchAll(/\[\[([^\]]+)\]\]/g)) { o += x.slice(i, m.index) + (await h.refName(m[1]) || ''); i = m.index + m[0].length; } return (o + x.slice(i)).replace(/^\s*(?:[-*•#]+|\d+[.)、])\s*/, '').replace(/[*_`#]/g, ''); }
  async function noKey(q, home) {
    deck(); const w = h.here(about), b = home ? null : await h.builtin(w.k, about); set('rest');
    chat.insertAdjacentHTML('beforeend', `<div class="turn"><p class="uq">${esc(q)}</p><div class="msg">${b ? `<div class="who">${z('本 App 内置的白话解读', 'Built-in explanation')} · ${esc(b.label)}</div><p>${esc(b.text)}</p>` : ''}<p class="hint">${inPreview() ? z('预览页的 AI 还没有连上，稍等几秒再问一次。', 'The preview’s AI is not connected yet. Wait a few seconds and ask again.') : z('自由提问要用 AI。填入你自己的密钥就能用，密钥只存在这台设备上。翻到经文、朗读、查词都不需要密钥。', 'Open questions need AI. Add your own key; it stays on this device. Turning to a passage, reading aloud and the dictionary work without one.')}</p>${inPreview() ? '' : `<button class="btn" data-act="aiset">${t('aikey')}</button>`}</div></div>`);
    body.scrollTo({ top: chat.lastElementChild.offsetTop - 8 }); if (spoken && b) V.say({ lines: [{ text: b.text }], lang: h.lang(), onLine: () => set('speak'), onEnd: () => set('rest') });
  }

  // ---------- reading scripture aloud ----------
  const play = $('#play');
  async function read(k, n) {
    V.unlock(); const first = !reading; if (mode !== 'rest') close(); const L = await h.lines(k, n); if (!L.length) return; if (!V.canSpeak()) return h.toast(z('这里不能出声朗读', 'Reading aloud is not available here'));
    h.leave(); reading = { paused: false }; const me = reading; B.add('reading'); play.hidden = false; drawPlay(); set('speak'); if (first) h.show(4500);
    V.say({ lines: L.map(x => ({ id: x.k, text: x.text })), lang: h.textLang(), onLine: i => { if (reading === me) { orb.bump(.25); h.lit(i, L.find(x => x.k === i)?.to ?? i, true); } }, onEnd: async r => { if (reading !== me) return; if (r === 'done' && await h.next()) { if (reading === me) setTimeout(() => reading === me && read(), 700); } else { stopReading(); if (r !== 'done' && r !== 'viewer_stopped') h.toast(z('朗读没有成功，可能是这台设备没有这种语言的声音', 'Could not read aloud. This device may have no voice for this language')); } } });
  }
  function drawPlay() { play.innerHTML = `<button class="ib" data-c="pause" aria-label="${reading.paused ? z('继续', 'Resume') : z('暂停', 'Pause')}"><svg class="i" viewBox="0 0 24 24"><path d="${reading.paused ? 'M8 5l11 7-11 7z' : 'M9 5v14M15 5v14'}"/></svg></button><button class="ib" data-c="unread" aria-label="${t('stop')}"><svg class="i" viewBox="0 0 24 24"><path d="M7 7h10v10H7z"/></svg></button>`; }
  function stopReading() { if (!reading) return; reading = null; V.hush(); B.remove('reading'); play.hidden = true; h.unlit(); set('rest'); h.hide(); }

  // ---------- events ----------
  const grow = () => { box.style.height = 'auto'; box.style.height = Math.min(130, box.scrollHeight) + 'px'; form.classList.toggle('has', !!box.value.trim()); };
  box.addEventListener('input', () => { grow(); if (V.listening()) { V.stopListening(true); set('rest'); line(''); } });
  box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  form.addEventListener('submit', e => { e.preventDefault(); if (!box.value.trim()) return; spoken = false; prefs.voice = false; h.save(); send(box.value); if (!matchMedia('(hover:hover)').matches) box.blur(); });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-c]'); if (!b) return; e.stopPropagation(); const c = b.dataset.c; V.unlock();
    if (c === 'close') close(); else if (c === 'mic') { prefs.voice = true; hear(); } else if (c === 'q') { V.hush(); send(b.textContent, { raw: 1 }); } else if (c === 'today') { V.stopListening(true); h.today().then(a => { about = a; send(z('这一段在说什么？', 'What is this passage saying?'), { raw: 1 }); }); } else if (c === 'where') { V.stopListening(true); send(z('我是第一次读，该从哪里读起？请推荐一处，翻到那里，说说为什么。', 'I am new to this. Where should I start? Choose one place, turn to it, and say why.'), { raw: 1 }); } else if (c === 'guide') guide(); else if (c === 'read') read(about?.k, about?.n); else if (c === 'new') { ac?.abort(); V.hush(); C = []; chat.innerHTML = ''; h.unlit(); open({ listen: false, type: 1 }); }
    else if (c === 'life') { V.stopListening(true); set('rest'); line(z('说说看。一两句就好，我陪你找一段来读。', 'Tell me, in a sentence or two. I will look for a passage to read with you.'), 'idle'); chips.hidden = true; if (V.canHear() && prefs.voice !== false) { hear(); line(z('说说看，我在听', 'Tell me, I’m listening'), 'idle'); chips.hidden = true; } else box.focus(); }
    else if (c === 'back') { V.stopListening(true); set('rest'); deck(); } else if (c === 'pause') { reading.paused = !reading.paused; V.pause(reading.paused); set(reading.paused ? 'rest' : 'speak'); drawPlay(); h.show(reading.paused ? 0 : 2500); } else if (c === 'unread') stopReading();
    else if (c === 'aloud') { const x = b.closest('.turn').dataset.t.replace(/^\s*>>.*$/gm, ''); if (V.speaking()) { V.hush(); set('rest'); return; } plainText(x.replace(/\n+/g, '。\n').replace(/([。！？.!?：:])。/g, '$1')).then(s => V.say({ lines: s.split('\n').map(l => ({ text: l })), lang: h.lang(), onEnd: () => mode === 'deck' && set('rest') })); set('speak'); }
  }, true);
  $('.veil').onclick = () => close(); h.dragDown($('.tk'), body, () => close());
  addEventListener('keydown', e => { if (e.key === 'Escape' && mode !== 'rest') { e.stopImmediatePropagation(); close(); } }, true);
  function guide() { if (C.guide && C.guide === h.here().id) { V.stopListening(true); set('rest'); return deck(); } C = []; chat.innerHTML = ''; about = null; send(h.guideLabel(), { raw: 1, guide: 1 }); }
  const api = { open, close, read, stop: () => { stopReading(); V.hush(); }, guide: () => { spoken = false; guide(); }, dark: orb.dark, isOpen: () => mode !== 'rest', reading: () => !!reading, refresh: () => { $('.tkh span').textContent = h.here(about).label; } };
  form.classList.toggle('deaf', !V.canHear()); setTimeout(() => form.classList.toggle('deaf', !V.canHear()), 4000); return api;
}
