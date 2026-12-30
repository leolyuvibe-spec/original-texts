// AI assistant. The key is typed by the reader, kept only in this browser's localStorage and sent only to the provider chosen here.
const KEY = 'bible-ai';
export const PROVIDERS = {
  anthropic: { name: 'Anthropic (Claude)', base: 'https://api.anthropic.com', model: 'claude-opus-5-6', key: 'https://platform.claude.com/' },
  openai: { name: 'OpenAI', base: 'https://api.openai.com/v1', model: '', key: 'https://platform.openai.com/api-keys' },
  gemini: { name: 'Google Gemini', base: 'https://generativelanguage.googleapis.com/v1beta/openai', model: '', key: 'https://aistudio.google.com/apikey' },
  deepseek: { name: 'DeepSeek', base: 'https://api.deepseek.com/v1', model: 'deepseek-chat', key: 'https://platform.deepseek.com/' },
  openrouter: { name: 'OpenRouter', base: 'https://openrouter.ai/api/v1', model: '', key: 'https://openrouter.ai/keys' },
  custom: { name: 'OpenAI-compatible', base: '', model: '', key: '' },
};
export function getAI() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
export function setAI(v) { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch {} }
let sample = null;
export const previewReady = (async () => { try { if (window.claude && claude.use) sample = await claude.use('sample'); } catch {} return !!sample; })();
export const hasPreview = () => !!sample;
export const inPreview = () => !!(window.claude && claude.use);
export function aiState() { const a = getAI(); return sample ? 'preview' : a.key ? 'own' : 'none'; }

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
export async function ask({ system, messages, onText, signal }) {
  const a = getAI(); let text = '';
  if (sample || !a.key) {  // a hosted preview page cannot reach other services, so it answers through the viewer's account
    if (!sample) { const e = new Error('nokey'); e.nokey = true; throw e; }
    const first = { role: 'user', content: system + '\n\n----\n\n' + messages[0].content };
    const r = await sample([first, ...messages.slice(1)], { onText: x => onText(x.text), signal, modelTier: 'default', cache: false });
    onText(r.text); return { text: r.text, truncated: r.truncated };
  }
  const p = PROVIDERS[a.provider] || PROVIDERS.custom, base = (a.base || p.base).replace(/\/+$/, ''), model = a.model || p.model; let cut = false;
  if (a.provider === 'anthropic') {
    const res = await fetch(base + '/v1/messages', {
      method: 'POST', signal,
      headers: { 'content-type': 'application/json', 'x-api-key': a.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model, max_tokens: 16000, stream: true, system, messages }),
    });
    if (!res.ok) await fail(res);
    await sse(res, j => {
      if (j.type === 'content_block_delta' && j.delta?.type === 'text_delta') { text += j.delta.text; onText(text); }
      else if (j.type === 'message_delta') { if (j.delta?.stop_reason === 'refusal') { const e = new Error('refusal'); e.refusal = true; throw e; } cut = j.delta?.stop_reason === 'max_tokens'; }
      else if (j.type === 'error') throw new Error(j.error?.message || 'error');
    });
  } else {
    const res = await fetch(base + '/chat/completions', {
      method: 'POST', signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + a.key },
      body: JSON.stringify({ model, stream: true, messages: [{ role: 'system', content: system }, ...messages] }),
    });
    if (!res.ok) await fail(res);
    await sse(res, j => { if (j.error) throw new Error(j.error.message || 'error'); const c = j.choices?.[0]; if (c?.delta?.content) { text += c.delta.content; onText(text); } if (c?.finish_reason === 'length') cut = true; });
  }
  return { text, truncated: cut };
}
