// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// AI connections: the AI model, the draft model and the translation model (profile, custom OpenAI-compatible API, Vertex).

import { ctx, globalSettings, saveGlobal } from './core.js';
import { mdInline } from './reader.js';
import { esc } from './util.js';

// 화면 켜짐 유지 (src/awake.js sets the hook in the browser; the tests have none)
const keepAwake = fn => (typeof globalThis.naKeepAwake === 'function' ? globalThis.naKeepAwake(fn) : fn());

// ---- own connections: an OpenAI-compatible URL, or Vertex AI with a service account.
// 'ai' is the AI 기능 model (mode 'st' = SillyTavern's connection or a profile); 'tr' is the translation model (mode 'same' = follow 'ai').

export function connSettings(which) {
    const g = globalSettings();
    const k = which === 'tr' ? 'tr' : which === 'dr' ? 'draftConn' : 'aiConn';
    g[k] ||= {};
    const t = g[k];
    t.mode ??= which === 'ai' ? 'st' : 'same';
    t.url ??= ''; t.key ??= ''; t.model ??= '';
    t.fmt ??= '';    // custom API wire format: '' = guess from the address, 'openai', 'anthropic'
    t.effort ??= ''; // thinking effort the user fixed for this connection: '' = whatever the job asks for
    t.vxLocation ??= ''; t.vxModel ??= 'gemini-2.5-flash';
    // mode 'source': any chat-completion source SillyTavern has, with SillyTavern's own keys and settings for it
    t.source ??= ''; t.stModel ??= '';
    delete t.vxJson; // keys now live in SillyTavern only
    // the old default was us-central1; move untouched settings to global once
    if (!t.vxLocV2) { if (t.vxLocation === 'us-central1') t.vxLocation = 'global'; t.vxLocV2 = true; }
    return t;
}
export const trSettings = () => connSettings('tr');

// a custom API speaks OpenAI's chat/completions unless it is Anthropic's own Messages API
// a thinking level in SillyTavern's own words (auto · min · low · medium · high · max): none (off) is its lowest, xhigh its highest
const stEffort = e => ({ '': 'auto', none: 'min', xhigh: 'max' }[String(e || '')] ?? String(e));
export const apiFormat = t => t.fmt === 'anthropic' || t.fmt === 'openai' ? t.fmt : /anthropic\.com/i.test(String(t.url || '')) ? 'anthropic' : 'openai';

