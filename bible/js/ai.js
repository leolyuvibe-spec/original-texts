// AI assistant. The key is typed by the reader, kept only in this browser's localStorage and sent only to the provider chosen here.
const KEY = 'bible-ai';
export const PROVIDERS = {
  gemini: { name: 'Google Gemini', base: 'https://generativelanguage.googleapis.com/v1beta/openai', model: '', key: 'https://aistudio.google.com/apikey' },
  openai: { name: 'OpenAI', base: 'https://api.openai.com/v1', model: '', key: 'https://platform.openai.com/api-keys' },
  qwen: { name: '千问 Qwen', base: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus', key: 'https://bailian.console.aliyun.com/' },
  deepseek: { name: 'DeepSeek', base: 'https://api.deepseek.com', model: 'deepseek-flash', key: 'https://platform.deepseek.com/' },
  anthropic: { name: 'Anthropic (Claude)', base: 'https://api.anthropic.com', model: 'claude-opus-5-6', key: 'https://platform.claude.com/' },
  openrouter: { name: 'OpenRouter', base: 'https://openrouter.ai/api/v1', model: '', key: 'https://openrouter.ai/keys' },
  custom: { name: 'OpenAI-compatible', base: '', model: '', key: '' },
};
// Model names a service has withdrawn, and what stands in their place.
const GONE = { 'deepseek-chat': 'deepseek-flash', 'deepseek-reasoner': 'deepseek-flash' };
export function getAI() { try { const a = JSON.parse(localStorage.getItem(KEY)) || {}; if (a.provider === 'deepseek') { a.model = GONE[a.model] || a.model; if (a.base === 'https://api.deepseek.com/v1') a.base = PROVIDERS.deepseek.base; } return a; } catch { return {}; } }
// Whose key it is, where its shape tells. DeepSeek and Qwen keys look alike, so there the reader’s own choice (p) counts.
export const keyOwner = (k, p) => p === 'qwen' && /^sk-[0-9a-f]{32}$/.test(k) ? 'qwen' : /^sk-ant-/.test(k) ? 'anthropic' : /^sk-or-/.test(k) ? 'openrouter' : /^sk-(proj|svcacct)-/.test(k) ? 'openai' : /^AIza/.test(k) ? 'gemini' : /^sk-[0-9a-f]{32}$/.test(k) ? 'deepseek' : '';
export function setAI(v) { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch {} }
let sample = null;
export const previewReady = (async () => { try { if (window.claude && claude.use) sample = await claude.use('sample'); } catch {} return !!sample; })();
export const hasPreview = () => !!sample;
export const inPreview = () => !!(window.claude && claude.use);
export function aiState() { const a = getAI(); return sample ? 'preview' : a.key ? 'own' : 'none'; }

// Every request goes through here, so that a failure always has a reason: kind is key, address, offline, blocked, net or empty; a refusal by the service has its status.
// In the iPhone app the system sends the request (nativeFetch), because a service may refuse requests that come from a page.
const trouble = (kind, m = '') => Object.assign(new Error(m || kind), { kind });
const reaches = async url => { try { await fetch(new URL(url).origin + '/', { mode: 'no-cors', cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(6000) }); return true; } catch { return false; } };
async function call(a, path, o = {}) {
  if (!/^[\x21-\x7e]+$/.test(a.key || '')) throw trouble('key'); let url; try { url = new URL((a.base || (PROVIDERS[a.provider] || {}).base).replace(/\/+$/, '') + path).href; } catch { throw trouble('address'); }
  const own = window.nativeFetch && url.startsWith('https:'), headers = a.provider === 'anthropic' ? { 'x-api-key': a.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } : { authorization: 'Bearer ' + a.key }; if (o.body) headers['content-type'] = 'application/json';
  let res; try { res = await (own ? window.nativeFetch : fetch)(url, { ...o, headers }); } catch (e) { if (e.name === 'AbortError' || o.signal?.aborted) throw e; throw trouble(navigator.onLine === false ? 'offline' : !own && await reaches(url) ? 'blocked' : 'net', e.message); }
  if (!res.ok) await fail(res); return res;
}
export async function listModels(a) { const j = await (await call(a, a.provider === 'anthropic' ? '/v1/models' : '/models')).json(); return (j.data || []).map(m => String(m.id).replace(/^models\//, '')); }
// Saves nothing: asks the service for one word and returns the settings that work, or throws the reason.
export async function tryAI(a) {
  let L = null; try { L = await listModels(a); } catch (e) { if (e.kind || e.status === 401 && a.provider !== 'qwen') throw e; }
  if (L?.length && !L.includes(a.model) && a.provider === 'deepseek') a = { ...a, model: L.find(m => /flash/.test(m)) || L[0] };
  const test = a => ask({ system: 'Answer with one word.', messages: [{ role: 'user', content: 'Say: ok' }], onText: () => {}, signal: AbortSignal.timeout(60000), as: a });
  if (a.provider === 'qwen' && a.base === PROVIDERS.qwen.base) try { await test(a); return a; } catch (e) { if (e.status !== 401 && e.status !== 403) throw e; const b = { ...a, base: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1' }; try { await test(b); return b; } catch { throw e; } }  // keys of the international site are refused in mainland China, and the other way round
  await test(a); return a;
}

async function sse(res, onData) {
  const rd = res.body.getReader(), dec = new TextDecoder(); let buf = '';
  for (;;) {
    const { done, value } = await rd.read(); if (done) break;
    buf += dec.decode(value, { stream: true }); let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (line.startsWith('data:')) { const d = line.slice(5).trim(); if (d && d !== '[DONE]') { let j; try { j = JSON.parse(d); } catch { continue; } onData(j); } }
    }
  }
}
async function fail(res) {
  let m = ''; try { const t = await res.text(); try { const j = JSON.parse(t); m = j.error?.message || j.message || (Array.isArray(j) && j[0]?.error?.message) || t; } catch { m = t; } } catch {}
  const e = new Error(m.slice(0, 300) || res.statusText); e.status = res.status; throw e;
}
// messages: [{role:'user'|'assistant', content:string}]; onText gets the whole text so far
export async function ask({ system, messages, onText, signal, as }) {
  const a = as || getAI(); let text = '';
  if (!as && sample || !a.key) {  // a hosted preview page cannot reach other services, so it answers through the viewer's account
    if (!sample) { const e = new Error('nokey'); e.nokey = true; throw e; }
    const first = { role: 'user', content: system + '\n\n----\n\n' + messages[0].content };
    const r = await sample([first, ...messages.slice(1)], { onText: x => onText(x.text), signal, modelTier: 'default', cache: false });
    onText(r.text); return { text: r.text, truncated: r.truncated };
  }
  const p = PROVIDERS[a.provider] || PROVIDERS.custom, model = a.model || p.model; let cut = false;
  if (a.provider === 'anthropic') {
    const res = await call(a, '/v1/messages', { method: 'POST', signal, body: JSON.stringify({ model, max_tokens: 16000, stream: true, system, messages }) });
    await sse(res, j => {
      if (j.type === 'content_block_delta' && j.delta?.type === 'text_delta') { text += j.delta.text; onText(text); }
      else if (j.type === 'message_delta') { if (j.delta?.stop_reason === 'refusal') { const e = new Error('refusal'); e.refusal = true; throw e; } cut = j.delta?.stop_reason === 'max_tokens'; }
      else if (j.type === 'error') throw new Error(j.error?.message || 'error');
    });
  } else {
    const res = await call(a, '/chat/completions', { method: 'POST', signal, body: JSON.stringify({ model, stream: true, messages: [{ role: 'system', content: system }, ...messages] }) });
    if (/application\/json/.test(res.headers.get('content-type') || '')) { const j = await res.json(); if (j.error) throw new Error(j.error.message || 'error'); text = j.choices?.[0]?.message?.content || ''; if (text) onText(text); }
    else await sse(res, j => { if (j.error) throw new Error(j.error.message || 'error'); const c = j.choices?.[0]; if (c?.delta?.content) { text += c.delta.content; onText(text); } if (c?.finish_reason === 'length') cut = true; });
  }
  if (!text.trim()) throw trouble('empty'); return { text, truncated: cut };
}
