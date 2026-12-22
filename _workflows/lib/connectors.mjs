// =============================================================================
// connectors.mjs — Bộ nối API CHÍNH THỨC bằng khóa của người dùng (kế hoạch, giai đoạn 5)
//
// Ba nhà cung cấp văn bản + công cụ: gemini (Google AI Studio), openai (Responses API),
// anthropic (Messages API); thêm elevenlabs (giọng) cho nút "Kiểm tra kết nối".
// Gọi bằng fetch thuần (không thư viện ngoài) để lõi chạy được mà không cần npm install.
//
// Mỗi nhà cung cấp có:
//   listModels(key)                              — miễn phí, dùng cho nút "Kiểm tra" + chọn model
//   runAgent({key, model, system, prompt, tools, exec, webSearch, maxTurns, log})
//        vòng lặp gọi công cụ: model gọi tool → exec(name, args) → trả kết quả … đến khi xong
//   generateImage({key, model, prompt, refs})   — chỉ gemini, openai
//
// Lỗi ném ra là ConnectorError {kind: 'quota'|'auth'|'network'|'refusal'|'bad_request'|'server', status}.
// Đổi địa chỉ máy chủ để thử nghiệm: STUDIO_API_BASE_GEMINI / _OPENAI / _ANTHROPIC / _ELEVENLABS.
// =============================================================================

export class ConnectorError extends Error {
  constructor(kind, message, status = null) { super(message); this.kind = kind; this.status = status; }
}

const BASE = {
  gemini: process.env.STUDIO_API_BASE_GEMINI || 'https://generativelanguage.googleapis.com',
  openai: process.env.STUDIO_API_BASE_OPENAI || 'https://api.openai.com',
  anthropic: process.env.STUDIO_API_BASE_ANTHROPIC || 'https://api.anthropic.com',
  elevenlabs: process.env.STUDIO_API_BASE_ELEVENLABS || 'https://api.elevenlabs.io',
};
export const PROVIDERS = {
  gemini: { name: 'Google Gemini API', key: 'GEMINI_API_KEY', image: true, webSearch: true },
  openai: { name: 'OpenAI API', key: 'OPENAI_API_KEY', image: true, webSearch: true },
  anthropic: { name: 'Anthropic API (Claude)', key: 'ANTHROPIC_API_KEY', image: false, webSearch: true, defaultModel: 'claude-opus-5-5' },
  elevenlabs: { name: 'ElevenLabs', key: 'ELEVENLABS_API_KEY', image: false, webSearch: false, textless: true },
};
const ANTHROPIC_VERSION = '2026-10-21';