// effort: 'low' | 'medium' | 'high' — how hard a thinking model may think. The connection's own setting wins over the job's.
// Sent as output_config.effort (Anthropic format) or reasoning_effort (OpenAI format, and Vertex through SillyTavern).
// force: the job's effort wins over the connection's, '' then meaning the model's own (compression asks for its own level;
// the phone's jobs keep theirs whatever the connection says)
// 강제 시작 (1.0.83): an instruction that asks for a plan in a <thinking> block at the top of the answer gets the block
// opened for it, as an assistant turn the model carries on from. A model asked in words alone skipped the plan.
// An API that will not take an answer started for it (400) is asked plainly from then on, and remembered.
const PLAN_OPEN = /inside <thinking>…<\/thinking> at the very top of your answer/;
export async function callConn(t, system, prompt, maxTokens, effort = '', force = false, keepSystem = false) {
    const text = `${system || ''}\n${turnsOf(prompt).map(x => x.content).join('\n')}`;
    if (PLAN_OPEN.test(text) && !t.noPrefill) {
        let out = '', err = null;
        try { out = String(await callConnOnce(t, system, [...turnsOf(prompt), { role: 'assistant', content: '<thinking>' }], maxTokens, effort, force, keepSystem) || ''); }
        catch (e) { err = e; }
        if (!err && out.trim()) {
            // the block is closed and taken out as usual; a model that started over with its own block is not given two
            const raw = /^\s*<thinking>/i.test(out) ? out : `<thinking>\n${out}`;
            let got = stripThink(raw);
            // the sections written inside the block (it was closed after them): they are kept, from the first heading on (1.0.84)
            if (!got || /^<thinking>/i.test(got)) { const body = raw.replace(/<\/?thinking>/gi, ''), at = body.search(/^#{1,2} /m); got = at >= 0 ? body.slice(at).trim() : ''; }
            if (got) return got;
        }
        // any error (APIs word a refusal in many ways: "400", "Bad Request" under a 200, …), an empty answer, or a plan with
        // no sections after it: this model is asked plainly from now on. A real fault shows again on the plain request (1.0.85)
        if (err) console.warn('[narrative-archive] started answer refused, asking plainly', err);
        t.noPrefill = true; saveGlobal();
    }
    return stripThink(await callConnOnce(t, system, prompt, maxTokens, effort, force, keepSystem));
}
async function callConnOnce(t, system, prompt, maxTokens, effort = '', force = false, keepSystem = false) {
    const e = force ? effort : (t.effort || effort);
    if (t.mode === 'vertex') return callVertex(t, system, prompt, maxTokens, e);
    if (t.mode === 'source') return callStSource(t, system, prompt, maxTokens, e);
    // the instructions go at the top of the first message instead of the system part: some relays drop the system part
    // without a word, and the model then answers the bare request (a digest taken for "write the next section").
    // keepSystem: 규칙은 시스템 메시지로 is on, so the user asked for the real system part
    if (system && !keepSystem) {
        const turns = turnsOf(prompt);
        if (turns.length) { turns[0] = { ...turns[0], content: `[INSTRUCTIONS]\n${system}\n[/INSTRUCTIONS]\n\n${turns[0].content}` }; prompt = turns; system = ''; }
    }
    // (the levels SillyTavern names — auto · min · low · medium · high · max — in each API's own words)
    const own = apiFormat(t) === 'anthropic' ? ({ auto: '', none: '', min: 'low' }[e] ?? e) : ({ auto: '', none: '', min: 'minimal' }[e] ?? e);
    return apiFormat(t) === 'anthropic' ? callAnthropic(t, system, prompt, maxTokens, own) : callOpenAICompat(t, system, prompt, maxTokens, own);
}

// prompt: one user message, or a whole conversation [{ role: 'user' | 'assistant', content }] (압축 작업실).
// Two turns of the same role in a row (a request that failed and was sent again) are joined, since the APIs want them to alternate.
export function turnsOf(prompt) {
    if (!Array.isArray(prompt)) return [{ role: 'user', content: String(prompt ?? '') }];
    const out = [];
    for (const t of prompt) {
        const role = t.role === 'assistant' ? 'assistant' : 'user', content = String(t.content ?? '');
        if (!content.trim()) continue;
        if (out.length && out[out.length - 1].role === role) out[out.length - 1].content += `\n\n${content}`;
        else out.push({ role, content });
    }
    while (out.length && out[0].role !== 'user') out.shift();
    return out;
}

// --- Anthropic Messages API, straight from the browser. Thinking on Claude Opus 5.5 can't be switched off;
// effort is the only lever, and thinking tokens are billed as output, so a low effort is what keeps a draft cheap.
export function anthropicBase(raw) {
    const u = String(raw || '').trim().replace(/\/+$/, '').replace(/\/messages$/, '').replace(/\/v1$/, '');
    return u || 'https://api.anthropic.com';
}
const isAnthropicHost = t => { try { return /(^|\.)anthropic\.com$/i.test(new URL(anthropicBase(t.url)).hostname); } catch { return false; } };

// Anthropic itself needs x-api-key and the browser-access header. A relay (new-api / one-api style) usually takes the key
// as a bearer token too; 'lean' drops the extra headers for a relay whose CORS check only lets the common ones through
function anthropicHeaders(t, lean = false) {
    const h = { 'Content-Type': 'application/json' };
    if (isAnthropicHost(t)) h['anthropic-dangerous-direct-browser-access'] = 'true';
    if (!lean) h['anthropic-version'] = '2023-06-01';
    if (t.key) {
        if (!lean || isAnthropicHost(t)) h['x-api-key'] = t.key;
        if (!isAnthropicHost(t)) h.Authorization = `Bearer ${t.key}`;
    }
    return h;
}

// a fetch that a relay's CORS check refused is tried once more with the lean headers, and that is remembered
async function anthropicFetch(t, url, init = {}) {
    if (!t.leanHeaders) {
        try { return await fetch(url, { ...init, headers: anthropicHeaders(t) }); }
        catch (e) { if (isAnthropicHost(t)) throw e; }
    }
    const r = await fetch(url, { ...init, headers: anthropicHeaders(t, true) });
    if (!t.leanHeaders) { t.leanHeaders = true; saveGlobal(); }
    return r;
}

export async function callAnthropic(t, system, prompt, maxTokens, effort = '') {
    if (!t.model) throw new Error('모델 이름을 입력하세요.');
    const endpoint = `${anthropicBase(t.url)}/v1/messages`;
    const send = withEffort => anthropicFetch(t, endpoint, { method: 'POST', body: JSON.stringify({
        model: t.model, max_tokens: maxTokens,
        ...(system ? { system } : {}),
        messages: turnsOf(prompt),
        ...(withEffort ? { output_config: { effort } } : {}),
    }) });
    let r;
    try {
        const tryEffort = !!effort && !t.noEffort;
        r = await send(tryEffort);
        // an older model without effort gets the plain request, and is remembered
        if (tryEffort && r.status === 400 && /effort|output_config/i.test(await r.clone().text())) { t.noEffort = true; saveGlobal(); r = await send(false); }
    } catch (e) {
        throw new Error(`주소에 연결할 수 없습니다. 주소와 Anthropic 형식(/v1/messages) 지원 여부를 확인하세요 (${e.message || e})`);
    }
    const body = await r.text();
    if (r.status === 401 || r.status === 403) throw new Error(`키가 올바르지 않거나 권한이 없습니다 (${r.status})`);
    if (r.status === 404 || r.status === 405) throw new Error(`이 주소는 Anthropic 형식(/v1/messages)을 지원하지 않습니다 (${r.status}). 형식을 OpenAI 호환으로 바꾸세요.`);
    if (!r.ok) throw new Error(`API 오류 ${r.status}: ${body.slice(0, 200)}`);
    let j; try { j = JSON.parse(body); } catch { throw new Error('API 응답을 읽을 수 없습니다. Anthropic 형식을 지원하는 주소인지 확인하세요.'); }
    const out = (Array.isArray(j?.content) ? j.content : []).filter(b => b?.type === 'text').map(b => b.text || '').join('');
    if (j?.stop_reason === 'refusal') throw new Error('모델이 요청을 거절했습니다.');
    if (!out.trim() && j?.stop_reason === 'max_tokens') throw new Error(`최대 토큰(${maxTokens})을 추론에 모두 사용해 빈 응답이 반환되었습니다. 추론 강도를 낮추거나 최대 토큰을 늘리세요.`);
    if (j?.usage) console.info('[narrative-archive] tokens', t.model, `in ${j.usage.input_tokens} · out ${j.usage.output_tokens}`, effort ? `· effort ${effort}` : '');
    return out;
}

// accepts ".../v1" or a full ".../chat/completions"
export function chatCompletionsUrl(raw) {
    const u = String(raw || '').trim().replace(/\/+$/, '');
    if (!u) return '';
    return /\/chat\/completions$/.test(u) ? u : `${u}/chat/completions`;
}

// the model list next to it: ".../v1" or ".../chat/completions" → ".../v1/models"
export function modelsUrl(raw) {
    const u = String(raw || '').trim().replace(/\/+$/, '').replace(/\/chat\/completions$/, '');
    return u ? `${u}/models` : '';
}

// asks an OpenAI-compatible API which models it has (GET /models): sorted ids
export async function listModels(t) {
    const { url, key } = t;
    if (apiFormat(t) === 'anthropic') {
        let r;
        try { r = await anthropicFetch(t, `${anthropicBase(url)}/v1/models?limit=100`); }
        catch (e) { throw new Error(`주소에 연결할 수 없습니다 (${e.message || e})`); }
        const body = await r.text();
        if (r.status === 401 || r.status === 403) throw new Error(`키가 올바르지 않거나 권한이 없습니다 (${r.status})`);
        if (!r.ok) throw new Error(`API 오류 ${r.status}: ${body.slice(0, 200)}`);
        const ids = [...new Set((JSON.parse(body)?.data || []).map(x => x?.id).filter(Boolean))].sort();
        if (!ids.length) throw new Error('모델 목록이 비어 있습니다.');
        return ids;
    }
    const endpoint = modelsUrl(url);
    if (!endpoint) throw new Error('주소를 입력하세요.');
    const headers = {};
    if (key) headers.Authorization = `Bearer ${key}`;
    let r;
    try { r = await fetch(endpoint, { headers }); }
    catch (e) { throw new Error(`주소에 연결할 수 없습니다. 주소와 CORS 지원 여부를 확인하세요 (${e.message || e})`); }
    const body = await r.text();
    if (r.status === 401 || r.status === 403) throw new Error(`키가 올바르지 않거나 권한이 없습니다 (${r.status})`);
    if (!r.ok) throw new Error(`API 오류 ${r.status}: ${body.slice(0, 200)}`);
    let j; try { j = JSON.parse(body); } catch { throw new Error('모델 목록을 읽을 수 없습니다. 주소가 .../v1로 끝나는지 확인하세요.'); }
    const arr = Array.isArray(j) ? j : Array.isArray(j?.data) ? j.data : Array.isArray(j?.models) ? j.models : [];
    const ids = [...new Set(arr.map(x => typeof x === 'string' ? x : x?.id || x?.name).filter(Boolean).map(String))].sort((a, b) => a.localeCompare(b));
    if (!ids.length) throw new Error('모델 목록이 비어 있습니다.');
    return ids;
}

export async function callOpenAICompat(t, system, prompt, maxTokens, effort = '') {
    const { url, key, model } = t;
    const endpoint = chatCompletionsUrl(url);
    if (!endpoint || !model) throw new Error('사용자 지정 API의 URL과 모델 이름을 입력하세요.');
    const headers = { 'Content-Type': 'application/json' };
    if (key) headers.Authorization = `Bearer ${key}`;
    let r;
    try {
        const send = withEffort => fetch(endpoint, { method: 'POST', headers, body: JSON.stringify({
            model, max_tokens: maxTokens, temperature: 0.3, stream: false,
            ...(withEffort ? { reasoning_effort: effort } : {}),
            messages: [...(system ? [{ role: 'system', content: system }] : []), ...turnsOf(prompt)],
        }) });
        // thinking models (Opus 5.5 can't switch thinking off) spend the answer limit thinking; a lower effort keeps short jobs short.
        // An API that doesn't take reasoning_effort (or this temperature with it) gets the plain request, and is remembered
        const tryEffort = !!effort && !t.noEffort;
        r = await send(tryEffort);
        if (tryEffort && r.status === 400) {
            const msg = await r.clone().text();
            if (/reasoning|effort|temperature|unknown|unrecognized|not supported|extra/i.test(msg)) { t.noEffort = true; saveGlobal(); r = await send(false); }
        }
    } catch (e) {
        throw new Error(`주소에 연결할 수 없습니다. CORS를 지원하지 않는 API일 수 있습니다 (${e.message || e})`);
    }
    const body = await r.text();
    if (!r.ok) throw new Error(`API 오류 ${r.status}: ${body.slice(0, 200)}`);
    let j; try { j = JSON.parse(body); } catch { throw new Error('API 응답을 읽을 수 없습니다.'); }
    const msg = j?.choices?.[0]?.message;
    const out = typeof msg?.content === 'string' ? msg.content
        : Array.isArray(msg?.content) ? msg.content.map(p => p?.text || '').join('') : (j?.choices?.[0]?.text || '');
    // say why an answer is empty: a length cut usually means the model spent the limit thinking
    const why = j?.choices?.[0]?.finish_reason;
    if (!String(out).trim() && why === 'length') throw new Error(`최대 토큰(${maxTokens})에 도달해 빈 응답이 반환되었습니다. 최대 토큰을 늘리세요.`);
    if (!String(out).trim() && why && why !== 'stop') throw new Error(`모델이 빈 응답을 반환했습니다 (종료 이유: ${why})`);
    return out;
}

// --- Vertex AI through SillyTavern's own server, with the service account JSON saved in SillyTavern
// (API 연결 → Vertex AI → 서비스 계정). The key never reaches the browser; the server signs and calls Google.

// the Vertex models SillyTavern lists in its own model picker
export function vxModelList() {
    const ids = [...document.querySelectorAll('#model_vertexai_select option')].map(o => o.value).filter(Boolean);
    return [...new Set(ids)];
}
export const vxRegion = t => String(t.vxLocation || '').trim() || ctx().chatCompletionSettings?.vertexai_region || 'global';

// a model that a region does not carry answers 404 "Publisher model … not found": try the other usual regions once,
// and keep the one that worked
export async function callVertex(t, system, prompt, maxTokens, effort = '') {
    const first = vxRegion(t);
    const others = ['global', 'us-central1', 'us-east5', 'europe-west4'].filter(x => x !== first);
    try { return await callVertexAt(t, first, system, prompt, maxTokens, effort); }
    catch (e) {
        if (!/Vertex 오류 404/.test(String(e?.message))) throw e;
        for (const loc of others) {
            try {
                const out = await callVertexAt(t, loc, system, prompt, maxTokens, effort);
                t.vxLocation = loc; saveGlobal();
                toastr.info(`Vertex 지역 ${first}에 이 모델이 없어서 ${loc}로 바꿨어요`, '서사 아카이브');
                return out;
            } catch (e2) { if (!/Vertex 오류 404/.test(String(e2?.message))) throw e2; }
        }
        throw e;
    }
}
async function callVertexAt(t, loc, system, prompt, maxTokens, job = '') {
    const model = String(t.vxModel || '').trim();
    if (!model) throw new Error('Vertex 모델을 선택하세요.');
    // callConn already chose between the connection's setting and the job's; nothing chosen: the model decides
    // (none · min · xhigh · max go too, in SillyTavern's words — stEffort: before, only low · medium · high did and the rest fell to auto,
    //  so Off and the top levels never reached a Vertex model)
    const effort = ['none', 'min', 'low', 'medium', 'high', 'xhigh', 'max'].find(x => x === job) || 'auto';
    const r = await fetch('/api/backends/chat-completions/generate', {
        method: 'POST',
        headers: ctx().getRequestHeaders(),
        body: JSON.stringify({
            chat_completion_source: 'vertexai', vertexai_auth_mode: ctx().chatCompletionSettings?.vertexai_auth_mode || 'full', vertexai_express_project_id: ctx().chatCompletionSettings?.vertexai_express_project_id, vertexai_region: loc, model,
            messages: [...(system ? [{ role: 'system', content: system }] : []), ...turnsOf(prompt)],
            use_sysprompt: true, max_tokens: maxTokens, temperature: 0.3, stream: false,
            reasoning_effort: stEffort(effort), include_reasoning: false,
        }),
    });
    const body = await r.text();
    let j = null;
    try { j = JSON.parse(body); } catch { /* not JSON */ }
    const msg = j?.error?.message || j?.message || (typeof j?.error === 'string' ? j.error : '') || body.slice(0, 200);
    if (!r.ok || j?.error) {
        if (/service account|Service Account/i.test(msg)) throw new Error('실리에 Vertex 서비스 계정 JSON이 없습니다. API 연결 → Chat Completion → Google Vertex AI에서 서비스 계정을 넣으세요.');
        if (/404|NOT_FOUND|not found/i.test(msg)) throw new Error(`Vertex 오류 404: ${msg.slice(0, 160)}`);
        if (/blocked|SAFETY|PROHIBITED|RECITATION|candidate/i.test(msg)) throw new Error(`Vertex가 응답을 차단했습니다 (${msg.slice(0, 120)})`);
        throw new Error(`Vertex 오류 ${r.status}${msg && msg !== 'true' ? `: ${msg.slice(0, 200)}` : ' · 실리 서버 창에 자세한 내용이 있어요'}`);
    }
    return String(j?.choices?.[0]?.message?.content || '');
}

// --- Any chat-completion source SillyTavern has (OpenAI, Claude, OpenRouter, Google AI Studio, DeepSeek, …), through
// SillyTavern's own server with the key and the settings SillyTavern holds for that source. Nothing is asked again here:
// the request is built by SillyTavern's own createGenerationParameters (its proxy, custom URL, Azure, Vertex and
// provider fields as they are set there), and only what this request decides is put over it.

// the sources SillyTavern lists in its own API picker → [{ id, name }]
export function stSourceList() {
    return [...document.querySelectorAll('#chat_completion_source option')].map(o => ({ id: o.value, name: String(o.textContent || o.value).trim() })).filter(x => x.id);
}
export const stSourceName = id => stSourceList().find(x => x.id === id)?.name || String(id || '');
// what SillyTavern's own status call sends for a source (openai.js getStatusOpen)
function stStatusBody(source, o) {
    const data = { reverse_proxy: o.reverse_proxy, proxy_password: o.proxy_password, chat_completion_source: source };
    if (source === 'custom') { data.custom_url = o.custom_url; data.custom_include_headers = o.custom_include_headers; }
    if (source === 'azure_openai') { data.azure_base_url = o.azure_base_url; data.azure_deployment_name = o.azure_deployment_name; data.azure_api_version = o.azure_api_version; }
    if (source === 'siliconflow') data.siliconflow_endpoint = o.siliconflow_endpoint;
    if (source === 'minimax') data.minimax_endpoint = o.minimax_endpoint;
    if (source === 'workers_ai') data.workers_ai_account_id = o.workers_ai_account_id;
    if (source === 'pollinations') data.pollinations_endpoint = o.pollinations_endpoint;
    return data;
}
// the models of a source → [{ id, name }]: asked from the provider through SillyTavern (its /status call); a source that
// has no list call (Claude, Vertex, …) gives the models SillyTavern lists in its own picker for it
const ST_SELECT = { makersuite: 'google' };
export async function stSourceModels(source) {
    const src = String(source || '');
    if (!src) throw new Error('연결 종류를 선택하세요.');
    const fromPage = () => [...document.querySelectorAll(`#model_${ST_SELECT[src] || src}_select option`)].map(o => ({ id: o.value, name: String(o.textContent || o.value).trim() })).filter(x => x.id);
    const noList = ['claude', 'ai21', 'vertexai', 'perplexity', 'zai', 'minimax'];
    let rows = [];
    if (!noList.includes(src)) {
        try {
            const r = await fetch('/api/backends/chat-completions/status', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify(stStatusBody(src, ctx().chatCompletionSettings || {})) });
            const j = r.ok ? await r.json() : null, list = Array.isArray(j?.data) ? j.data : Array.isArray(j?.data?.data) ? j.data.data : [];
            rows = list.map(m => ({ id: String(m?.id || ''), name: String(m?.name || m?.id || '') })).filter(x => x.id);
        } catch { /* the picker's own list below */ }
    }
    if (!rows.length) rows = fromPage();
    if (!rows.length) throw new Error('모델 목록을 불러오지 못했습니다. 실리의 API 연결에서 키를 확인하세요.');
    return [...new Map(rows.map(x => [x.id, x])).values()];
}
// the request for a source, as SillyTavern's own code builds it (nothing is sent)
async function stSourceData(t, messages, maxTokens, effort) {
    const source = String(t.source || ''), model = String(t.stModel || '').trim();
    if (!source) throw new Error('연결 종류를 선택하세요.');
    if (!model) throw new Error('모델을 선택하세요.');
    // (globalThis.__naStOpenai: the tests' stand-in for SillyTavern's module)
    const O = globalThis.__naStOpenai || await import('/scripts/openai.js');
    if (typeof O.createGenerationParameters !== 'function') throw new Error('이 실리 버전에서는 이 연결 방식을 사용할 수 없습니다. 실리를 업데이트하세요.');
    // (what this request decides goes in as settings, so SillyTavern's own rules for each source and model still apply to
    // it: some models take no temperature, some want max_completion_tokens. The role-play preset's sampling is not ours)
    const settings = {
        ...O.oai_settings, chat_completion_source: source, stream_openai: false, n: 1, bias_preset_selected: '', seed: -1,
        temp_openai: 0.3, top_p_openai: 1, openai_max_tokens: maxTokens,
        freq_pen_openai: 0, pres_pen_openai: 0, top_k_openai: 0, min_p_openai: 0, top_a_openai: 0, repetition_penalty_openai: 1,
        reasoning_effort: stEffort(effort), show_thoughts: false, enable_web_search: false, request_images: false, function_calling: false,
        // (the role-play preset's 'high' asked for longer answers here too; 'auto' is SillyTavern's "do not send it", 1.0.19)
        verbosity: 'auto',
        assistant_prefill: '', assistant_impersonation: '',
    };
    const built = await O.createGenerationParameters(settings, model, 'quiet', messages);
    // (SillyTavern hands back { generate_data, stream, canMultiSwipe }; an older one handed back the request itself)
    const data = built && typeof built === 'object' && built.generate_data ? built.generate_data : built;
    if (!data || !data.chat_completion_source) throw new Error('이 실리 버전에서는 이 연결 방식을 사용할 수 없습니다.');
    // (the role-play's stop strings, token bias and tools are not this request's)
    for (const k of ['stop', 'logit_bias', 'logprobs', 'top_logprobs', 'n', 'tools', 'tool_choice', 'seed']) delete data[k];
    data.stream = false;
    return { data };
}
// one request to a source. effort: '' (the source's own default) | min | low | medium | high | max
export async function callStSource(t, system, prompt, maxTokens, effort = '') {
    const source = String(t.source || '');
    const messages = [...(system ? [{ role: 'system', content: system }] : []), ...turnsOf(prompt)];
    const { data } = await stSourceData(t, messages, maxTokens, effort);
    const r = await fetch('/api/backends/chat-completions/generate', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify(data) });
    const body = await r.text();
    let j = null;
    try { j = JSON.parse(body); } catch { /* not JSON */ }
    const msg = j?.error?.message || j?.message || (typeof j?.error === 'string' ? j.error : '') || body.slice(0, 200);
    if (!r.ok || j?.error) throw new Error(`${stSourceName(source)} 오류 ${r.status}${msg && msg !== 'true' ? `: ${String(msg).slice(0, 200)}` : ' · 실리 서버 창에 자세한 내용이 있어요'}`);
    // (SillyTavern's server hands most sources back in the OpenAI shape; Claude's own and Google's own are read too)
    const m = j?.choices?.[0]?.message, parts = Array.isArray(j?.content) ? j.content : [];
    // (SillyTavern's own reader when it is there; else the same shapes read by hand)
    const read = ctx().extractMessageFromData;
    const out = typeof read === 'function' ? String(read(j, 'openai') ?? '') : typeof m?.content === 'string' ? m.content : Array.isArray(m?.content) ? m.content.map(p => p?.text || '').join('')
        : parts.length ? parts.filter(b => b?.type === 'text').map(b => b.text || '').join('')
            : String(j?.candidates?.[0]?.content?.parts?.filter(p => !p?.thought).map(p => p?.text || '').join('') || j?.choices?.[0]?.text || '');
    if (!String(out).trim()) throw new Error('모델이 빈 응답을 반환했습니다.');
    return String(out);
}

