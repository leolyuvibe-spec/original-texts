// Live conversation: the reader's voice goes to the service as it is spoken, and the answer comes back as sound. The reader may cut in at any time.
// Two languages are spoken here: Gemini's, and OpenAI's Realtime format, which Qwen and others follow with small differences.
// The key goes only to the chosen service. In the iPhone app the system does the sound (nativeVoice) and, where a service wants the key in a header, the connection (nativeSocket).
import { getAI, inPreview, listModels } from './ai.js';

export const LIVE = {
  gemini: { name: 'Gemini', rate: 16000, models: ['gemini-live-1', 'gemini-3.8-live'], bases: ['wss://generativelanguage.googleapis.com'] },
  openai: { name: 'OpenAI', rate: 24000, models: ['gpt-realtime-2.1', 'gpt-realtime-2.1-mini'], bases: ['wss://api.openai.com/v1/realtime'] },
  qwen: { name: '千问', rate: 16000, models: ['qwen3.8-omni-flash-realtime', 'qwen3.5-omni-flash-realtime'], bases: ['wss://dashscope.aliyuncs.com/api-ws/v1/realtime', 'wss://dashscope-intl.aliyuncs.com/api-ws/v1/realtime'] },  // mainland China, then Singapore
  custom: { name: '', rate: 24000, models: [], bases: [] },
};
const sound = () => !!(window.nativeVoice || (navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode));
// Qwen takes the key only in a header, which a web page cannot send with a WebSocket.
export const liveWorks = p => !!LIVE[p] && sound() && (p !== 'qwen' || !!window.nativeSocket);
// The settings for the live talk: a service of its own if the reader added one, else the main one if it has live voice.
export function liveCfg(a = getAI()) {
  const l = a.live || {}; if (l.off) return null;
  if (l.key && LIVE[l.provider]) return { provider: l.provider, key: l.key, model: l.model || '', base: l.base || '' };
  return a.key && LIVE[a.provider] && a.provider !== 'custom' ? { provider: a.provider, key: a.key, model: l.model || '', base: l.base || '' } : null;
}
export const liveReady = () => { if (inPreview()) return false; const c = liveCfg(); return !!c && liveWorks(c.provider); };

const trouble = (kind, m = '', status = 0) => Object.assign(new Error(m || kind), { kind, status });
const kindOf = (m, code) => /transcri|noise|voice|turn_detection|tool/i.test(m) && !/quota|billing/i.test(m) ? 'setup' : /api.?key|credential|unauth|authenticat|permission|forbidden|invalid.token/i.test(m) ? 'auth' : /quota|exceed|billing|balance|arrearage|rate.?limit|insufficient/i.test(m) ? 'quota' : /model|not.?found|not supported for bidi/i.test(m) ? 'model' : code === 1006 || !m ? 'net' : 'setup';