async function call(provider, method, url, { headers = {}, body, timeoutMs = 600000 } = {}) {
  let res;
  try {
    res = await fetch(BASE[provider] + url, {
      method,
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    throw new ConnectorError('network', `Không kết nối được ${PROVIDERS[provider].name}: ${e.message}`);
  }
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* không phải JSON */ }
  if (!res.ok) {
    const msg = json?.error?.message || json?.detail?.message || (typeof json?.detail === 'string' ? json.detail : '') || text.slice(0, 300);
    const kind = res.status === 429 ? 'quota' : res.status === 401 || res.status === 403 ? 'auth' : res.status === 400 || res.status === 404 || res.status === 422 ? 'bad_request' : 'server';
    throw new ConnectorError(kind, `${PROVIDERS[provider].name} trả lỗi ${res.status}: ${msg}`, res.status);
  }
  return json;
}

const hdr = {
  gemini: (k) => ({ 'x-goog-api-key': k }),
  openai: (k) => ({ authorization: `Bearer ${k}` }),
  anthropic: (k) => ({ 'x-api-key': k, 'anthropic-version': ANTHROPIC_VERSION }),
  elevenlabs: (k) => ({ 'xi-api-key': k }),
};

// ------------------------------------------------------------- danh sách model ---
export async function listModels(provider, key) {
  switch (provider) {
    case 'gemini': {
      const out = [];
      let token = '';
      do {
        const j = await call('gemini', 'GET', `/v1beta/models?pageSize=200${token ? `&pageToken=${encodeURIComponent(token)}` : ''}`, { headers: hdr.gemini(key) });
        for (const m of j.models ?? []) if ((m.supportedGenerationMethods ?? []).includes('generateContent')) out.push({ id: m.name.replace(/^models\//, ''), name: m.displayName ?? m.name, image: /image/i.test(m.name) });
        token = j.nextPageToken ?? '';
      } while (token);
      return out;
    }
    case 'openai': {
      const j = await call('openai', 'GET', '/v1/models', { headers: hdr.openai(key) });
      return (j.data ?? []).map((m) => ({ id: m.id, name: m.id, image: /image|dall-e/i.test(m.id) })).sort((a, b) => a.id.localeCompare(b.id));
    }
    case 'anthropic': {
      const out = [];
      let after = '';
      for (let i = 0; i < 10; i++) {
        const j = await call('anthropic', 'GET', `/v1/models?limit=100${after ? `&after_id=${encodeURIComponent(after)}` : ''}`, { headers: hdr.anthropic(key) });
        for (const m of j.data ?? []) out.push({ id: m.id, name: m.display_name ?? m.id, image: false });
        if (!j.has_more) break;
        after = j.last_id;
      }
      return out;
    }
    case 'elevenlabs': {
      const j = await call('elevenlabs', 'GET', '/v1/models', { headers: hdr.elevenlabs(key) });
      return (Array.isArray(j) ? j : []).map((m) => ({ id: m.model_id, name: m.name ?? m.model_id, image: false }));
    }
    default: throw new ConnectorError('bad_request', `Không biết nhà cung cấp "${provider}"`);
  }
}

// ------------------------------------------------------------ vòng lặp agent ---
// tools: [{name, description, parameters (JSON Schema)}] · exec(name, args) → Promise<string> (ném lỗi = báo lỗi cho model)
async function runTool(exec, name, args, log) {
  try {
    const r = await exec(name, args ?? {});
    log?.(`  ↳ ${name} ${summarize(args)} → ok`);
    return { ok: true, text: String(r) };
  } catch (e) {
    log?.(`  ↳ ${name} ${summarize(args)} → LỖI: ${e.message}`);
    return { ok: false, text: `LỖI: ${e.message}` };
  }
}
const summarize = (a) => { const s = JSON.stringify(a ?? {}); return s.length > 140 ? s.slice(0, 140) + '…' : s; };

async function runAnthropic({ key, model, system, prompt, tools, exec, webSearch, maxTurns = 40, log, effort = 'high' }) {
  const toolDefs = tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters }));
  if (webSearch) toolDefs.push({ type: 'web_search_20260209', name: 'web_search', max_uses: 20 });
  const messages = [{ role: 'user', content: prompt }];
  const usage = { input: 0, output: 0 };
  let pauses = 0;
  for (let turn = 1; turn <= maxTurns; turn++) {
    const body = { model, max_tokens: 16000, system, messages, tools: toolDefs, output_config: { effort } };
    // Model từ chối vì bộ lọc an toàn → máy chủ tự chuyển sang model dự phòng phù hợp
    if (/^claude-(opus-5|sonnet-5-5|fable-5)/.test(model)) body.fallbacks = 'default';
    const j = await call('anthropic', 'POST', '/v1/messages', { headers: { ...hdr.anthropic(key), ...(body.fallbacks ? { 'anthropic-beta': 'server-side-fallback-2026-07-01' } : {}) }, body });
    usage.input += j.usage?.input_tokens ?? 0; usage.output += j.usage?.output_tokens ?? 0;
    if (j.stop_reason === 'refusal') throw new ConnectorError('refusal', `Model từ chối yêu cầu (${j.stop_details?.category ?? 'không rõ'}): ${j.stop_details?.explanation ?? ''}`);
    messages.push({ role: 'assistant', content: j.content }); // giữ nguyên mọi khối (kể cả thinking, server_tool_use)
    const text = (j.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('\n');
    if (j.stop_reason === 'pause_turn') { if (++pauses > 5) throw new ConnectorError('server', 'Tìm web tạm dừng quá nhiều lần'); continue; }
    const calls = (j.content ?? []).filter((b) => b.type === 'tool_use');
    if (j.stop_reason !== 'tool_use' || !calls.length) return { text, turns: turn, usage, stop: j.stop_reason };
    const results = [];
    for (const c of calls) {
      const r = await runTool(exec, c.name, c.input, log);
      results.push({ type: 'tool_result', tool_use_id: c.id, content: r.text, ...(r.ok ? {} : { is_error: true }) });
    }
    messages.push({ role: 'user', content: results }); // mọi kết quả trong MỘT tin nhắn
  }
  throw new ConnectorError('server', `Quá ${maxTurns} lượt mà model chưa xong`);
}

async function runGemini({ key, model, system, prompt, tools, exec, webSearch, maxTurns = 40, log }) {
  const toolDefs = [{ functionDeclarations: tools.map((t) => ({ name: t.name, description: t.description, parameters: t.parameters })) }];
  if (webSearch) toolDefs.push({ googleSearch: {} });
  const contents = [{ role: 'user', parts: [{ text: prompt }] }];
  const usage = { input: 0, output: 0 };
  for (let turn = 1; turn <= maxTurns; turn++) {
    const j = await call('gemini', 'POST', `/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      headers: hdr.gemini(key),
      body: { systemInstruction: { parts: [{ text: system }] }, contents, tools: toolDefs, generationConfig: { maxOutputTokens: 32768 } },
    });
    usage.input += j.usageMetadata?.promptTokenCount ?? 0; usage.output += j.usageMetadata?.candidatesTokenCount ?? 0;
    const cand = j.candidates?.[0];
    if (!cand?.content) {
      const why = j.promptFeedback?.blockReason || cand?.finishReason || 'không có nội dung';
      throw new ConnectorError(/SAFETY|BLOCK|PROHIBITED/i.test(why) ? 'refusal' : 'server', `Gemini không trả nội dung (${why})`);
    }
    contents.push(cand.content); // giữ nguyên các phần (kể cả thoughtSignature)
    const parts = cand.content.parts ?? [];
    const text = parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('\n');
    const calls = parts.filter((p) => p.functionCall);
    if (!calls.length) return { text, turns: turn, usage, stop: cand.finishReason };
    const resp = [];
    for (const p of calls) {
      const r = await runTool(exec, p.functionCall.name, p.functionCall.args, log);
      resp.push({ functionResponse: { name: p.functionCall.name, ...(p.functionCall.id ? { id: p.functionCall.id } : {}), response: r.ok ? { result: r.text } : { error: r.text } } });
    }
    contents.push({ role: 'user', parts: resp });
  }
  throw new ConnectorError('server', `Quá ${maxTurns} lượt mà model chưa xong`);
}

async function runOpenAI({ key, model, system, prompt, tools, exec, webSearch, maxTurns = 40, log }) {
  const toolDefs = tools.map((t) => ({ type: 'function', name: t.name, description: t.description, parameters: t.parameters }));
  if (webSearch) toolDefs.push({ type: 'web_search' });
  const usage = { input: 0, output: 0 };
  let prev = null;
  let input = [{ role: 'user', content: prompt }];
  for (let turn = 1; turn <= maxTurns; turn++) {
    const j = await call('openai', 'POST', '/v1/responses', {
      headers: hdr.openai(key),
      body: { model, instructions: system, input, tools: toolDefs, max_output_tokens: 32768, ...(prev ? { previous_response_id: prev } : {}) },
    });
    usage.input += j.usage?.input_tokens ?? 0; usage.output += j.usage?.output_tokens ?? 0;
    if (j.status === 'failed') throw new ConnectorError('server', `OpenAI: ${j.error?.message ?? 'thất bại'}`);
    prev = j.id;
    const out = j.output ?? [];
    const text = out.filter((o) => o.type === 'message').flatMap((o) => o.content ?? []).filter((c) => c.type === 'output_text').map((c) => c.text).join('\n');
    const refusal = out.filter((o) => o.type === 'message').flatMap((o) => o.content ?? []).find((c) => c.type === 'refusal');
    if (refusal) throw new ConnectorError('refusal', `Model từ chối: ${refusal.refusal}`);
    const calls = out.filter((o) => o.type === 'function_call');
    if (!calls.length) return { text, turns: turn, usage, stop: j.status };
    input = [];
    for (const c of calls) {
      let args = {};
      try { args = JSON.parse(c.arguments || '{}'); } catch { args = {}; }
      const r = await runTool(exec, c.name, args, log);
      input.push({ type: 'function_call_output', call_id: c.call_id, output: r.text });
    }
  }
  throw new ConnectorError('server', `Quá ${maxTurns} lượt mà model chưa xong`);
}

export function runAgent(provider, opts) {
  if (provider === 'anthropic') return runAnthropic(opts);
  if (provider === 'gemini') return runGemini(opts);
  if (provider === 'openai') return runOpenAI(opts);
  throw new ConnectorError('bad_request', `Nhà cung cấp "${provider}" không chạy được tác vụ văn bản`);
}

// ------------------------------------------------------------------ tạo ảnh ---
// refs: [{mime, data(base64)}] · trả {mime, data(base64)}
export async function generateImage(provider, { key, model, prompt, refs = [], size }) {
  if (provider === 'gemini') {
    const parts = [{ text: prompt }, ...refs.map((r) => ({ inlineData: { mimeType: r.mime, data: r.data } }))];
    const j = await call('gemini', 'POST', `/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      headers: hdr.gemini(key),
      body: { contents: [{ role: 'user', parts }], generationConfig: { responseModalities: ['IMAGE', 'TEXT'] } },
    });
    const img = (j.candidates?.[0]?.content?.parts ?? []).find((p) => p.inlineData?.data);
    if (!img) throw new ConnectorError('refusal', `Gemini không trả ảnh (${j.candidates?.[0]?.finishReason ?? j.promptFeedback?.blockReason ?? 'không rõ'})`);
    return { mime: img.inlineData.mimeType || 'image/png', data: img.inlineData.data };
  }
  if (provider === 'openai') {
    // Ảnh tham chiếu cần /v1/images/edits (multipart) — bản dùng thử chỉ tạo mới; prompt phải tự mô tả đủ phong cách
    const j = await call('openai', 'POST', '/v1/images/generations', { headers: hdr.openai(key), body: { model, prompt, n: 1, ...(size ? { size } : {}) } });
    const d = j.data?.[0];
    if (!d?.b64_json) throw new ConnectorError('server', 'OpenAI không trả ảnh dạng base64');
    return { mime: 'image/png', data: d.b64_json };
  }
  throw new ConnectorError('bad_request', `${PROVIDERS[provider]?.name ?? provider} không tạo ảnh`);
}