// ---- refusals and blocks: a refusal is never saved as a section; a blocked request goes to the stand-in model

// a stop by the provider shows in the errors our own calls throw (Vertex's finish or block reason, Anthropic's refusal,
// an OpenAI-style content_filter finish), or as policy words in an API error body
const BLOCK_HINTS = [
    /차단했습니다|거절했습니다/,
    /종료 이유: content_filter/,
    /\b(PROHIBITED_CONTENT|BLOCKLIST|SPII|IMAGE_SAFETY)\b/,
    /\b(content[ _]?policy|usage polic(?:y|ies)|safety (?:system|settings|filters?)|harm_category)\b/i,
];
// a refusal opens with an apology or a "can't do this", or points at a policy
const REFUSAL_HINTS = [
    /\b(sorry|apologi[sz]e)\b/i,
    /\b(can ?not|can't|unable to|won't|will not|not able to)\b.{0,40}\b(help|assist|continue|comply|provide|write|create|produce|do that)\b/i,
    /\b(against|violat\w*)\b.{0,30}\b(polic\w*|guidelines?)\b/i,
    /\bas an ai\b/i,
    /죄송|할 수 없|드릴 수 없|어렵습니다|정책/,
    /申し訳|できません|お応えでき/,
    /抱歉|无法|不能/,
];
// guard: what a real answer has (a section heading); a short answer without it whose opening reads like a refusal is one
export const looksRefused = (out, guard) => {
    const t = String(out || '').trim();
    if (!guard || t.length >= 1200 || guard.test(t)) return false;
    const head = t.slice(0, 300);
    return REFUSAL_HINTS.some(re => re.test(head));
};
export const isBlocked = e => !!e?.refused || BLOCK_HINTS.some(re => re.test(String(e?.message || e || '')));
const refusedError = who => Object.assign(new Error(`${who}이 요청을 거절했습니다.`), { refused: true });