// ---------- the connection ----------
function open(c, base, model) {
  if (!/^[\x21-\x7e]+$/.test(c.key)) throw trouble('key'); let u; try { u = new URL(base); } catch { throw trouble('address'); } if (u.protocol === 'https:') u.protocol = 'wss:'; if (u.protocol !== 'wss:' && !(u.protocol === 'ws:' && /^(localhost|127\.0\.0\.1)$/.test(u.hostname))) throw trouble('address');
  const N = window.nativeSocket && u.protocol === 'wss:';
  if (c.provider === 'gemini') { if (u.pathname === '/') u.pathname = '/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent'; u.searchParams.set('key', c.key); return N ? window.nativeSocket(u.href, {}) : new WebSocket(u); }
  if (model) u.searchParams.set('model', model);
  if (N) return window.nativeSocket(u.href, { Authorization: 'Bearer ' + c.key });
  if (c.provider === 'qwen') throw trouble('header'); return new WebSocket(u, ['realtime', 'openai-insecure-api-key.' + c.key]);
}
const fnGemini = T => T.map(t => ({ name: t.name, description: t.description, parameters: t.parameters }));
const lower = p => p && typeof p === 'object' ? Array.isArray(p) ? p.map(lower) : Object.fromEntries(Object.entries(p).map(([k, v]) => [k, k === 'type' && typeof v === 'string' ? v.toLowerCase() : lower(v)])) : p;
const fnOpen = T => T.map(t => ({ type: 'function', name: t.name, description: t.description, parameters: lower(t.parameters) }));
// The first message, from the fullest to the plainest: if a service refuses one form, the next is tried.
function forms(c, model, o) {
  if (c.provider === 'gemini') { const base = { model: 'models/' + model.replace(/^models\//, ''), generationConfig: { responseModalities: ['AUDIO'] }, systemInstruction: { parts: [{ text: o.system }] }, inputAudioTranscription: {}, outputAudioTranscription: {} }, tools = { tools: [{ functionDeclarations: fnGemini(o.tools) }] };
    return [{ ...base, ...tools, contextWindowCompression: { slidingWindow: {} }, sessionResumption: o.handle ? { handle: o.handle } : {} }, { ...base, ...tools }, base].map((setup, i) => ({ m: { setup }, tools: i < 2 })); }
  const tools = { tools: fnOpen(o.tools), tool_choice: 'auto' }, up = (s, t) => ({ m: { type: 'session.update', session: s }, tools: !!t }), flat = { modalities: ['text', 'audio'], instructions: o.system };
  if (c.provider === 'qwen') { const q = { ...flat, input_audio_transcription: { model: 'qwen3-asr-flash-realtime' }, turn_detection: { type: 'server_vad' } }; return [up({ ...q, tools: tools.tools }, 1), up(q), up(flat)]; }
  const pcm = { type: 'audio/pcm', rate: 24000 }, ga = (tr, voice) => ({ type: 'realtime', instructions: o.system, output_modalities: ['audio'], audio: { input: { format: pcm, turn_detection: { type: c.provider === 'openai' ? 'semantic_vad' : 'server_vad' }, ...(tr ? { transcription: { model: tr } } : {}), ...(c.provider === 'openai' ? { noise_reduction: { type: 'far_field' } } : {}) }, output: { format: pcm, ...(voice ? { voice } : {}) } } });
  if (c.provider === 'openai') return [up({ ...ga('gpt-transcribe', 'marin'), ...tools }, 1), up({ ...ga('gpt-realtime-whisper', 'marin'), ...tools }, 1), up({ ...ga(), ...tools }, 1)];
  const old = { ...flat, input_audio_format: 'pcm16', output_audio_format: 'pcm16', turn_detection: { type: 'server_vad' } }; return [up({ ...ga('gpt-transcribe'), ...tools }, 1), up({ ...ga(), ...tools }, 1), up({ ...old, input_audio_transcription: { model: 'whisper-1' }, ...tools }, 1), up(old)];
}
const text = async d => typeof d === 'string' ? d : new TextDecoder().decode(d instanceof Blob ? await d.arrayBuffer() : d);
// Opens one connection and gives it back once the service has accepted the settings.
function dial(c, base, model, form, signal) {
  return new Promise((ok, no) => {
    let w, done = false, order = Promise.resolve(), soft; const G = c.provider === 'gemini';
    const end = (f, v) => { if (done) return; done = true; clearTimeout(late); clearTimeout(soft); signal?.removeEventListener('abort', stop); if (f === no) { try { w?.close(); } catch {} } f(v); }, stop = () => end(no, trouble('stopped')), late = setTimeout(() => end(no, trouble('net', '', 0)), 15000);
    if (signal?.aborted) return stop(); signal?.addEventListener('abort', stop);
    try { w = open(c, base, model); } catch (e) { return end(no, e); } try { w.binaryType = 'arraybuffer'; } catch {}
    let opened = false; w.onopen = () => { opened = true; if (G) w.send(JSON.stringify(form.m)); else soft = setTimeout(() => w.send(JSON.stringify(form.m)), 1500); };
    const link = { w, model, base, form, onmsg: null, onclose: null, send: m => { if (w.readyState === 1) w.send(JSON.stringify(m)); }, close: () => { link.onmsg = link.onclose = null; try { w.close(); } catch {} } };
    w.onmessage = e => { order = order.then(async () => { let j; try { j = JSON.parse(await text(e.data)); } catch { return; } if (done) return link.onmsg?.(j);
      if (G ? j.setupComplete : j.type === 'session.updated') end(ok, link); else if (!G && j.type === 'session.created') { clearTimeout(soft); w.send(JSON.stringify(form.m)); soft = setTimeout(() => end(ok, link), 5000); }
      else if (j.error || j.type === 'error') { const m = String(j.error?.message || j.message || ''), code = String(j.error?.code || ''); end(no, trouble(kindOf(code + ' ' + m, 0) === 'net' ? 'setup' : kindOf(code + ' ' + m, 0), m)); } }); };
    w.onerror = () => {}; w.onclose = e => { order.then(() => { if (done) return link.onclose?.(e); const s = e.status || 0; end(no, trouble(s === 401 || s === 403 ? 'auth' : s === 404 ? 'model' : s === 429 || s === 402 ? 'quota' : !opened ? 'net' : kindOf(e.reason || '', e.code), e.reason || '', s)); }); };
  });
}
// Goes through the addresses, models and forms until one is accepted.
async function connect(c, o, signal) {
  const L = LIVE[c.provider], near = (x, all) => x ? [x, ...all.filter(y => y !== x)] : all, bases = c.provider === 'custom' ? [c.base] : near(c.base, L.bases); let models = c.provider === 'custom' ? [c.model] : near(c.model, L.models), err, first, asked = false;
  for (const base of bases) { for (let i = 0; i < models.length; i++) { const F = forms(c, models[i], o); let gone = false;
    for (const f of F) { try { return await dial(c, base, models[i], f, signal); } catch (e) { err = e; first = first || e; if (e.kind === 'model') { gone = true; break; } if (e.kind !== 'setup') break; } }
    if (gone && c.provider === 'gemini' && i === models.length - 1 && !asked) { asked = true; const m = await newest(c.key).catch(() => ''); if (m && !models.includes(m)) models = [...models, m]; }
    if (!gone) break; }
    if (!['auth', 'net', 'model'].includes(err.kind) || c.provider !== 'qwen') break; }
  const e = first.kind === 'net' && err.kind !== 'net' ? err : first.kind === 'model' ? err : first;
  // A browser does not say why a connection was refused; an ordinary request with the same key does.
  if (e.kind === 'net' && !signal?.aborted && (c.provider === 'openai' || c.provider === 'gemini')) try { const { PROVIDERS } = await import('./ai.js'); await listModels({ provider: c.provider, key: c.key, base: PROVIDERS[c.provider].base }); } catch (x) { if (x.status === 401 || x.status === 403 || x.status === 400) throw trouble('auth', x.message, x.status); }
  throw e;
}
// The newest Gemini model that can hold a conversation, should the names above have been withdrawn.
async function newest(key) { const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', { headers: { 'x-goog-api-key': key } }), j = await r.json(); return (j.models || []).filter(m => m.supportedGenerationMethods?.includes('bidiGenerateContent')).map(m => m.name.replace('models/', '')).filter(m => !/translat|transcri|thinking|robot/i.test(m)).pop() || ''; }
// Only connects and hangs up. Gives back the settings that worked.
export async function tryLive(c) { const L = await connect(c, { system: 'You are a friendly reading companion.', tools: TOOLS }); L.close(); return { ...c, model: L.model, base: L.base }; }

export const TOOLS = [
  { name: 'show_passage', description: 'Turns the reader’s screen to a passage, lights it up, and returns the app’s own text of it.', parameters: { type: 'OBJECT', properties: { reference: { type: 'STRING', description: 'One reference, in the form described in the instructions' } }, required: ['reference'] } },
  { name: 'turn_page', description: 'Goes to the next or the previous chapter or text.', parameters: { type: 'OBJECT', properties: { direction: { type: 'STRING', enum: ['next', 'previous'] } }, required: ['direction'] } },
  { name: 'end_talk', description: 'Ends the voice conversation, when the reader says goodbye or asks to stop.', parameters: { type: 'OBJECT', properties: {} } },
];

// ---------- sound ----------
const b64 = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const pcm = s => { const b = atob(s), u = new Uint8Array(b.length & ~1); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer); };
// Must be called straight from a tap. The answer always comes at 24 kHz.
function audio(rate, onMic, onEnd) {
  if (window.nativeVoice) { let N; const ready = new Promise((ok, no) => { N = window.nativeVoice({ rate, onReady: ok, onMic: s => onMic(pcm(s)), onEnd: why => { no(trouble(why === 'not-allowed' ? 'mic' : 'sound')); onEnd(why); } }); }); return { ready, play: s => N.play(s), flush: () => N.flush(), close: () => N.stop() }; }
  const C = window.AudioContext || window.webkitAudioContext, ctx = new C(), on = new Set(); ctx.resume().catch(() => {}); let stream, node, next = 0, shut = false;
  const close = () => { shut = true; stream?.getTracks().forEach(t => t.stop()); node?.disconnect(); ctx.close().catch(() => {}); };
  const ready = (async () => {
    const mod = ctx.audioWorklet.addModule(new URL('./mic.js', import.meta.url)); mod.catch(() => {});
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); } catch (e) { throw trouble(e.name === 'NotAllowedError' || e.name === 'SecurityError' ? 'mic' : 'sound', e.message); }
    if (shut) return stream.getTracks().forEach(t => t.stop()); await mod; if (shut) return; node = new AudioWorkletNode(ctx, 'mic', { numberOfOutputs: 0, processorOptions: { rate } }); node.port.onmessage = e => onMic(e.data); ctx.createMediaStreamSource(stream).connect(node); stream.getAudioTracks()[0].onended = () => !shut && onEnd('sound');
  })();
  return { ready, close, flush: () => { for (const s of on) try { s.stop(); } catch {} on.clear(); next = 0; },
    play: s => { const p = pcm(s); if (!p.length || shut) return; if (ctx.state !== 'running') ctx.resume().catch(() => {}); const b = ctx.createBuffer(1, p.length, 24000), d = b.getChannelData(0); for (let i = 0; i < p.length; i++) d[i] = p[i] / 32768; const n = ctx.createBufferSource(); n.buffer = b; n.connect(ctx.destination); next = Math.max(next, ctx.currentTime + .06); n.start(next); next += b.duration; on.add(n); n.onended = () => on.delete(n); } };
}

