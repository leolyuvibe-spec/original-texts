// The companion: one light that listens, turns to the passage, lights it up and talks about it. It can also be used in silence, by typing.
// The app supplies the hooks `h`; everything the companion says about a passage is pinned to the app's own text.
import { createOrb } from './orb.js';
import * as V from './voice.js';
import { t, z } from './i18n.js';
import { ask, aiState, inPreview, previewReady } from './ai.js';
import { createFront, createMouth, createTalk, liveCfg, liveReady, meter, wake } from './live.js';

export function createCompanion(h) {
  const $ = s => document.querySelector(s), B = document.body.classList, esc = h.esc, talk = $('#talk'), orbEl = $('#orb'), orb = createOrb($('#orb canvas'), h.colors);
  talk.innerHTML = `<button class="ib off" data-c="close" aria-label="${z('结束对话', 'End the talk')}"><svg class="i" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg></button><div class="tk"><div class="tkh"><i class="grab"></i><button class="ib" data-c="new" aria-label="${z('新的对话', 'New conversation')}"><svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button><span></span><button class="ib" data-c="close" aria-label="${t('close')}"><svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="tkb"><div class="say" aria-live="polite"></div><div class="chips"></div><div id="chat"></div></div><p class="ear" role="status" data-c="ear"></p><form class="tkf"><textarea rows="1" enterkeyhint="send"></textarea><button type="button" class="ib mic" data-c="mic" aria-label="${z('说话', 'Speak')}"><svg class="i" viewBox="0 0 24 24"><path d="M12 4a3 3 0 00-3 3v5a3 3 0 006 0V7a3 3 0 00-3-3zM6 11.5a6 6 0 0012 0M12 17.5V21"/></svg></button><button class="ib go" aria-label="${t('send')}"><svg class="i" viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></form></div>`;
  const earEl = $('.ear'), say = $('.say'), chips = $('.chips'), chat = $('#chat'), form = $('.tkf'), box = form.firstElementChild, body = $('.tkb');
  let mode = 'rest', C = [], about = null, ac = null, spoken = false, reading = null, turn = 0;
  const prefs = h.prefs;  // { voice: true|false }: whether the last question was spoken
  // Hearing and speaking are kept apart from answering. The device does both, in turns (V), or a voice service of the reader's own over an open line (W),
  // and then the reader may cut in. Either way the question goes to the AI chosen for the answers.
  let W = null, Q = null, Qkey = '', badUntil = 0, deadUntil = 0, deskUntil = 0, told = null, joined = '', cutBy = 0;  // W: the open line. Q: the same service, only reading aloud. V: the device's own voice and ears.
  const open2 = () => performance.now() > badUntil && liveReady(), canHear = () => V.canHear() || open2(), canSpeak = () => !!M(true) || V.canSpeak();
  // Who reads an answer aloud: the service, whenever one is set up, also when it cannot listen at the moment.
  function M(look) {
    if (W) return W; if (!liveReady() || performance.now() < deadUntil) return look ? null : V; if (look) return true;
    const c = liveCfg(), k = JSON.stringify(c) + h.lang(); if (Qkey !== k) { Q?.end(); Qkey = k; told = null; Q = createMouth(c, { lang: h.lang(), device: V, onMouth: mouthless }); } return Q;
  }
  // Who reads scripture: this device, unless the reader has chosen the service of their own for that too.
  let X = null, Xkey = '';
  function R() {
    if (h.readBy() !== 'own' || !liveReady() || performance.now() < deadUntil) return V; const c = liveCfg(), lang = h.textLang(), k = JSON.stringify(c) + lang;
    if (Xkey !== k) { X?.end(); Xkey = k; told = null; X = createMouth(c, { lang, device: V, onMouth: mouthless, keep: () => !!reading }); } return X;
  }
  const speaking = () => !!Q?.speaking() || V.speaking(), shut = () => { Q?.hush(); V.hush(); }, tap = () => { V.unlock(); wake(); };
  // Why the device's voice was heard instead: once for each reason, long enough to be read, and under the answer, where it stays.
  function mouthless(e) {
    const why = h.voiceWhy(e) + (e.status ? ` (${e.status})` : ''), s = (e.kind === 'other' ? z('语音服务没有照着念，这一段改用这台设备的声音。', 'The voice service did not read the text as it stands, so this device’s voice read this part. ') : z('这一段改用这台设备的声音来念，下一段会再试。', 'This part is read by this device’s voice; the next will try the service again. ')) + why;
    if (['auth', 'key', 'address'].includes(e.kind)) deadUntil = performance.now() + 120000; const el = chat.lastElementChild; if (el && !reading && !el.querySelector('.hint.why')) el.insertAdjacentHTML('beforeend', `<p class="hint why">${esc(s)}</p>`); if (told !== why) { told = why; h.toast(s, 9000); }
  }
  const set = s => { orb.set(s); drawEar(); }; meter.on = x => orb.level(x);
  // live: the talk goes on by voice. The microphone opens again after every answer; it is shut only while the answer is spoken, or it would hear itself.
  let live = false, words = '', at = 0, heardAt = 0, fails = 0;
  function drawEar() {
    const st = W?.state(), hears = W ? st === 'listen' && !ac : V.listening(); talk.classList.toggle('live', live); $('.mic').setAttribute('aria-pressed', live); earEl.classList.toggle('on', hears); earEl.classList.toggle('said', !!words);
    earEl.textContent = !canHear() ? '' : words || (W ? st === 'connect' ? z('正在接通', 'Connecting') : st === 'speak' ? W.half() ? z('说完接着听你说。点这里可以打断', 'I’ll listen again after this. Tap here to cut in') : z('可以直接开口打断', 'Just speak to cut in') : ac ? z('正在想', 'Thinking') : z('我在听，随时可以说', 'I’m listening') : '') || (hears ? z('我在听，接着说', 'I’m listening, go on') : live && speaking() ? z('说完接着听你说。点这里可以打断', 'I’ll listen again after this. Tap here to cut in') : live && ac ? z('正在想', 'Thinking') : live ? '' : z('点一下光，接着说', 'Tap the light to go on talking'));
  }
  function mute() { const t = W; W = null; t?.stop(); live = false; clearTimeout(at); words = ''; if (V.listening()) V.stopListening(true); }
  // Opens the microphone again by itself, unless something else is going on.
  function again(ms = 350) { clearTimeout(at); if (live && !W) at = setTimeout(() => { if (live && mode !== 'rest' && !speaking() && !V.listening() && !reading && !document.hidden) hear(true); }, ms); drawEar(); }

  // ---------- open and close ----------
  function open(o = {}) {
    stopReading(); about = o.k !== undefined ? { k: o.k, sel: o.sel || '', n: o.n } : null; h.quiet(); orbEl.classList.remove('hintme'); const first = !prefs.seen2; prefs.seen = 1;
    if (o.listen !== false && canHear()) { prefs.seen2 = 1; light(); hear(); if (first) setTimeout(() => mode === 'orb' && live && h.toast(z('我在听，说吧。再点一下光，可以看文字，也可以打字。', 'I’m listening. Tap the light again to see the words or to type.'), 5000), 800); } else { set('rest'); deck(); if (o.type || !canHear()) focus(); } h.save();
  }
  const focus = () => { if (matchMedia('(hover:hover)').matches) box.focus({ preventScroll: true }); };
  function line(s, c = '') { say.className = 'say ' + c; say.textContent = s; }
  function close(keep) { mute(); if (!keep) { ac?.abort(); shut(); } B.remove('talking', 'orbing', 'deck', 'dfull'); mode = 'rest'; h.hide(); talk.hidden = true; spoken = false; set('rest'); h.unlit(); box.blur(); }
  // The words: what was said and answered, and the field to type in. Before the first question, something to begin with.
  function deck() {
    if (mode !== 'deck') pull.half(); const was = mode; mode = 'deck'; B.add('talking', 'deck'); B.remove('orbing'); talk.hidden = false; box.placeholder = z('也可以打字', 'Or type here'); $('.tkh span').textContent = h.home() ? '' : h.here(at2()).label;
    const empty = !chat.children.length, a = at2(); chat.hidden = empty; say.hidden = chips.hidden = !empty; if (empty) { body.scrollTop = 0; line(a?.sel ? `“${a.sel.slice(0, 60)}”` : z('想问什么？', 'What would you like to ask?'), a?.sel ? 'q' : 'idle'); drawChips(); } else if (was !== 'deck') last(); grow(); drawEar();
  }
  const last = () => { const e = chat.lastElementChild; if (e && mode === 'deck') body.scrollTo({ top: e.offsetTop - 8 }); };
  // What the reader points at now: the passage last tapped, as long as it can be seen, with what stands in the box beside it. Looked up at each question, so it follows every tap and every page.
  const at2 = () => h.picked() || null;
  // Only the light: it listens and answers, and the page stays as it is.
  function light() { mode = 'orb'; B.add('talking', 'orbing'); B.remove('deck', 'dfull'); talk.hidden = false; box.blur(); drawEar(); }
  // Puts the words away. The talk goes on if it is a spoken one.
  function fold() { if (mode !== 'deck') return; if (live) light(); else close(); }
  // The microphone is shut and nothing more will be said: without the words on the screen there is nothing left to stay open for.
  function over(s) { set('rest'); if (mode === 'orb') { if (s) h.toast(s, 6000); close(); } else if (s) earEl.textContent = s; }
  const pull = h.sheet($('.tk'), body, { active: () => mode === 'deck', close: fold });
  addEventListener('resize', () => mode === 'deck' && pull.fit());
  function drawChips() {
    if (h.home()) { const L = [['today', z('讲讲今天这一段', 'Tell me about today’s passage')], ['where', z('我该从哪里读起？', 'Where should I start?')], ['life', z('我心里有事', 'Something is on my mind')]]; chips.innerHTML = L.map(([a, s]) => `<button data-c="${a}">${esc(s)}</button>`).join(''); return; }
    const L = at2() ? [['q', z('这一段在说什么？', 'What is this passage saying?')], ['q', z('哪些词最容易误会？', 'Which words are easily misunderstood?')], ['q', z('和我的生活有什么关系？', 'What does it have to do with my life?')], ['read', z('从这里读给我听', 'Read aloud from here')]]
      : [['guide', h.guideLabel()], ['read', z('读给我听', 'Read it to me')], ['q', z('这里在说什么？', 'What is this about?')], ['life', z('我心里有事', 'Something is on my mind')]];
    chips.innerHTML = L.map(([a, s]) => `<button data-c="${a}">${esc(s)}</button>`).join('');
  }

  // ---------- listening ----------
  function hear(auto) { clearTimeout(at); if (W) return drawEar(); if (mode === 'rest') light(); return !auto && open2() ? line2() : follow(auto); }
  // The open line: the words come from the service, and so does the voice that reads the answer. See live.js.
  function line2() {
    ac?.abort(); V.stopListening(true); shut(); Q?.rest(); live = true; words = joined = ''; let me; const mine = () => W === me;
    const desk = performance.now() > deskUntil; me = W = (desk ? createFront : createTalk)(liveCfg(), {
      lang: h.lang(), book: h.book, device: V, before: V.still(),
      onReady: () => { if (!mine()) return; prefs.voice = true; h.save(); drawEar(); },
      onState: s => { if (mine()) set(s === 'speak' ? s : s !== 'listen' || ac ? 'think' : 'listen'); }, onLevel: x => orb.bump(Math.min(.5, x * 6)),
      onText: s => { if (mine()) { words = s; drawEar(); } },
      onCut: () => { if (!mine()) return; cutBy = performance.now(); if (!me.front) ac?.abort(); },  // the reader speaks into the answer
      onDone: s => { if (!mine()) return; words = ''; spoken = true; const q = joined ? joined + (/[\p{Script=Latin}\p{Script=Cyrillic}]$/u.test(joined) ? ' ' : '，') + s : s; joined = ''; send(q); },
      // The service at the front desk hands over a question; the AI for the answers thinks, the answer appears below, and the service reads it.
      onAsk: q => { if (!mine()) return; words = ''; spoken = true; send(q, { front: 1 }).then(() => { if (mine() && !ac) me.settle(aiState() === 'none' ? z('自由提问要先接上回答用的 AI，在设置里接好就行。', 'Open questions need the AI for answers. You can connect it in the settings.') : ''); }); drawEar(); },
      onChat: (a, b) => { if (!mine()) return; words = ''; chat.insertAdjacentHTML('beforeend', `<div class="turn">${a ? `<p class="uq">${esc(a)}</p>` : ''}<div class="msg"><p>${esc(b)}</p></div></div>`); shown(); if (!ac && a) C.push({ role: 'user', show: a, content: a }, { role: 'assistant', content: b }); drawEar(); },
      onStray: () => { if (mine()) h.toast(z('刚才念的和文字有出入，以屏幕上的文字为准。', 'What was read differs from the text. Go by the text on the screen.'), 6000); },
      onHalf: () => { if (mine()) { h.toast(z('话筒听到了念的声音，改成念完再听。戴上耳机可以随时打断。', 'The microphone picked up the voice reading, so it now listens after each answer. With headphones you can cut in.')); drawEar(); } },
      onMouth: e => { if (mine()) mouthless(e); },
      onEnd: why => { if (!mine()) return; W = null; live = false; words = ''; if (typeof why === 'object') {
        // It cannot be at the front desk now: then it only listens and reads, which uses other models.
        if (desk && ['model', 'setup', 'quota', 'busy', 'empty'].includes(why.kind) && mode !== 'rest') { deskUntil = performance.now() + 600000; h.toast(z('它现在不能直接对话，先只用它听写和念。', 'It cannot hold the conversation itself at the moment, so it only listens and reads aloud. ') + h.voiceWhy(why), 7000); return line2(); } return failed(why); } over(why === 'idle' ? z('好一会儿没人说话，话筒先关了。点一下光接着说。', 'Nobody has spoken for a while, so the microphone is off. Tap the light to go on.') : ''); },
    });
  }
  // The line did not open or broke: say why, and go on with the device's own ears and voice.
  function failed(e) {
    if (e.kind === 'mic') { const s = z('没有话筒权限。可以打字，也可以到系统设置里打开话筒。', 'No access to the microphone. You can type, or allow it in the system settings.'); if (mode === 'rest') return; deck(); set(ac ? 'think' : 'rest'); earEl.textContent = s; return; }
    // A busy line or a stubborn microphone may work again soon; a refused key will not.
    badUntil = performance.now() + (['busy', 'net', 'sound'].includes(e.kind) ? 15000 : 120000); if (['auth', 'key', 'address'].includes(e.kind)) deadUntil = badUntil; const ears = z('现在改成一人一句，先用这台设备来听', 'We now take turns, and this device does the listening'), voiced = M(true) ? z('，回答还是用你选的声音念。', '; your chosen voice still reads the answers. ') : z('，也用这台设备的声音念。', ' and the reading aloud. ');
    h.toast(z('语音服务没有接通。', 'The voice service did not connect. ') + h.voiceWhy(e) + ' ' + ears + voiced, 11000); if (mode === 'rest') return; live = V.canHear(); if (ac) return drawEar(); if (V.canHear()) hear(true); else { deck(); set('rest'); }
  }
  // Listening while the answer stands below: the words appear under it, and each question adds to the same talk.
  function follow(auto) {
    if (!auto) { tap(); ac?.abort(); shut(); heardAt = performance.now(); fails = 0; } live = true; words = ''; const t0 = performance.now(); let ready = false;
    const off = (s, show) => { mute(); if (show && mode === 'orb') deck(); over(s); };
    Q?.rest(); const ok = V.listen({ lang: h.lang(), auto, wait: 40000, onReady: () => { ready = true; }, onText: s => { words = s; heardAt = performance.now(); orb.bump(.5); drawEar(); },
      onDone: s => { if (mode === 'rest' || !live) return; words = ''; if (/[\p{L}\p{N}]/u.test(s)) { fails = 0; spoken = true; prefs.voice = true; h.save(); return send(s); }
        fails = ready && performance.now() - t0 > 1500 ? 0 : fails + 1; if (fails > 3) return off(); if (performance.now() - heardAt > 240000) return off(z('好一会儿没听到你说话，话筒先关了。点一下光接着说。', 'I have not heard you for a while, so the microphone is off. Tap the light to go on.')); set(ac ? 'think' : 'rest'); again(fails ? 900 : 250); },
      onError: c => { if (mode !== 'rest') off(!auto ? c === 'not_granted' ? z('没有话筒权限。可以打字，也可以用键盘上的话筒。', 'No access to the microphone. You can type instead.') : z('这里现在听不到你说话，可以打字。', 'It cannot hear you at the moment. You can type instead.') : '', !auto); } });
    if (ok) set('listen'); else off('', !auto);
  }
  orbEl.onclick = () => {
    tap();
    if (reading) { stopReading(); return open(); }
    if (mode === 'rest') return open(h.picked() || {});  // a passage that was tapped is what the question is about
    if (mode === 'orb') return deck(); if (live) return light(); if (!canHear()) return box.focus(); light(); hear();
  };
  // Cuts into an answer that is being read, where speaking alone cannot do it, and listens.
  function cutIn() {
    if (W) { if (W.speaking() || ac) { W.hush(); ac?.abort(); set('listen'); } return; }
    if (V.listening()) return; if (speaking()) shut(); if (canHear()) hear(); else { ac?.abort(); set('rest'); box.focus(); }
  }

  // ---------- asking ----------
  async function send(q, o = {}) {
    q = q.trim(); if (!q) return; clearTimeout(at); words = ''; if (!o.front) W ? W.hush() : V.stopListening(true); box.value = ''; grow(); const me = ++turn;
    if (!o.raw) { const done = await h.command(q, { close, read, setTurn: null }); if (me !== turn) return; if (done === 'keep' && mode !== 'rest') { set(W ? 'listen' : 'rest'); return again(); } if (done) { spoken = false; if (mode !== 'rest' && done !== 'stay') close(); return; } }
    if (aiState() === 'none' && inPreview()) await Promise.race([previewReady, new Promise(r => setTimeout(r, 6000))]);
    about = o.about || at2(); const place = o.raw ? null : await h.place(q, about); if (me !== turn) return; if (place) { about = null; await h.goto(place); }
    const home = h.home() && !about; h.leave();
    if (aiState() === 'none') return noKey(q, home);
    ac?.abort(); const my = ac = new AbortController(), w = h.here(about), key = `${w.id}|${about ? w.k + ':' + (about.n ?? '') : ''}|${about?.sel || ''}|${about?.box || ''}`; let content = q;
    if (o.guide) { content = `${await h.guideText()}\n\nRequest: guide me through this step by step. Start with step 1.`; C.guide = w.id; C.key = key; }
    else if (C.key !== key) { if (C.guide !== w.id) C.guide = 0; content = `${await h.context(w.k, about || {})}${about?.box ? `\nOpen beside the passage on the reader’s screen; “this” may mean it: ${about.box}\n` : ''}\n${home ? 'The reader asked this from the opening page and has not chosen the passage above; answer the question itself.\n' : ''}Question: ${q}`; C.key = key; }
    const L = C, mine = { role: 'user', show: q, content }; L.push(mine); if (mode !== 'orb') { deck(); if (about) h.litAbout(about); } $('.tkh span').textContent = w.label; set('think');
    chat.insertAdjacentHTML('beforeend', `<div class="turn"><p class="uq">${esc(q)}</p><div class="msg"><p class="dots">${z('正在想', 'Thinking')}</p></div></div>`); const el = chat.lastElementChild, out = el.lastElementChild; shown(); [...chat.querySelectorAll('.more')].forEach(x => x.remove());
    const talkOut = spoken && canSpeak(); if (!talkOut) again(500); const feed = feeder(talkOut, () => my.signal.aborted || ac !== my && turn !== me); let text = '';
    const hist = C.length > 13 ? [C[0], ...C.slice(-12)] : C;  // the first message carries the text that is being read
    try {
      const r = await ask({ system: h.sys(!!C.guide) + (talkOut ? '\nThis answer is read aloud as it is written. Begin with one short sentence that already says the point.' : ''), messages: hist.map(m => ({ role: m.role, content: m.content })), signal: my.signal, onText: x => { if (my.signal.aborted) return; text = x; out.innerHTML = h.who() + h.live(x); orb.bump(.12); feed(x); } });
      text = r.text + (r.truncated ? '\n\n…' : ''); L.push({ role: 'assistant', content: text }); feed(text, true);
    } catch (e) {
      const last = ac === my; if (last) ac = null;
      if (!text) { const i = L.indexOf(mine); if (i >= 0) L.splice(i, 1); L.key = null; if (my.signal.aborted) { el.remove(); if (W && performance.now() - cutBy < 400) joined = q; if (!last || mode === 'rest' || W || V.listening()) return W && drawEar(); if (mode === 'orb') again(); else if (!chat.children.length) close(); else set('rest'); return; } out.innerHTML = `<p>${esc(h.errText(e))}</p>`; if (last) { if (mode === 'orb') deck(); if (W) { set('listen'); W.settle?.(z('这次没有答上来，原因写在屏幕上。', 'I could not get an answer this time. The reason is on the screen.')); } else { mute(); set('rest'); } } return; }
      const i = L.indexOf(mine); L.splice(i < 0 ? L.length : i + 1, 0, { role: 'assistant', content: text }); if (last && !W) shut();
    }
    if (ac === my) ac = null; out.innerHTML = h.who() + h.md(text); h.hydrate(out); if (!ac && !M().speaking()) { if (W) set('listen'); else if (!V.listening()) { set('rest'); again(); } else drawEar(); } more(el, text);
  }
  function more(el, text) {
    const L = [...(C.guide ? [z('继续', 'Continue')] : []), z('讲简单一点', 'Simpler, please'), z('打个比方', 'Give me a comparison')];
    el.insertAdjacentHTML('beforeend', `<div class="more">${canSpeak() ? `<button data-c="aloud">${spoken ? z('再说一遍', 'Say it again') : z('念给我听', 'Say it aloud')}</button>` : ''}${L.map(q => `<button data-c="q">${esc(q)}</button>`).join('')}</div>`); el.dataset.t = text;
  }
  // Cuts an answer into speakable sentences as it arrives. A line “>> reference” turns the page, at the moment the voice gets there.
  function feeder(aloud, dead) {
    const mouth = M(); let pos = 0, id = 0, wait = null, moved = false, chain = Promise.resolve(), S = null; const goes = {};
    const nav = r => h.follow(r).then(ok => { if (ok) { moved = true; about = null; } });
    if (aloud) S = mouth.say({ lines: [], open: true, lang: h.lang(), onLine: i => { set('speak'); orb.bump(.3); if (goes[i]) nav(goes[i]); }, onEnd: () => { if (!ac && mode !== 'rest') { set(W ? 'listen' : 'rest'); again(); } else if (mode !== 'rest' && ac) set('think'); if (wait) nav(wait); } });
    return (s, last) => { if (dead()) return;
      for (;;) { while (/\s/.test(s[pos] || '')) pos++; const rest = s.slice(pos); if (!rest) break; const nl = rest.indexOf('\n');
        if (rest[0] === '>') { if (nl < 0 && !last) break; const m = (nl < 0 ? rest : rest.slice(0, nl)).match(/^>>\s*\[*(.+?)\]*\s*$/); pos += nl < 0 ? rest.length : nl + 1; if (m) { if (aloud) wait = m[1]; else if (!moved) { moved = true; nav(m[1]); } } continue; }
        const e = !id && aloud && W && rest.match(/^[^。！？!?；\n]{7,40}?[，：,:](?=[\s\S])/) || rest.match(/^[\s\S]*?(?:[。！？!?；][”’」』）)*]*|\.[”’)*]*(?=\s)|\n)/); if (!e && !last) break; const x = e ? e[0] : rest; pos += x.length;
        if (aloud) { const i = id++, turns = !!wait; if (wait) { goes[i] = wait; wait = null; } chain = chain.then(async () => { const p = await plainText(x); if (!dead()) mouth.add([{ id: i, text: p, turn: turns }]); }); } }
      if (last && aloud) chain.then(() => { if (!dead()) mouth.close(); });
    };
  }
  async function plainText(x) { let o = '', i = 0; for (const m of x.matchAll(/\[\[([^\]]+)\]\]/g)) { o += x.slice(i, m.index) + (await h.refName(m[1]) || ''); i = m.index + m[0].length; } return (o + x.slice(i)).replace(/^\s*(?:[-*•#]+|\d+[.)、])\s*/, '').replace(/[*_`#]/g, ''); }
  const shown = () => { chat.hidden = false; say.hidden = chips.hidden = true; last(); };
  async function noKey(q, home) {
    deck(); const w = h.here(about), b = home ? null : await h.builtin(w.k, about); set('rest');
    chat.insertAdjacentHTML('beforeend', `<div class="turn"><p class="uq">${esc(q)}</p><div class="msg">${b ? `<div class="who">${z('本 App 内置的白话解读', 'Built-in explanation')} · ${esc(b.label)}</div><p>${esc(b.text)}</p>` : ''}<p class="hint">${inPreview() ? z('预览页的 AI 还没有连上，稍等几秒再问一次。', 'The preview’s AI is not connected yet. Wait a few seconds and ask again.') : z('自由提问要用 AI。填入你自己的密钥就能用，密钥只存在这台设备上。翻到经文、朗读、查词都不需要密钥。', 'Open questions need AI. Add your own key; it stays on this device. Turning to a passage, reading aloud and the dictionary work without one.')}</p>${inPreview() ? '' : `<button class="btn" data-act="aiset">${t('aikey')}</button>`}</div></div>`);
    shown(); if (spoken && b) M().say({ lines: [{ text: b.text }], lang: h.lang(), onLine: () => set('speak'), onEnd: () => { set(W ? 'listen' : 'rest'); again(); } }); else again();
  }

  // ---------- reading scripture aloud ----------
  const play = $('#play');
  async function read(k, n) {
    tap(); const first = !reading; if (mode !== 'rest') close(); const L = await h.lines(k, n); if (!L.length) return; const who = R(); if (who === V && !V.canSpeak()) return h.toast(z('这里不能出声朗读', 'Reading aloud is not available here'));
    h.leave(); reading = { paused: false }; const me = reading; B.add('reading'); play.hidden = false; drawPlay(); set('speak'); if (first) h.show(4500);
    me.own = who !== V; me.from = i => who.say({ follow: 1, lines: L.slice(Math.max(0, L.findIndex(x => x.k === i))).map(x => ({ id: x.k, text: x.text })), lang: h.textLang(), onLine: i => { if (reading === me) { me.at = i; orb.bump(.25); h.lit(i, L.find(x => x.k === i)?.to ?? i, true); } }, onEnd: async r => { if (reading !== me) return; if (r === 'done' && await h.next()) { if (reading === me) setTimeout(() => reading === me && read(), 700); } else { stopReading(); if (r !== 'done' && r !== 'viewer_stopped') h.toast(z('朗读没有成功，可能是这台设备没有这种语言的声音', 'Could not read aloud. This device may have no voice for this language')); } } }); me.from();
  }
  function drawPlay() { play.innerHTML = `<button class="ib" data-c="pause" aria-label="${reading.paused ? z('继续', 'Resume') : z('暂停', 'Pause')}"><svg class="i" viewBox="0 0 24 24"><path d="${reading.paused ? 'M8 5l11 7-11 7z' : 'M9 5v14M15 5v14'}"/></svg></button><button class="ib" data-c="unread" aria-label="${t('stop')}"><svg class="i" viewBox="0 0 24 24"><path d="M7 7h10v10H7z"/></svg></button>`; }
  function stopReading() { if (!reading) return; reading = null; shut(); X?.rest(); B.remove('reading'); play.hidden = true; h.unlit(); set('rest'); h.hide(); }

  // ---------- events ----------
  const grow = () => { box.style.height = 'auto'; box.style.height = Math.min(130, box.scrollHeight) + 'px'; form.classList.toggle('has', !!box.value.trim()); };
  box.addEventListener('input', () => { grow(); if (live || V.listening()) { const t = W?.speaking() ? 'rest' : 0; mute(); set(t || ac ? 'think' : speaking() ? 'speak' : 'rest'); line(''); } });
  box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  form.addEventListener('submit', e => { e.preventDefault(); if (!box.value.trim()) return; mute(); spoken = false; prefs.voice = false; h.save(); send(box.value); if (!matchMedia('(hover:hover)').matches) box.blur(); });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-c]'); if (!b) return; e.stopPropagation(); const c = b.dataset.c; tap();
    if (c === 'close') close(); else if (c === 'ear') cutIn(); else if (c === 'mic') { if (mode === 'deck' && live) { mute(); set(ac ? 'think' : speaking() ? 'speak' : 'rest'); } else { prefs.voice = true; hear(); } } else if (c === 'q') { M().hush(); send(b.textContent, { raw: 1 }); } else if (c === 'today') { V.stopListening(true); h.today().then(a => send(z('这一段在说什么？', 'What is this passage saying?'), { raw: 1, about: a })); } else if (c === 'where') { V.stopListening(true); send(z('我是第一次读，该从哪里读起？请推荐一处，翻到那里，说说为什么。', 'I am new to this. Where should I start? Choose one place, turn to it, and say why.'), { raw: 1 }); } else if (c === 'guide') guide(); else if (c === 'read') { const a = at2(); read(a?.k, a?.n); } else if (c === 'new') { mute(); ac?.abort(); shut(); C = []; chat.innerHTML = ''; h.unlit(); open({ listen: false, type: 1 }); }
    else if (c === 'life' && chat.children.length) { C = []; chat.innerHTML = ''; deck(); $('[data-c=life]').click(); }
    else if (c === 'life') { if (W) { line(z('说说看，我在听', 'Tell me, I’m listening'), 'idle'); chips.hidden = true; return; } V.stopListening(true); set('rest'); line(z('说说看。一两句就好，我陪你找一段来读。', 'Tell me, in a sentence or two. I will look for a passage to read with you.'), 'idle'); chips.hidden = true; if (canHear() && prefs.voice !== false) hear(); else box.focus(); } else if (c === 'pause') { reading.paused = !reading.paused; if (!reading.own) V.pause(reading.paused); else if (reading.paused) X.hush(); else reading.from(reading.at); set(reading.paused ? 'rest' : 'speak'); drawPlay(); h.show(reading.paused ? 0 : 2500); } else if (c === 'unread') stopReading();
    else if (c === 'aloud') { const x = b.closest('.turn').dataset.t.replace(/^\s*>>.*$/gm, ''); if (M().speaking()) { M().hush(); set(W ? 'listen' : 'rest'); again(); return; } clearTimeout(at); if (!W) V.stopListening(true); plainText(x.replace(/\n+/g, '。\n').replace(/([。！？.!?：:])。/g, '$1')).then(s => M().say({ lines: s.split('\n').map(l => ({ text: l })), lang: h.lang(), onEnd: () => { if (mode !== 'rest') { set(W ? 'listen' : 'rest'); again(); } } })); set(W ? 'think' : 'speak'); }
  }, true);
  $('.tkh').onclick = e => { if (mode === 'deck' && !e.target.closest('button')) pull.toggle(); };
  document.addEventListener('visibilitychange', () => { if (W && document.hidden) { mute(); if (mode === 'orb') { if (!ac) return close(); deck(); } return set(ac ? 'think' : 'rest'); } if (mode === 'rest' || !live) return; if (document.hidden) { clearTimeout(at); words = ''; V.stopListening(true); } else again(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && mode !== 'rest') { e.stopImmediatePropagation(); close(); } }, true);
  function guide() { if (C.guide && C.guide === h.here().id) { V.stopListening(true); set('rest'); return deck(); } C = []; chat.innerHTML = ''; about = null; send(h.guideLabel(), { raw: 1, guide: 1 }); }
  const api = { open, close, fold, read, stop: () => { stopReading(); shut(); }, guide: () => { spoken = false; guide(); }, dark: orb.dark, isOpen: () => mode !== 'rest', reading: () => !!reading, refresh: () => { $('.tkh span').textContent = h.here(about).label; } };
  form.classList.toggle('deaf', !canHear()); setTimeout(() => form.classList.toggle('deaf', !canHear()), 4000); return api;
}