// the stand-in for a refused or blocked request: '' none, 'ai' the AI 기능 모델, 'dr' the draft model
export const fallbackOf = () => { const v = globalSettings().fallback; return v === 'ai' || v === 'dr' ? v : ''; };
async function viaFallback(e, from, prompt, opts) {
    const fb = fallbackOf();
    if (!isBlocked(e) || !fb || fb === from || opts.noFallback) throw e;
    if (fb === 'dr' && !draftReady()) throw e;
    console.warn(`[narrative-archive] ${from} refused or blocked, asking the ${fb} model`, e);
    toastr.info(`${from === 'dr' ? '초안 모델' : 'AI 기능 모델'}이 거절해서 ${fb === 'dr' ? '초안 모델' : 'AI 기능 모델'}로 다시 보내요`, '서사 아카이브', { timeOut: 4000 });
    const o = { ...opts, noFallback: true };
    return fb === 'dr' ? askDraft(prompt, o) : askAI(prompt, o);
}

// the draft model writes text that may go into the archive (compression drafts); 'same' = not set
export const draftSettings = () => connSettings('dr');
export const OWN_MODES = ['custom', 'vertex', 'source'];
export const draftReady = () => OWN_MODES.includes(draftSettings().mode);
// timeout (ms, optional): a request that hasn't answered by then is given up (its late answer is not used), so a stuck call
// doesn't hold the phone's work for good. Not passed by compression, which may think for long
export const askDraft = (prompt, opts = {}) => keepAwake(() => askDraftOnce(prompt, opts));
async function askDraftOnce(prompt, opts = {}) {
    const { system = '', maxTokens = 0, effort = '', force = false, guard = null, keepSystem = false, timeout = 0 } = opts;
    const t = draftSettings();
    if (!draftReady()) throw new Error('연결이 설정되지 않았습니다.');
    try {
        const call = callConn(t, system, prompt, Math.max(256, Number(maxTokens) || Number(t.max) || 16000), effort, force, keepSystem);
        const out = timeout > 0 ? await Promise.race([call, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error(`모델이 ${Math.round(timeout / 60000)}분 넘게 응답하지 않아 중단했습니다. 다시 시도하세요.`), { timedOut: true })), timeout))]) : await call;
        if (!out) throw new Error('모델이 빈 응답을 반환했습니다.');
        if (looksRefused(out, guard)) throw refusedError('초안 모델');
        return out;
    } catch (e) { if (e?.timedOut) throw e; return viaFallback(e, 'dr', prompt, opts); }
}
// Compression reads a long raw log and ties causes together: it gets its own thinking level (default high) and
// room for that thinking (32,000 tokens, or the draft limit if that is larger). 'conn' = the connection's own setting.
// 보통 since 1.0.16 (높게 ran to 12,000 characters of thinking a scene); a level picked by hand stays
export const compressEffort = () => { const v = draftSettings().cEffort; return v === undefined || v === null || v === '' ? 'medium' : v; };
export const SECTION_GUARD = /^#{1,3} |^\s*[-*•] |PLOT:/m;
export const askCompress = (prompt, { system = '', guard = null, keepSystem = false } = {}) => {
    const e = compressEffort(), t = draftSettings();
    return askDraft(prompt, { system, guard, keepSystem, maxTokens: Math.max(32000, Number(t.max) || 0), effort: e === 'conn' ? '' : e, force: e !== 'conn' });
};
export const drLabel = () => { const t = draftSettings(); return t.mode === 'source' ? (t.stModel || stSourceName(t.source)) : t.mode === 'custom' ? (t.model || '커스텀 API') : t.mode === 'vertex' ? (t.vxModel || 'Vertex') : '없음'; };