// ---------- the talk ----------
const plain = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
// o: { system() , onReady, onState(s), onLevel(x), onHeard(text, final), onSaid(text), onCut(), onTurn(), onTool(name, args) -> object, onEnd(error or reason) }
export function createTalk(c, o) {
  const G = c.provider === 'gemini', stopper = new AbortController(), wait = []; let L = null, A = null, ended = false, handle = '', state = '', until = 0, item = null, busy = false, skip = false, heard = '', heardId = '', said = '', alive = performance.now(), half = false, redials = [], pend = [], calls = 0, dead = false, awake = null, spoke = 0, due = 0;
  const now = () => performance.now(), playing = () => now() < until;
  const put = s => { if (s !== state && !ended) { state = s; o.onState?.(s); } };
  const look = () => { if (!L) return put('connect'); if (playing()) put('speak'); else if (busy || calls) put('think'); else { put('listen'); if (dead) stop('bye'); } };
  const tick = setInterval(() => { if (playing()) spoke = now(); else if (busy && !calls && now() - alive > 20000) busy = false; look(); if (due && (now() > due || !busy && !playing())) { due = 0; again(); } if (now() - alive > 180000 && !playing()) stop('idle'); }, 100);
  const send = m => L?.send(m);
  function mic(p) {
    if (ended) return; let e = 0; for (let i = 0; i < p.length; i += 4) e += p[i] * p[i]; const lv = Math.sqrt(e * 4 / p.length) / 32768; if (state === 'listen') o.onLevel?.(lv);
    if (half && now() < until + 300) p = new Int16Array(p.length);  // silence instead of the answer coming back through the microphone
    const data = b64(p), m = G ? { realtimeInput: { audio: { data, mimeType: 'audio/pcm;rate=16000' } } } : { type: 'input_audio_buffer.append', audio: data }; if (L) send(m); else { wait.push(m); if (wait.length > 200) wait.shift(); }
  }
  function sound(s) { if (skip) return; const d = Math.floor(s.length * 3 / 4) / 48; until = Math.max(until, now() + 60) + d; if (item) item.ms += d; alive = now(); busy = true; A.play(s); look(); }
  function hush() { const left = Math.max(0, until - now()); A?.flush(); until = 0; if (item && L?.form && c.provider === 'openai' && left > 40) send({ type: 'conversation.item.truncate', item_id: item.id, content_index: 0, audio_end_ms: Math.max(0, Math.floor(item.ms - left)) }); item = null; }
  function say(t, add) { if (skip) return; said = add ? said + t : t; alive = now(); o.onSaid?.(said); }
  function hear(t, add, last, id = '') {
    if (id !== heardId) { heard = ''; heardId = id; own = -1; } if (G && said && own < 0) own = heard.length; heard = add ? heard + t : t; alive = now(); if (!heard.trim()) return;
    if (echo()) { heard = own > 0 ? heard.slice(0, own) : ''; o.onHeard?.(heard.trim(), true); o.onHalf?.(); } else o.onHeard?.(heard.trim(), last); if (last) { heardId = heard = ''; own = -1; }
  }
  // Without headphones the microphone may pick up the answer itself. If the words that were “heard” are the ones just spoken, the microphone rests while the answer is heard.
  let recent = '', own = -1; function echo() { const a = plain(own > 0 ? heard.slice(own) : heard); return !half && a.length > 5 && now() - spoke < 4000 && plain(recent + said).slice(-600).includes(a) && (half = true); }
  function close() { recent = (recent + said).slice(-800); said = ''; if (G) { heard = ''; own = -1; } }
  function cutIn() { const was = playing() || !!said; hush(); if (was) { close(); o.onCut?.(); } busy = false; }
  function done() { busy = false; if (said || heard) { close(); o.onTurn?.(); } skip = false; look(); }
  async function tool(name, args) { calls++; let r; try { if (typeof args === 'string') args = JSON.parse(args || '{}'); r = await o.onTool(name, args || {}); } catch { r = { error: 'failed' }; } calls--; if (name === 'end_talk') dead = true; alive = now(); return r; }
  function onGemini(j) {
    const s = j.serverContent; if (j.sessionResumptionUpdate?.resumable && j.sessionResumptionUpdate.newHandle) handle = j.sessionResumptionUpdate.newHandle;
    if (s) { if (s.interrupted) { skip = false; cutIn(); } if (s.inputTranscription?.text) { hear(s.inputTranscription.text, true, !!s.inputTranscription.finished); if (!playing()) busy = true; }
      for (const p of s.modelTurn?.parts || []) if (p.inlineData?.data && /^audio/.test(p.inlineData.mimeType || 'audio')) sound(p.inlineData.data); if (s.outputTranscription?.text) say(s.outputTranscription.text, true); if (s.turnComplete) done(); }
    if (j.toolCall) for (const f of j.toolCall.functionCalls || []) tool(f.name, f.args).then(r => send({ toolResponse: { functionResponses: [{ id: f.id, name: f.name, response: r }] } }));
    if (j.goAway) due = now() + Math.max(0, (parseFloat(j.goAway.timeLeft) || 10) - 2) * 1000;
  }
  let resp = '', skipped = '';
  function onOpen(j) {
    const t = j.type || ''; if (j.response_id && j.response_id === skipped) return;
    if (t === 'input_audio_buffer.speech_started') { alive = now(); heardId = heard = ''; cutIn(); }
    else if (t === 'input_audio_buffer.speech_stopped' || t === 'input_audio_buffer.committed') { busy = true; look(); }
    else if (t === 'response.created') { resp = j.response?.id || ''; busy = true; skip = false; said = ''; look(); }
    else if (/^response\.(output_)?audio\.delta$/.test(t)) { if (j.item_id && item?.id !== j.item_id) item = { id: j.item_id, ms: 0 }; sound(j.delta || ''); }
    else if (/^response\.(output_)?audio_transcript\.delta$/.test(t)) say(j.delta || '', true); else if (/^response\.(output_)?audio_transcript\.done$/.test(t) && j.transcript && !said.endsWith(j.transcript)) say(j.transcript, false);
    else if (t === 'conversation.item.input_audio_transcription.delta' && typeof j.delta === 'string') hear(j.delta, true, false, j.item_id); else if (t === 'conversation.item.input_audio_transcription.completed') hear(j.transcript || '', false, true, j.item_id);
    else if (t === 'response.done') { const F = (j.response?.output || []).filter(x => x.type === 'function_call'); if (j.response?.status === 'failed') { const m = j.response.status_details?.error?.message || ''; if (kindOf(m) === 'quota') return stop(trouble('quota', m)); }
      if (F.length) Promise.all(F.map(f => tool(f.name, f.arguments).then(r => send({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: f.call_id, output: JSON.stringify(r) } })))).then(() => { if (!dead) { busy = true; send({ type: 'response.create' }); } else done(); }); else if (j.response?.status !== 'cancelled') done(); }
    else if (t === 'error' && ['quota', 'auth'].includes(kindOf(`${j.error?.code || ''} ${j.error?.message || ''}`))) stop(trouble(kindOf(`${j.error?.code || ''} ${j.error?.message || ''}`), j.error?.message || ''));
  }
  async function join() {
    const system = await o.system(), l = await connect(c, { system, tools: TOOLS, handle }, stopper.signal); if (ended) return l.close();
    L = l; c.model = l.model; c.base = l.base; l.onmsg = G ? onGemini : onOpen; l.onclose = e => { if (L === l) again(e); }; wait.splice(0).forEach(send); pend.splice(0).forEach(f => f()); look();
  }
  // Services end long connections; the talk goes on over a new one.
  let going = false; async function again(e) { if (ended || going) return; going = true; const k = kindOf(e?.reason || '', e?.code); redials = redials.filter(t => now() - t < 60000); if (k === 'quota' || k === 'auth' || redials.length > 2) return stop(trouble(k, e?.reason || '')); redials.push(now()); const old = L; L = null; busy = false; old?.close(); try { await join(); } catch { handle = ''; try { await join(); } catch (x) { stop(x); } } going = false; }
  function stop(why) { if (ended) return; ended = true; clearInterval(tick); awake?.release().catch(() => {}); stopper.abort(); L?.close(); A?.close(); o.onEnd?.(why); }
  try { A = audio(LIVE[c.provider].rate, mic, w => stop(w === 'interrupted' ? 'away' : trouble(w === 'not-allowed' ? 'mic' : 'sound'))); } catch (e) { setTimeout(() => stop(trouble('sound', e.message))); return api(); }
  navigator.wakeLock?.request('screen').then(x => { ended ? x.release() : awake = x; }).catch(() => {});  // the reader looks at the text and does not touch the screen
  put('connect'); Promise.all([A.ready, join()]).then(() => { if (!ended) { alive = now(); o.onReady?.(L.form.tools); look(); } }, e => stop(e));
  function api() { return {
    stop: () => stop('closed'), speaking: playing, state: () => state, half: () => half, tools: () => !!L?.form.tools,
    cut: () => { if (!playing() && !busy) return; if (!G) { send({ type: 'response.cancel' }); skipped = resp; } else skip = busy; hush(); close(); busy = false; o.onCut?.(); look(); },
    // A question typed or tapped by the reader
    say: t => { const f = () => { alive = now(); if (G) { skip = false; send({ clientContent: { turns: [{ role: 'user', parts: [{ text: t }] }], turnComplete: true } }); } else { if (busy) { send({ type: 'response.cancel' }); skipped = resp; } send({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: t }] } }); send({ type: 'response.create' }); } hush(); close(); busy = true; look(); }; L ? f() : pend.push(f); },
    // What the app has to tell: no answer is asked for
    tell: t => { const f = () => send(G ? { clientContent: { turns: [{ role: 'user', parts: [{ text: '[app] ' + t }] }], turnComplete: false } } : { type: 'conversation.item.create', item: { type: 'message', role: 'system', content: [{ type: 'input_text', text: '[app] ' + t }] } }); L ? f() : pend.push(f); },
  }; }
  return api();
}