export const trLabel = () => {
    const t = trSettings();
    return t.mode === 'source' ? `${stSourceName(t.source)} · ${t.stModel || '모델 없음'}` : t.mode === 'custom' ? `커스텀 · ${t.model || '모델 없음'}` : t.mode === 'vertex' ? `Vertex · ${t.vxModel || '모델 없음'}` : aiLabel();
};

// Everything AI here only drafts or checks: results land in a box or a form, never straight in the archive.

// Connection Manager profiles that can send a request (empty if the extension is off)
export function aiProfiles() {
    try { return ctx().ConnectionManagerRequestService?.getSupportedProfiles?.() || []; } catch { return []; }
}

// thinking a model writes out, and the <scenes> list the compress instruction asks for before the sections
export const stripThink = t => {
    const s = String(t ?? '').replace(/<(think|thinking|reasoning|scenes)[^>]*>[\s\S]*?<\/\1>/gi, '').trim();
    // an answer that opens a thinking block and never closes it (1.0.18): the thinking runs up to the first heading
    // line, so everything before that line goes. With no heading the text is left as it is (it may hold JSON)
    if (!/^<(think|thinking|reasoning)\b[^>]*>/i.test(s)) return s;
    const at = s.search(/^#{1,2} /m);
    return at > 0 ? s.slice(at).trim() : s;
};

// Sends one request: to the chosen Connection Manager profile, or to whatever is connected now.
export const askAI = (prompt, opts = {}) => keepAwake(async () => {
    try { return await askAIOnce(prompt, opts); }
    catch (e) { return viaFallback(e, 'ai', prompt, opts); }
});
async function askAIOnce(prompt, { system = '', maxTokens = 0, effort = '', force = false, guard = null, keepSystem = false } = {}) {
    const c = ctx();
    const g = globalSettings();
    const max = Math.max(64, Number(maxTokens) || Number(g.aiMaxTokens) || 8192);
    let out;
    const a = connSettings('ai');
    if (OWN_MODES.includes(a.mode)) {
        out = await callConn(a, system, prompt, max, effort, force, keepSystem);
    } else if (g.aiProfile) {
        const p = aiProfiles().find(x => x.id === g.aiProfile);
        if (!p) throw new Error('선택한 연결 프로필을 찾을 수 없습니다. 다른 연결을 선택하세요.');
        const msgs = [...(system ? [{ role: 'system', content: system }] : []), ...turnsOf(prompt)];
        const r = await c.ConnectionManagerRequestService.sendRequest(p.id, msgs, max, { stream: false, extractData: true, includePreset: true, includeInstruct: true });
        out = typeof r === 'string' ? r : r?.content;
    } else {
        if (typeof c.generateRaw !== 'function') throw new Error('이 실리 버전에서는 AI 호출을 사용할 수 없습니다.');
        out = await c.generateRaw({ prompt: Array.isArray(prompt) ? turnsOf(prompt).map(x => x.content).join('\n\n') : prompt, systemPrompt: system, responseLength: max });
    }
    out = stripThink(out);
    if (!out) throw new Error('모델이 빈 응답을 반환했습니다.');
    if (looksRefused(out, guard)) throw refusedError('AI 기능 모델');
    return out;
}

// 고치기 (이어서 고치기 · 고쳐 달라고 하기 · 누락 구간 · 제목 · 합치기): the AI 기능 모델 — editing is a smaller job than
// writing a stretch, and it is asked for again and again
export const askFix = (prompt, { system = '', maxTokens = 16000 } = {}) => askAI(prompt, { system, maxTokens });

export const aiLabel = () => {
    const g = globalSettings();
    const a = connSettings('ai');
    if (a.mode === 'source') return `${stSourceName(a.source)} · ${a.stModel || '모델 없음'}`;
    if (a.mode === 'custom') return `커스텀 · ${a.model || '모델 없음'}`;
    if (a.mode === 'vertex') return `Vertex · ${a.vxModel || '모델 없음'}`;
    const p = g.aiProfile && aiProfiles().find(x => x.id === g.aiProfile);
    return p ? p.name : '지금 연결된 모델';
};

// Runs fn while the button shows a spinner; errors become a toast. Returns fn's result or null.
export async function withSpinner($btn, busyText, fn) {
    const html = $btn.html();
    $btn.prop('disabled', true).html(`<i class="fa-solid fa-spinner fa-spin"></i> ${esc(busyText)}`);
    try { return await fn(); }
    catch (e) { console.error('[NarrativeArchive] AI', e); toastr.error(String(e?.message || e), 'AI 요청 실패'); return null; }
    finally { $btn.prop('disabled', false).html(html); }
}

// Plain text from the model → safe HTML with line breaks and **bold**
export const aiHtml = t => String(t).split('\n').map(mdInline).join('<br>');
