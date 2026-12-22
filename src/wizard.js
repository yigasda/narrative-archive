// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// Compression wizard.

import { loreBlock } from './lore.js';
import { offstageSet } from './recall.js';
import { SECTION_GUARD, aiLabel, askAI, askCompress, compressEffort, drLabel, draftReady, isBlocked, withSpinner } from './ai.js';
import { autoAppend, openAppend } from './append.js';
import { commitText, ctx, getMeta, globalSettings, pickedTo, saveGlobal, saveMeta } from './core.js';
import { driftHtml } from './drift.js';
import { hasChanges, resolveChanges } from './statechg.js';
import { checkCounts, countCheckOn, rangedBlocks } from './rulecheck.js';
import { nameTitles } from './retitle.js';
import { chunksFromStarts, cutScores, detectScenes, sectionsOnly, stateFromSections, notesForChunks, pastedScenes, scenesFromPasted, sceneLines as sceneLinesOf, sceneChunks, sceneCompress, sceneModel, sceneModelLabel, sceneSize, scenesFromText, scenesText, stateModel } from './scenes.js';
import { buildExtract, cleanMessage, formatExtract, guessEndNumber } from './extract.js';
import { BUILTIN_PROMPTS, FORMAT_GUIDE, LANG_NAME, SHORT_PROMPT, activePrompt, answerLangOk, archiveLang, auFix, auOf, compressParts, compressPrompt, dropReproduced, hasAuDivider, referenceSection, renderPromptSettings, sizeBlock } from './prompts.js';
import { RANGE_HEAD, headingRanges, lastRangeEnd, parseSections, rangeIssues, splitTail, trimEnd } from './sections.js';
import { openSource } from './source.js';
import { refreshStatus } from './status.js';
import { ICO_A, svgA } from './theme.js';
import { chatLabel, confirm, copyText, countTokens, download, esc, fmt, timeLabel } from './util.js';

// The whole routine in one place; the last step hands the pasted text to "아카이브에 추가" with its checks.

export const AI_SYS_GRADE = `GOAL
Check a SUMMARY of a role-play log against the RAW LOG it was made from, so nothing wrong goes into the story archive.

YOU GET
- RAW LOG: the original messages. Each starts with its number in brackets, like [512], and the speaker's name.
- SUMMARY: section blocks ("## #from–#to — title" with bullet points). It may end with STATE and OPEN blocks.
- BEFORE (sometimes): the section just before the SUMMARY, with the messages it was made from. It is there to read, not to check.

HOW TO WORK
Step 1. Read the whole RAW LOG, to the last message.
Step 2. Go through the SUMMARY one bullet at a time. For each bullet, find the messages it is based on, and check
   two kinds of words against them on their own:
   - every word that says who someone is to someone (ex, suitor, friend, fiancé, stranger…);
   - every word that says how something was said or done (quietly, warned, pleaded, shouted, calmly…).
   One wrong word of these is a problem even when the rest of the bullet is right.
Step 3. Then go through the RAW LOG again and look for important things the SUMMARY never mentions.

REPORT ONLY THESE
1. 지어냄 (made up): a fact, event, line or detail in the SUMMARY that is not in the RAW LOG.
    e.g. the summary says Ren cried; in the log she only went quiet.
2. 틀림 (wrong): it is in the log but the summary gets it wrong: wrong person, wrong speaker of a quote, wrong order, wrong place or time, a quote with changed words, or a heading whose #from–#to does not match the messages.
    e.g. the summary says Ivo said "…", but in the log Mara said it.
    e.g. the summary calls Ivo her suitor; in the log Mara says she already ended it with him, so he is her ex.
3. 빠짐 (missing): an important event, decision, promise, confession, secret revealed, injury, or change in a relationship that the SUMMARY leaves out.
    Small talk, repeated actions and atmosphere are NOT important.
4. 해석 (interpretation): a feeling, motive or judgment the SUMMARY states as fact when the RAW LOG only shows actions and words,
   or a manner the log does not show (it says "quietly warned" where the log has her plead, or "calmly" where she shouts).
    e.g. the summary says Ren was jealous; in the log she only changed the subject.

DO NOT REPORT
- wording, style, length, or how something could be phrased better
- the summary being shorter than the log: shortening is its job
- STATE and OPEN facts that come from before this log (they carry over from the archive); only check what they say about events in this log
- a 지어냄 you are not sure about after reading the log again
- anything in BEFORE, and a name, object or fact the SUMMARY carries over from BEFORE

OUTPUT: Korean, one bullet per problem, most serious first, exactly like this
- 지어냄: <what is wrong> (#<message number>)
- 틀림: <what is wrong, and what the log really says> (#<message number>)
- 빠짐: <what is missing> (#<message number>)
- 해석: <the judgment, and what the log really shows> (#<message number>)
Always give the message number(s) you checked. If the summary is faithful, write exactly: 문제 없음`;

// (an answer that is nothing but an unclosed thinking block is no draft: it comes back empty, 1.0.18)
const cleanDraft = out => String(out || '').replace(/^```[a-z]*\n?|```\s*$/g, '').trim().replace(/^<(think|thinking|reasoning)\b[^>]*>[\s\S]*$/i, '').replace(/^[ \t]*(?:\*\*|__)?[ \t]*BEATS[ \t]*(?:\*\*|__)?[ \t]*[:：][^\n]*\n*/gim, '');

// Turning AU on in a chat whose main-story sections sit under no divider: offer "# ── 본편 ──" above them,
// so the reader and the timeline show the main story and the AU as two parts
async function offerMainDivider(m) {
    const a = auOf(m);
    const [body] = splitTail(m.text);
    if (/^#\s*──.*──\s*$/m.test(body) || hasAuDivider(m.text, a.name)) return;
    const first = parseSections(body).find(x => !x.group && RANGE_HEAD.test(x.title));
    if (!first) return;
    if (!await confirm('본편 구분선', '아카이브의 본편 섹션 위에 <code># ── 본편 ──</code> 구분선을 넣을까요?<br><small>읽기·타임라인에서 본편과 AU가 두 묶음으로 나뉘어 보여요. 안 넣어도 AU 요약은 이어져요.</small>', '넣기')) return;
    await commitText(`${m.text.slice(0, first.start)}# ── 본편 ──\n\n${m.text.slice(first.start)}`, '본편 구분선 넣기 전');
    refreshStatus();
    toastr.success('본편 구분선을 넣었어요');
}

// 도구 → AU 채팅: on/off, the log's name and a one-line premise. Saved as it changes.
export async function openAuSettings() {
    const c = ctx(), m = getMeta(), a = auOf(m);
    const $root = $(`
      <div class="na_popup na_v2 na_au_pop">
        <div class="na_v2_title"><b>AU 채팅</b><small>본편 아카이브를 들고 새 채팅에서 AU를 할 때 켜요</small></div>
        <div class="na_au3">
          <div class="na_v2_card na_au3_map"><div class="na_bn3_tl na_au3_tl"></div></div>
          <label class="na_v2_card na_au3_on"><span>이 채팅은 AU</span><input type="checkbox" class="na_toggle na_au_tg"></label>
          <div class="na_au3_lab">묶음 이름</div>
          <input type="text" class="text_pole na_au_name" maxlength="12" placeholder="AU" spellcheck="false">
          <div class="na_au3_lab">뭐가 다르고 뭘 기억하는지</div>
          <textarea class="text_pole na_au_note" rows="3" placeholder="예: 현대 AU, 둘 다 대학생. 본편 기억은 그대로"></textarea>
          <small class="na_au3_note">켜 두면 압축 지시문 맨 위에 AU 안내가 붙어요 · 다음 채팅에도 이어져요</small>
        </div>
      </div>`);
    // (docs/mockups/ext-au B) 본편 → AU as the branch window's timeline: the main story's numbers, then this chat's log
    const drawMap = () => {
        const on = $root.find('.na_au_tg').prop('checked');
        const name = String($root.find('.na_au_name').val() || '').trim() || 'AU';
        const main = headingRanges(m.text).filter(r => !r.prefix || r.prefix !== name);
        const span = main.length ? `#${Math.min(...main.map(r => r.from))}–#${Math.max(...main.map(r => r.to))} · 아카이브 그대로` : '아카이브 그대로';
        $root.find('.na_au3_tl').html(`<div><b>본편</b><small>${esc(span)}</small></div>
            <div class="${on ? 'here' : 'dim'}"><b>${esc(name)}</b><small>${on ? '이 채팅부터 · 요약이 여기 이어져요' : '켜면 요약이 본편 뒤 여기로 이어져요'}</small></div>`);
    };
    $root.find('.na_au_tg').prop('checked', a.on);
    $root.find('.na_au_name').val(m.au?.name || '');
    $root.find('.na_au_note').val(a.note);
    const save = async () => {
        m.au = { on: $root.find('.na_au_tg').prop('checked'), name: String($root.find('.na_au_name').val() || '').trim().replace(/\s+/g, ''), note: String($root.find('.na_au_note').val() || '').trim() };
        await saveMeta();
    };
    $root.find('.na_au_tg').on('change', async function () { drawMap(); await save(); if (this.checked) await offerMainDivider(m); });
    $root.find('.na_au_name, .na_au_note').on('change', save);
    $root.find('.na_au_name').on('input', drawMap);
    drawMap();
    await c.callGenericPopup($root, c.POPUP_TYPE.TEXT, '', { wide: false, large: false, allowVerticalScrolling: true, leftAlign: true, okButton: '닫기' });
    await save();
    refreshStatus();
}

// 을/를 after a number read in Korean (…3을, …4를)
export const josaA = n => ('2459'.includes(String(n).slice(-1)) ? '를' : '을');

// what to compress next: after the boundary, up to the messages that stay visible.
// The wizard also skips past the last copied extract (it may be with another model); 한 번에 압축 goes by the boundary only.
// pick: the end picked on the compress card (범위 직접 고르기) wins over "all but the last few"
export function nextRange(c = ctx(), m = getMeta(), { afterExport = true, pick = true } = {}) {
    const last = (c.chat?.length || 0) - 1;
    const le = afterExport ? m.lastExport : null;
    const after = Math.max(m.boundary, le && le.to <= last ? le.to : -1);
    const from = Math.min(after + 1, Math.max(0, last));
    const picked = pick ? pickedTo(m, from, last) : null;
    return { from, to: picked ?? Math.max(from, last - Math.max(0, Number(m.keep) || 0)), last, after, picked: picked !== null };
}

// the raw log of a range, as the wizard and 원문 추출 build it
// keepUpTo: messages up to here stay even when hidden (they were hidden by the boundary, not by hand)
// off-story messages (/comment, OOC, QR side pieces) never go in
export function rangeRaw(c, g, from, to, keepUpTo = -1) {
    const off = offstageSet(c.chat);
    const items = buildExtract(from, to).filter(x => !off.has(x.i) && !(g.skipHidden && c.chat[x.i]?.is_system && x.i > keepUpTo)).map(x => ({ ...x, text: cleanMessage(x.text, g) })).filter(x => x.text);
    return { items, raw: formatExtract(items, g) };
}

// Long ranges go to the model in parts of about this many tokens: one 145-message log in one request comes back
// as a skim (quotes picked off the surface, events out of order). Each part continues from the one before it.
// fixed at about 20,000 tokens a part since 3.87.4 (40,000 read as a skim; a shorter range goes in one part anyway)
export const CHUNK_TOK = 20000;
export const chunkTok = () => CHUNK_TOK;
const estTok = t => { const s = String(t), h = (s.match(/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/g) || []).length; return Math.ceil(h + (s.length - h) / 3.6); };
// parts of about even size, each starting just before a user turn (a reply stays with the turn it answers): near each
// mark, within a quarter of a part either way, a new day, place or a jump of hours wins, then a new room, then the
// nearest user turn. With no user turn that near (a long run of bot messages), the cut falls at the mark itself
export function chunkItems(items, { chat = ctx().chat || [] } = {}) {
    const sizes = items.map(x => estTok(x.text) + 8);
    const total = sizes.reduce((a, t) => a + t, 0);
    const n = Math.max(1, Math.ceil(total / chunkTok()));
    if (n <= 1 || items.length < 2) return [items];
    const target = total / n;
    const cum = [0];
    for (const t of sizes) cum.push(cum[cum.length - 1] + t);
    const score = cutScores(items, { chat });
    const cuts = [];
    let prev = 0;
    for (let j = 1; j < n; j++) {
        const want = target * j, lo = want - target / 4, hi = want + target / 4;
        let best = -1, bestScore = 0, bestDist = Infinity;
        for (let k = prev + 1; k < items.length; k++) {
            if (cum[k] < lo) continue;
            if (cum[k] > hi) break;
            const d = Math.abs(cum[k] - want);
            if (score[k] > bestScore || (score[k] && score[k] === bestScore && d < bestDist)) { best = k; bestScore = score[k]; bestDist = d; }
        }
        if (best < 0) best = cum.findIndex((c, k) => k > prev && k < items.length && c >= want);
        if (best <= prev) break;
        cuts.push(best); prev = best;
    }
    return [0, ...cuts].map((at, j) => items.slice(at, cuts[j] ?? items.length)).filter(x => x.length);
}

// The draft model compresses items part by part. Each part sees the archive plus what the parts before it wrote
// (their last section as the format sample, their STATE · OPEN as the current one). Returns the joined answer;
// on a failure partway, what was done so far and where it stopped.
// With the built-in instruction the parts write sections only and STATE · OPEN are written once at the end, from the new
// sections, as 장면별 does (1.0.119): a change list with every part was a third of each answer, and a wrong edit carried on
// into the parts after it. Any other instruction keeps writing its own lists part by part.
export async function draftCompress({ m, g, p, items, onStep = () => {}, grade = false, memo = '' }) {
    const parts = chunkItems(items);
    // the built-in one, also when its text was edited by hand: it applies as long as both parts are still there
    const late = BUILTIN_PROMPTS.has(p.id) ? sectionsOnly(p.text) : null;
    const acc = [];
    let tail = '', lastChg = '', doneTo = null, error = null, dropped = 0;
    const grades = [];
    for (let k = 0; k < parts.length; k++) {
        const part = parts[k];
        const from = part[0].i, to = part[part.length - 1].i;
        onStep(k, parts.length, from, to);
        const raw = formatExtract(part, g);
        const shadow = acc.length ? `${m.text}\n\n${acc.join('\n\n')}` : m.text;
        const state = tail || splitTail(m.text)[1].trim() || '(없음)';
        const sent = compressParts(late || p.text, { raw, from: String(from), to: String(to), last_section: referenceSection(shadow), state, archive: shadow }, { ...m, text: shadow }, memo,
            sizeBlock({ k, n: parts.length, count: part.length, total: items.length, from: items[0].i, to: items[items.length - 1].i, partFrom: from, partTo: to }), await loreBlock(raw));
        const prompt = sent.prompt, system = sent.system;
        let out;
        try { out = cleanDraft(await askCompress(prompt, { system, keepSystem: !!system, guard: SECTION_GUARD })); }
        catch (e) {
            // refused or blocked: the part goes again as two halves, so one hard scene does not stop the whole range
            if (isBlocked(e) && part.length >= 4) {
                const h = Math.ceil(part.length / 2);
                parts.splice(k, 1, part.slice(0, h), part.slice(h));
                toastr.info(`#${from}–#${to}가 막혀서 반으로 나눠 다시 보내요`, '한 번에 압축', { timeOut: 4000 });
                k--;
                continue;
            }
            error = e; break;
        }
        if (!out) { error = new Error('초안 모델이 빈 답을 줬어요'); break; }
        // answered in the wrong language (Korean for an English archive): ask before paying for another try
        if (!answerLangOk(shadow, out)) {
            const want = LANG_NAME[archiveLang(shadow)];
            if (await confirm('답 언어가 달라요', `#${from}–#${to} 요약을 모델이 아카이브(${want})와 다른 언어로 썼어요.<br><b>${want}로 다시 받을까요?</b> (요청 1번 더)<br><small>아니요를 누르면 이 답 그대로 써요.</small>`, '네', { no: '아니요' })) {
                try { out = cleanDraft(await askCompress(`[Your previous answer to this request was not in ${want}. Answer in ${want} only.]\n\n${prompt}`, { system, keepSystem: !!system, guard: SECTION_GUARD })) || out; }
                catch (e) { error = e; break; }
            }
        }
        const [body0, t] = splitTail(out);
        // sections copied out of the archive (it is in the prompt as context) are not this stretch
        const { text: body, dropped: dr } = dropReproduced(body0, shadow, from);
        dropped += dr;
        const b = trimEnd(body).replace(/\n-{3,}\s*$/, '').trim();
        if (b) acc.push(b);
        // STATE comes afterwards: a list the model wrote all the same is left out
        if (late) { /* nothing to carry */ }
        else if (t.trim() && hasChanges(t)) {
            // a list of changes: the next part reads STATE with the safe ones in; one part keeps the list for the append window
            lastChg = t.trim();
            tail = splitTail(resolveChanges(tail || splitTail(m.text)[1], `${b}\n\n---\n${t}`).text)[1].trim();
        } else if (t.trim()) { tail = t.trim(); lastChg = ''; }
        doneTo = to;
        if (grade) {
            try { grades.push({ from, to, text: String(await askAI(`[RAW LOG]\n${raw}\n\n[SUMMARY]\n${out}`, { system: AI_SYS_GRADE, maxTokens: 6000 }) || '').trim() }); }
            catch (e) { grades.push({ from, to, text: String(e?.message || e), error: true }); }
        }
    }
    if (late && acc.length && !error) {
        onStep(parts.length, parts.length, items[0].i, doneTo, 'state');
        tail = await stateFromSections({ m, secs: acc, doneTo, where: '한 번에 압축' });
    }
    const outTail = late ? tail : parts.length === 1 && lastChg ? lastChg : tail;
    const text = acc.length ? `${acc.join('\n\n')}${outTail ? `\n\n---\n${outTail}` : ''}` : '';
    return { text, dropped, parts: parts.length, done: error ? parts.findIndex(x => x[x.length - 1].i === doneTo) + 1 : parts.length, doneTo, error, grades };
}

// 압축 방식: 'raw' sends the raw log itself (in parts when long), 'scenes' one section per scene.
// (2단계, a one-line-per-message list first, was taken out in 3.87.3)
// 장면별 is the default since 1.0.8; a setup that picked 원문 그대로 by hand keeps it
export const COMPRESS_MODES = { scenes: '장면별', raw: '원문 그대로' };
export const compressMode = () => (globalSettings().compressMode === 'raw' ? 'raw' : 'scenes');
// the one entry for both buttons: the raw log, or scene by scene when 압축 → 설정 says so; then the titles and the count check
export async function compressDraft(args) {
    const res = await (compressMode() === 'scenes' ? sceneCompress(args) : draftCompress(args));
    if (!res?.text) return res;
    args.onStep?.(0, 1, args.items[0].i, args.items[args.items.length - 1].i, 'check');
    // the titles are named here, all at once, whatever instruction wrote the sections (1.0.3)
    const named = await nameTitles(res, { m: args.m });
    if (named.titleError) toastr.warning(`제목을 새로 짓지 못해서 처음 제목을 그대로 뒀어요 (${named.titleError})`, '형식 검사', { timeOut: 6000 });
    if (!countCheckOn()) return named;
    const out = await checkCounts(named, { m: args.m, memo: args.memo });
    if (out.countFixed) toastr.info(`섹션 ${out.countFixed}개가 불릿·단어·괄호 대사·엠대시·-ing·제목 규칙을 넘어서 그 섹션만 다시 고쳐 받았어요${out.countLeft ? ` · ${out.countLeft}개는 아직 넘어요` : ''}`, '형식 검사', { timeOut: 5000 });
    else if (out.countLeft) toastr.warning(`섹션 ${out.countLeft}개가 규칙을 넘는데 고친 답이 더 낫지 않아서 그대로 뒀어요${out.countError ? ` (${out.countError})` : ''}`, '형식 검사', { timeOut: 6000 });
    return out;
}

// 섹션별 채점 (1.0.98): each section is checked on its own, against the raw log of its own numbers. One request for the whole
// stretch named a problem or two and let the rest go; a section's own request can also be run again when it fails.
// → [{ key: '0-21', from, to, title, text (the verdict, or the error), error }]
export const gradeBlocks = text => rangedBlocks(splitTail(String(text || ''))[0]).map(b => { const [a, z] = b.key.split('-').map(Number); return { key: b.key, from: Math.min(a, z), to: Math.max(a, z), title: b.head.replace(/^##\s+/, '').trim(), section: b.text }; });
// prev: the section just before b (a gradeBlocks entry) — its summary and its messages go along as BEFORE, so that what b
// carries over from it (an object named there, a name) is not taken for made up (1.0.99)
export async function gradeSection(c, g, b, prev = null) {
    const last = (c.chat?.length || 0) - 1;
    const raw = rangeRaw(c, { ...g, skipHidden: false }, b.from, Math.min(b.to, last)).raw;
    const prevRaw = prev ? rangeRaw(c, { ...g, skipHidden: false }, prev.from, Math.min(prev.to, last)).raw : '';
    const before = prevRaw ? `[BEFORE]\n${prev.section}\n\n${prevRaw}\n\n` : '';
    if (!raw) return { key: b.key, from: b.from, to: b.to, title: b.title, text: `#${b.from}–#${b.to} 원문이 이 채팅에 없습니다.`, error: true };
    try { return { key: b.key, from: b.from, to: b.to, title: b.title, text: String(await askAI(`${before}[RAW LOG]\n${raw}\n\n[SUMMARY]\n${b.section}`, { system: AI_SYS_GRADE, maxTokens: 6000 }) || '').trim(), error: false }; }
    catch (e) { return { key: b.key, from: b.from, to: b.to, title: b.title, text: String(e?.message || e), error: true }; }
}
// only: keys to grade (the rest keep what `have` holds for them). onStep(done, total)
export async function gradeSections(c, g, text, { only = null, have = [], onStep = () => {} } = {}) {
    const blocks = gradeBlocks(text), old = new Map(have.map(x => [x.key, x]));
    const todo = blocks.filter(b => !only || only.includes(b.key));
    const got = new Map();
    const sofar = () => blocks.map(b => got.get(b.key) || (todo.includes(b) ? null : old.get(b.key))).filter(Boolean);
    // onStep(done, total, list so far): before the first section, then after each one, so the window can show them as they come (1.0.101)
    onStep(0, todo.length, sofar());
    for (const [k, b] of todo.entries()) { got.set(b.key, await gradeSection(c, g, b, blocks[blocks.indexOf(b) - 1] || null)); onStep(k + 1, todo.length, sofar()); }
    return blocks.map(b => got.get(b.key) || old.get(b.key)).filter(Boolean);
}
export const gradeClean = x => !x.error && /^\s*문제 없음\.?\s*$/.test(x.text);

// several parts' grades in one box: "#0–#40" headings above each part's lines
const joinGrades = gs => {
    if (!gs.length) return { grade: '', gradeError: false };
    if (gs.length === 1) return { grade: gs[0].text, gradeError: !!gs[0].error };
    const bad = gs.filter(x => !/^\s*문제 없음\.?\s*$/.test(x.text));
    return { grade: bad.length ? bad.map(x => `[#${x.from}–#${x.to}]${x.error ? ' 채점 못 함:' : ''}\n${x.text}`).join('\n\n') : '문제 없음', gradeError: false };
};

// One button: the next range → the draft model (with the wizard's instruction, and the AU block in an AU chat)
// → 아카이브에 추가 with the summary filled in. Its checks, the boundary and the hide step stay.
let quickBusy = false, quickBound = false, quickMemo = '', quickScenes = null;
export async function quickCompress() {
    if (quickBusy) return toastr.info('요약을 받는 중이에요.');
    const c = ctx(), m = getMeta(), g = globalSettings();
    if (!draftReady()) return toastr.info('⚙ 설정 → AI 모델 → 초안 모델을 먼저 정해 주세요.', '한 번에 압축');
    let { from, to, last, after, picked } = nextRange(c, m, { afterExport: false });
    // the archive's sections stop before the boundary (a summary that fell short): offer to pick up the gap
    const covered = lastRangeEnd(m.text);
    let gapTo = -1;
    if (covered !== null && covered < m.boundary && covered + 1 <= last) {
        if (await confirm('누락 구간', `경계선은 <b>#${m.boundary}</b>인데 아카이브 섹션은 <b>#${covered}</b>까지예요. <b>#${covered + 1}–#${m.boundary}</b>가 요약에 없어요.<br>#${covered + 1}부터 압축할까요? (숨긴 메시지도 이 구간은 넣어요)<br><small>아니요를 누르면 경계선 다음(#${m.boundary + 1})부터 해요.</small>`, '네', { no: '아니요' })) {
            from = covered + 1; after = covered; gapTo = m.boundary;
            to = Math.max(to, from);
        }
    }
    if (after >= last || to < from || (!picked && after + 1 > last - Math.max(0, Number(m.keep) || 0))) return toastr.info(`${m.boundary >= 0 ? `경계선 #${m.boundary} 뒤에` : '이 채팅에'} 압축할 메시지가 없어요 (메시지 ${last + 1}개 · 마지막 ${m.keep}개는 남겨요).`, '한 번에 압축');
    // a summary that came back but never went in (the tab slept, the window was closed): offer it before paying again
    const pend = m.pendingDraft;
    if (pend?.text && pend.from === from) {
        if (await confirm('받아 둔 요약', `<b>#${pend.from}–#${pend.to}</b> 요약을 ${esc(timeLabel(pend.at))}에 받아 놓고 아직 안 넣었어요.<br><b>이걸로 아카이브에 추가 창을 열까요?</b><br><small>아니요를 누르면 새로 받아요 (초안 모델 1번)</small>`, '네', { no: '아니요' })) {
            await openAppend({ text: pend.text, end: guessEndNumber(pend.text) ?? pend.to, expectTo: pend.to });
            if ((getMeta().boundary ?? -1) >= pend.to) { delete getMeta().pendingDraft; await saveMeta(); }
            return;
        }
    }
    let { items, raw } = rangeRaw(c, g, from, to, gapTo);
    if (!raw) return toastr.info('이 범위에 메시지가 없어요.', '한 번에 압축');
    // messages hidden at the end are not sent: the range shown and checked stops at the last one that is (1.0.95)
    const askedTo = to;
    if (items[items.length - 1].i < to) to = items[items.length - 1].i;
    const p = g.prompts.find(x => x.id === g.wizPrompt) || activePrompt(g);
    const au = auOf(m);
    // left in the chat file by older versions (2단계's progress and saved list)
    if (m.evProgress || m.lastEvents) { delete m.evProgress; delete m.lastEvents; await saveMeta(); }
    const scenes = compressMode() === 'scenes';
    // 장면별: the AI 기능 모델 names the scenes first (the tracker cutter if that fails); the list can be edited below
    let sceneList = null, sceneBy = '', sceneNotes = new Map(), sceneFail = '';
    // 개발자 모드 · 장면 목록: the list put in by hand is used as it is, and nothing is read
    const pasted = scenes ? pastedScenes(m) : '';
    if (pasted) {
        const got = scenesFromPasted(items, pasted);
        if (!got) return toastr.info(`장면 목록에 #${from} 이후 장면이 없습니다.`, '한 번에 압축');
        sceneList = got.list; sceneNotes = got.notes; sceneBy = 'pasted';
        if (got.items.length < items.length) { items = got.items; to = items[items.length - 1].i; raw = formatExtract(items, g); }
    } else if (scenes) {
        const t0 = toastr.info(`#${from}–#${to} 장면 나누는 중… (${String(aiLabel()).replace(/^(커스텀|Vertex) · /, '')})`, '한 번에 압축', { timeOut: 0, extendedTimeOut: 0 });
        try {
            const found = await detectScenes(items, g, (k, total) => { if (total > 1) $(t0).find('.toast-message').text(`#${from}–#${to} 장면 나누는 중… ${k + 1}/${total} (${String(aiLabel()).replace(/^(커스텀|Vertex) · /, '')})`); });
            if (found) { sceneNotes = new Map(found.map(x => [x.start, x.note])); sceneList = chunksFromStarts(items, found); sceneBy = 'ai'; }
        } catch (e) { console.warn('[NarrativeArchive] scene detection', e); sceneFail = String(e?.message || e); }
        finally { toastr.clear(t0); }
        // the reading failed: say so, and ask before going on with scenes cut by message count (1.0.106)
        if (!sceneList && sceneFail && !await confirm('장면 나누기 실패', `장면을 나누지 못했습니다.<br><small>${esc(sceneFail)}</small><br><b>메시지 수로 나눠서 계속할까요?</b>`, '메시지 수로 나누기', { no: '취소' })) return;
        if (!sceneList) { sceneList = sceneChunks(items); sceneBy = 'tracker'; }
    }
    const sceneLines = scenes ? scenesText(sceneList, notesForChunks(sceneList, sceneNotes)) : '';
    const n = scenes ? sceneList.length : chunkItems(items).length;
    const ce = compressEffort();
    // the 채점 box lives in the confirm dialog; its state is remembered as soon as it changes
    if (!quickBound) {
        quickBound = true;
        $(document).on('change', '.na_qc_grade', function () { const gg = globalSettings(); gg.quickGrade = this.checked; saveGlobal(); });
        $(document).on('change', '.na_qc_auto', function () { const gg = globalSettings(); gg.quickAuto = this.checked; saveGlobal(); });
        $(document).on('input', '.na_qc_memo', function () { quickMemo = this.value; });
        $(document).on('input', '.na_qc_scenes', function () { quickScenes = this.value; });
    }
    quickMemo = ''; quickScenes = null;
    const short = l => String(l).replace(/^(커스텀|Vertex) · /, '');
    const effort = ce === 'conn' ? '연결 설정' : { high: '높게', medium: '보통', low: '낮게' }[ce] || ce;
    const row = (k, v, sub = '') => `<div class="na_qc_row"><span>${k}</span><b>${v}${sub ? `<small>${sub}</small>` : ''}</b></div>`;
    const rows = [
        ...(scenes ? [
            row('장면', `${n}개`, sceneBy === 'pasted' ? '직접 넣은 장면 목록' : sceneBy === 'ai' ? `${esc(short(aiLabel()))}가 나눔 · 아래에서 고쳐도 돼요` : '트래커·메시지 수로 나눔 · 아래에서 고쳐도 돼요'),
            row('섹션', esc(short(sceneModelLabel(sceneModel()))), `장면마다 · ${n}번`),
            row('STATE', esc(short(sceneModelLabel(stateModel()))), '마지막에 한 번'),
            ...(String(m.workNote || '').trim() ? [row('작업 노트', '있음', `약 ${fmt(estTok(m.workNote))} 토큰`)] : []),
        ] : [row('요약', esc(short(drLabel())), n > 1 ? `${n}번에 나눠 · 약 ${fmt(chunkTok())} 토큰씩` : '한 번에')]),
        row('지시문', esc(p.name), `생각 ${effort}${p.id === 'short' && p.text !== SHORT_PROMPT ? ' · <span class="na_qc_warn">고친 버전이라 최신 규칙이 안 들어가 있어요</span>' : ''}`),
        ...(au.on ? [row('AU', esc(au.name), '본편 뒤에 이어서')] : []),
    ];
    // one line on top, the rest folded under 자세히
    const modeName = scenes ? `장면별 ${n}개` : n > 1 ? `${n}번에 나눠` : '한 번에';
    if (!await confirm('한 번에 압축', `<div class="na_qc">
        <div class="na_qc_head"><b>#${from} – #${to}</b><small>메시지 ${items.length}개 · ${modeName}</small></div>
        <textarea class="text_pole na_qc_memo" rows="2" placeholder="이번 압축 메모 (선택) · 예: #40–#140은 정사 파트, 관계 변화만 한두 줄로"></textarea>
        <label class="checkbox_label na_qc_check"><input type="checkbox" class="na_qc_auto" ${g.quickAuto ? 'checked' : ''}><span>바로 넣기<small>검사가 다 통과하면 추가 창 없이 넣고 숨겨요 · 알림에서 되돌리기</small></span></label>
        <label class="checkbox_label na_qc_check"><input type="checkbox" class="na_qc_grade" ${g.quickGrade ? 'checked' : ''}><span>원문 대조도 같이<small>${esc(short(aiLabel()))}가 원문과 맞춰 봐요 · 비용 추가</small></span></label>
        <details class="na_qc_more"><summary>자세히 · 모델, 지시문${scenes ? ', 장면 나누기' : ''}</summary>
        <div class="na_qc_rows">${rows.join('')}</div>
        ${askedTo < last ? `<small class="na_qc_note">마지막 ${last - askedTo}개(${last === askedTo + 1 ? `#${last}` : `#${askedTo + 1}–#${last}`})는 지금 장면이라 남겨요</small>` : ''}
        ${scenes ? `<label class="na_qc_sclabel">장면 나누기 <small>한 줄에 장면 하나 · 앞 번호(시작)에서 나눠요 · 줄을 추가하면 나누고, 중간 줄을 지우면 앞 장면에 합쳐요 · 뒤쪽 줄을 지우면 마지막 줄의 끝 번호까지만 압축해요</small></label>
        <textarea class="text_pole na_qc_scenes" rows="${Math.min(10, Math.max(3, n))}" spellcheck="false">${esc(sceneLines)}</textarea>` : ''}
        </details>
      </div>`, '압축하기')) return;
    // the scene list as the user left it: their starts, taken as given; lines deleted off the end stop the run there
    if (scenes && quickScenes !== null && quickScenes.trim() !== sceneLines.trim()) {
        const ed = scenesFromText(items, quickScenes);
        if (ed.list.length) {
            sceneList = ed.list;
            if (ed.items.length < items.length) { items = ed.items; to = items[items.length - 1].i; raw = formatExtract(items, g); }
        }
    }
    // each scene's line as it stands in the list (edited or not): its weight mark goes along to the scene's request (1.0.104)
    const lineNotes = scenes ? new Map(sceneLinesOf(quickScenes !== null ? quickScenes : sceneLines).map(l => [l.start, l.note])) : null;
    const noteFor = lineNotes && sceneList ? new Map(sceneList.map(ch => [ch[0].i, lineNotes.get(ch[0].i) ?? lineNotes.get(ch[0].i + 1) ?? ''])) : null;
    quickBusy = true;
    const runMemo = quickMemo;
    // 원문 대조: with 바로 넣기 its verdict decides whether the summary goes straight in, so it is waited for;
    // otherwise the append window opens at once and the verdict fills its box when it comes
    const gradeNow = !!globalSettings().quickGrade && !!globalSettings().quickAuto;
    const toast = toastr.info(`#${from}–#${to} 요약 중 · 탭을 유지하세요`, '한 번에 압축', { timeOut: 0, extendedTimeOut: 0, tapToDismiss: false });
    let r;
    try {
        r = await (() => compressDraft({ m, g, p, items, grade: gradeNow && !scenes, memo: runMemo, chunks: sceneList, notes: noteFor,
            onStep: (k, total, a, b, stage) => {
                const msg = stage === 'scenes' ? `장면 ${k + 1}/${total} · #${a}–#${b} 쓰는 중` : stage === 'state' ? 'STATE·OPEN 바뀌는 것 정리 중' : stage === 'check' ? '형식 검사 중' : total > 1 ? `#${a}–#${b} 요약 중 ${k + 1}/${total}` : '';
                if (msg) $(toast).find('.toast-message').text(`${msg} · 탭을 유지하세요`);
            } }))();
        // 장면별 writes scene by scene; its sections are checked against the whole range once at the end
        if (scenes && gradeNow && r.text && !r.error) {
            $(toast).find('.toast-message').text('원문 대조 중 · 탭을 유지하세요');
            r.sectionGrades = await gradeSections(c, g, r.text);
        }
    } finally { quickBusy = false; toastr.clear(toast); }
    if (r.error) {
        console.error('[NarrativeArchive] quick compress', r.error);
        toastr.error(String(r.error?.message || r.error), r.doneTo === null ? '한 번에 압축 실패' : `${r.done}/${r.parts}까지 하고 멈췄어요 · #${r.doneTo}까지만 추가 창에 넣어요`);
        if (r.doneTo === null) return;
    }
    const text = auFix(r.text, m);
    if (r.dropped) toastr.info(`모델이 아카이브에 이미 있는 섹션 ${r.dropped}개를 다시 써 와서 뺐어요.`, '한 번에 압축');
    if (!text) return toastr.warning('초안 모델이 빈 답을 줬어요.', '한 번에 압축');
    const upto = r.error ? r.doneTo : to;
    m.lastExport = { from, to: upto, at: Date.now(), how: 'draft' };
    // kept until it goes in, so a lost tab does not cost another request
    m.pendingDraft = { text, from, to: upto, at: Date.now() };
    await saveMeta();
    refreshStatus();
    // 바로 넣기: straight in when every check passes, with a way back; otherwise the window, saying why
    if (globalSettings().quickAuto) {
        const sg = r.sectionGrades;
        const jg = sg ? { grade: sg.some(x => !gradeClean(x)) ? sg.filter(x => !gradeClean(x)).map(x => `[#${x.from}–#${x.to}]${x.error ? ' 채점 못 함:' : ''}\n${x.text}`).join('\n\n') : (sg.length ? '문제 없음' : ''), gradeError: false } : joinGrades(r.grades);
        const res = await autoAppend({ text, end: guessEndNumber(text) ?? upto, expectTo: upto, grade: jg.gradeError ? '' : jg.grade });
        if (res.ok) {
            delete getMeta().pendingDraft; await saveMeta();
            toastr.success(`#${from}–#${res.end} 요약을 아카이브에 넣고 숨겼어요${res.snapAt ? ` <button type="button" class="na_undo_auto" data-at="${res.snapAt}">되돌리기</button>` : ''}`, '바로 넣기', { escapeHtml: false, timeOut: 20000, extendedTimeOut: 10000, closeButton: true, tapToDismiss: false });
            return;
        }
        toastr.info(`확인할 게 있어서 추가 창을 열어요 · ${res.why.join(' · ')}`, '바로 넣기', { timeOut: 8000 });
    }
    const later = globalSettings().quickGrade && !gradeNow
        ? (() => { const live = { onStep: null }; const run = gradeSections(c, g, text, { onStep: (...a) => live.onStep?.(...a) }).then(list => ({ sectionGrades: list }), e => ({ grade: String(e?.message || e), gradeError: true })); run.live = live; return run; })()
        : null;
    await openAppend({ text, end: guessEndNumber(text) ?? upto, expectTo: upto, ...(later ? { gradeLater: later } : r.sectionGrades ? { sectionGrades: r.sectionGrades } : joinGrades(r.grades)) });
    if ((getMeta().boundary ?? -1) >= upto) { delete getMeta().pendingDraft; await saveMeta(); }
}

export async function openWizard() {
    const c = ctx();
    const m = getMeta();
    const g = globalSettings();
    const last = (c.chat?.length || 0) - 1;
    const { from: defFrom, to: defTo } = nextRange(c, m);
    const STEPS = [
        { name: '범위', title: '어디부터 어디까지<br>압축할까요?', sub: '경계선 다음부터 자동으로 채웠어요' },
        { name: '복사', title: '압축할 모델에<br>넘겨 주세요', sub: '지시문과 함께 복사하거나 .txt로 저장해요' },
        { name: '붙여넣기', title: '모델이 준 섹션을<br>붙여넣어 주세요', sub: '파일(.txt·.md)도 돼요' },
        { name: '채점', title: '원문과 맞는지<br>볼까요?', sub: '선택 · 안 해도 돼요' },
        { name: '추가', title: '검사하고<br>아카이브에 넣어요', sub: '번호 검사 · 미리보기를 거쳐 추가하고 끝 번호까지 숨겨요' },
    ];
    let step = 0;
    const $root = $(`
      <div class="na_popup na_v2 na_wiz2">
        <div class="na_wz2_top"><b>압축 마법사</b><span class="na_wz2_count"></span></div>
        <div class="na_wz2_progress">${STEPS.map((x, i) => `<button type="button" data-s="${i}"><i></i><span>${x.name}</span></button>`).join('')}</div>
        <div class="na_wz2_head"><b class="na_wz2_title"></b><small class="na_wz2_sub"></small></div>
        <div class="na_wz2_pane" data-s="0">
          <div class="na_wz3_msgs"></div>
          <div class="na_wz2_range">
            <label><small>부터</small><span>#<input type="number" class="text_pole na_wz_from" min="0" max="${last}" value="${defFrom}"></span></label>
            <span class="na_wz2_arr">${svgA('M5 12h14M13 6l6 6-6 6', 18)}</span>
            <label><small>까지</small><span>#<input type="number" class="text_pole na_wz_to" min="0" max="${last}" value="${defTo}"></span></label>
          </div>
          <label class="na_v2_card na_v2_switchrow"><span>숨긴 메시지 빼기</span><input type="checkbox" class="na_toggle na_wz_hidden"></label>
          <small class="na_v2_note na_wz_info"></small>
          ${auOf(m).on ? `<small class="na_v2_note na_wz_austate">${svgA(ICO_A.check, 12, 3)} <b>AU 채팅</b> · 요약이 본편 뒤 <b>${esc(auOf(m).name)}</b> 묶음으로 이어져요 (도구 → AU 채팅)</small>` : ''}
        </div>
        <div class="na_wz2_pane" data-s="1">
          <select class="text_pole na_wz_prompt"></select>
          <div class="na_v2_card na_wz3_pk"></div>
          <div class="na_v2_row2 na_wz3_hide"><button type="button" class="na_v2_btn na_wz_save">.txt 저장</button><button type="button" class="na_v2_btn primary na_wz_copy">${svgA('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>', 16)}<span>복사</span></button></div>
          <small class="na_v2_note na_wz_copied"></small>
          <button type="button" class="na_linkbtn na_wz3_txt">.txt로 저장</button>
        </div>
        <div class="na_wz2_pane" data-s="2">
          <textarea class="text_pole na_wz_out" rows="10" spellcheck="false" placeholder="## #시작–#끝 — 제목 (날짜, 장소)&#10;PLOT:&#10;- …"></textarea>
          <div class="na_wz2_chips na_wz_outinfo"></div>
          <div class="na_v2_row2">
            <button type="button" class="na_v2_btn na_wz_file_btn">${svgA('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>', 15)}파일 불러오기</button>
            ${draftReady() ? `<button type="button" class="na_v2_btn na_wz_draftbtn" title="${esc(drLabel())}">${svgA('M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z', 15)}초안 모델로 받기</button>` : ''}
          </div>
          <input type="file" class="na_wz_file" accept=".txt,.md,.markdown,text/plain,text/markdown" hidden>
        </div>
        <div class="na_wz2_pane" data-s="3">
          <div class="na_v2_card na_wz3_chk">
            <div><span class="na_wz3_ic">${svgA('M12 5v14M5 12h14', 15)}</span><span><b>지어낸 것</b><small>원문에 없는 사건 · 대사</small></span></div>
            <div><span class="na_wz3_ic">${svgA('<circle cx="12" cy="12" r="8"/>', 15)}</span><span><b>빠진 것</b><small>원문에 있는데 요약에 없는 일</small></span></div>
            <div><span class="na_wz3_ic">${svgA('M6 6l12 12M18 6L6 18', 15)}</span><span><b>틀린 것</b><small>누가 · 언제 · 어디가 다른 곳</small></span></div>
          </div>
          <button type="button" class="na_v2_btn wide na_wz_grade na_wz3_hide">${svgA('<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M9 14l2 2 4-4"/>', 16)}AI로 채점</button>
          <div class="na_ai_box na_wz_gradeout" hidden></div>
        </div>
        <div class="na_wz2_pane" data-s="4">
          <div class="na_v2_card na_wz2_sum"></div>
        </div>
        <span class="na_wz2_fill"></span>
        <div class="na_wz2_nav">
          <button type="button" class="na_v2_btn na_wz2_prev">이전</button>
          <button type="button" class="na_v2_btn primary na_wz2_next"></button>
        </div>
        <button type="button" class="na_linkbtn na_wz2_skip">채점 건너뛰고 바로 추가</button>
        <button type="button" class="na_linkbtn na_wz3_back" hidden>건너뛰고 추가${svgA(ICO_A.right, 15, 2.2)}</button>
      </div>`);
    // (docs/mockups/ext-wizard A) one orange button a step: 복사 copies and moves on, 채점 grades (then moves on); .txt and skipping are links
    const graded = () => !$root.find('.na_wz_gradeout').prop('hidden');
    const nextLabel = () => ['다음 · 복사', '복사하고 다음', '다음 · 채점', graded() ? '다음 · 추가' : '✧ AI로 채점', '아카이브에 추가 창 열기'][step];
    const show = () => {
        $root.find('.na_wz2_count').text(`${step + 1} / ${STEPS.length}`);
        $root.find('.na_wz2_progress button').each(function () { const i = Number(this.dataset.s); $(this).toggleClass('done', i < step).toggleClass('on', i === step); });
        $root.find('.na_wz2_title').html(STEPS[step].title);
        // the paste step names the range it is for: "#35–#58을 압축한 결과 · …"
        const r0 = range();
        $root.find('.na_wz2_sub').text(step === 2 ? `#${r0.from}–#${r0.to}${josaA(r0.to)} 압축한 결과 · ${STEPS[step].sub}` : STEPS[step].sub);
        $root.find('.na_wz2_pane').each(function () { this.hidden = Number(this.dataset.s) !== step; });
        // 채점 (not done yet): 이전 | ✧ AI로 채점 like every other step, 건너뛰고 추가 as the link under them
        const skipPair = step === 3 && !graded();
        $root.find('.na_wz2_prev').prop('hidden', step === 0).text('이전');
        $root.find('.na_wz3_back').prop('hidden', !skipPair);
        $root.find('.na_wz2_nav').removeClass('na_wz3_pair');
        $root.find('.na_wz2_next').text(nextLabel());
        $root.find('.na_wz2_skip').prop('hidden', true); // 채점 has its own 건너뛰고 추가 button now
        if (step === 4) {
            const v = $root.find('.na_wz_out').val().trim(), n = guessEndNumber(v), r = range();
            $root.find('.na_wz2_sum').html(`<div class="na_wz2_sumrow"><span>범위</span><b>#${r.from} – #${r.to}</b></div><div class="na_wz2_sumrow"><span>새 섹션</span><b>${parseSections(v).filter(x => !x.group && !/^(?:STATE|OPEN)\b/.test(x.title)).length}개</b></div><div class="na_wz2_sumrow"><span>끝 번호</span><b>${n !== null ? `#${n}` : '추가 창에서 정해요'}</b></div>`);
        }
    };
    const go = to => {
        if (to > 2 && !$root.find('.na_wz_out').val().trim()) { step = 2; show(); return toastr.info('먼저 모델이 준 결과를 붙여넣어 주세요.'); }
        step = Math.max(0, Math.min(STEPS.length - 1, to)); show();
    };
    $root.on('click', '.na_wz2_progress button', function () { go(Number(this.dataset.s)); });
    $root.find('.na_wz2_prev').on('click', () => go(step - 1));
    $root.find('.na_wz3_back').on('click', () => go(4));
    $root.find('.na_wz2_next').on('click', async () => {
        if (step === STEPS.length - 1) return $root.find('.na_wz_add').trigger('click');
        if (step === 1) { if (await doCopy()) go(2); return; }
        if (step === 3 && !graded()) return grade($root.find('.na_wz2_next'));
        go(step + 1);
    });
    $root.find('.na_wz2_skip').on('click', () => go(4));
    $root.append('<button type="button" class="na_wz_add" hidden></button>');
    // last choice is remembered; "__format" (the default since 1.0.9) copies the format guide with the raw log,
    // "__none" the raw log only
    $root.find('.na_wz_prompt').html(`<option value="__format">형식 안내와 함께</option><option value="__none">원문만</option>${g.prompts.map(p => `<option value="${esc(p.id)}">지시문: ${esc(p.name)}${p.fav ? ' ★' : ''}</option>`).join('')}`)
        .val(g.wizPrompt === '__none' || g.prompts.some(p => p.id === g.wizPrompt) ? g.wizPrompt : '__format');
    $root.find('.na_wz_prompt').on('change', function () { g.wizPrompt = this.value; saveGlobal(); });
    // shared with 압축 → 설정 → 원문 추출
    $root.find('.na_wz_hidden').prop('checked', !!g.skipHidden).on('change', function () { g.skipHidden = this.checked; saveGlobal(); renderPromptSettings(); build(); });
    const range = () => {
        const from = Math.max(0, parseInt($root.find('.na_wz_from').val(), 10) || 0);
        const to = Math.min(last, parseInt($root.find('.na_wz_to').val(), 10));
        return { from, to: Number.isFinite(to) ? to : last };
    };
    let raw = '', full = '', items = [];
    const vars = () => { const { from, to } = range(); return { raw, from: String(from), to: String(to), last_section: referenceSection(m.text), state: splitTail(m.text)[1].trim() || '(없음)', archive: m.text }; };
    const build = async () => {
        const { from, to } = range();
        const all = buildExtract(from, to);
        const hiddenOut = g.skipHidden ? all.filter(x => c.chat[x.i]?.is_system).length : 0;
        items = all.filter(x => !(g.skipHidden && c.chat[x.i]?.is_system)).map(x => ({ ...x, text: cleanMessage(x.text, g) })).filter(x => x.text);
        raw = formatExtract(items, g);
        const pid = $root.find('.na_wz_prompt').val();
        const guide = pid === '__format';
        const p = pid === '__none' || guide ? null : (g.prompts.find(x => x.id === pid) || activePrompt(g));
        // the built-in prompts are not copied out: with one of them picked, the messages go alone (3.238.21)
        const cp = p && !BUILTIN_PROMPTS.has(p.id) ? p : null;
        full = guide ? compressPrompt(FORMAT_GUIDE, vars(), m) : cp ? compressPrompt(cp.text, vars(), m) : raw;
        $root.find('.na_wz_copy span').text(guide ? '형식 안내와 함께 복사' : cp ? '지시문과 함께 복사' : '원문만 복사');
        // the first and last message of the range, a line each; held down they open in full (docs/mockups/ext-wizard B + 가)
        const card = (x, k) => `<div class="na_wz3_msg" data-i="${x.i}" role="button" tabindex="0" title="꾹 누르면 전체 원문"><b>#${x.i} · ${esc(x.name)}</b><span>${esc(x.text.replace(/\s+/g, ' ').slice(0, 140))}</span></div>`;
        $root.find('.na_wz3_msgs').html(!items.length ? '' : items.length === 1 ? card(items[0])
            : `${card(items[0])}<div class="na_wz3_gap"><i></i><span>${items.length > 2 ? `메시지 ${items.length - 2}개` : '바로 다음'}</span><i></i></div>${card(items[items.length - 1])}`);
        const rt = await countTokens(raw), ft = cp ? await countTokens(full) : rt;
        $root.find('.na_wz_info').text(items.length ? `메시지 ${items.length}개${hiddenOut ? ` (숨긴 ${hiddenOut}개 뺌)` : ''} · 원문 약 ${fmt(rt)} 토큰${cp ? ` · 지시문까지 약 ${fmt(ft)} 토큰` : ''}` : '이 범위에 메시지가 없어요.');
        // what goes over: the messages, the instruction, both together
        $root.find('.na_wz3_pk').html(items.length ? `<div><span>원문 메시지</span><small>#${from}–#${to} · ${items.length}개 · ${fmt(rt)} 토큰</small></div>
            <div><span>지시문</span><small>${cp ? `${fmt(Math.max(0, ft - rt))} 토큰` : p ? '기본 지시문은 복사되지 않습니다.' : '없음'}</small></div>
            <div><span>모두</span><b>약 ${fmt(ft)} 토큰</b></div>` : '<div><span>이 범위에 메시지가 없어요</span></div>');
    };
    // hold a message card: the whole message in a sheet from the bottom of the window
    const openMsg = i => {
        const msg = c.chat[i];
        if (!msg) return;
        const $dlg = $root.closest('dialog');
        $dlg.find('.na_wz3_cover').remove();
        const $cv = $(`<div class="na_wz3_cover"><div class="na_wz3_sheet" role="dialog" aria-label="원문"><i class="na_wz3_grip"></i>
            <div class="na_wz3_shead"><b>#${i} · ${esc(msg.name || '')}</b><small>원문</small></div>
            <div class="na_wz3_sbody">${esc(String(msg.mes ?? '').trim())}</div>
            <button type="button" class="na_wz3_sclose">닫기</button></div></div>`);
        $cv.on('click', e => { if (e.target === e.currentTarget || $(e.target).closest('.na_wz3_sclose').length) $cv.remove(); });
        $dlg.append($cv);
    };
    let holdT = null;
    $root.on('pointerdown', '.na_wz3_msg', function () { const i = Number(this.dataset.i); clearTimeout(holdT); holdT = setTimeout(() => openMsg(i), 450); });
    $root.on('pointerup pointerleave pointercancel', '.na_wz3_msg', () => clearTimeout(holdT));
    $root.on('contextmenu', '.na_wz3_msg', e => e.preventDefault());
    $root.on('keydown', '.na_wz3_msg', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMsg(Number(this.dataset.i)); } });
    let t;
    $root.find('.na_wz_from, .na_wz_to, .na_wz_prompt').on('input change', () => { clearTimeout(t); t = setTimeout(build, 250); });
    const remember = async how => { const { from, to } = range(); m.lastExport = { from, to, at: Date.now(), how }; await saveMeta(); refreshStatus(); };
    const doCopy = async () => {
        await build();
        if (!raw) { toastr.info('범위에 메시지가 없어요.'); return false; }
        const ok = await copyText(full, $root.find('.na_wz_out')[0]);
        if (ok) { await remember('copy'); $root.find('.na_wz_copied').text(`복사했어요 · ${timeLabel(Date.now())}`); toastr.success('복사됨 · 압축할 모델에 붙여넣으세요'); } else toastr.warning('복사가 막혀 있어요. .txt 저장을 써 주세요.');
        return ok;
    };
    $root.find('.na_wz_copy').on('click', doCopy);
    $root.find('.na_wz3_txt').on('click', () => $root.find('.na_wz_save').trigger('click'));
    $root.find('.na_wz_draftbtn').on('click', async function () {
        await build();
        if (!raw) return toastr.info('범위에 메시지가 없어요.');
        const $out = $root.find('.na_wz_out');
        if ($out.val().trim() && !await confirm('초안 모델로 받기', '붙여넣은 내용을 새 초안으로 바꿀까요?', '바꾸기')) return;
        // long ranges go in parts, like 한 번에 압축
        const pid = $root.find('.na_wz_prompt').val();
        const p = g.prompts.find(x => x.id === pid) || activePrompt(g);
        const $b = $(this);
        const r = await withSpinner($b, '쓰는 중… 창을 닫지 마세요', () => compressDraft({ m, g, p, items,
            onStep: (k, total, a, b, stage) => {
                const msg = stage === 'check' ? '형식 검사 중' : stage === 'state' ? 'STATE·OPEN 바뀌는 것 정리 중' : total > 1 ? `쓰는 중… ${k + 1}/${total}` : '';
                if (msg) $b.html(`<i class="fa-solid fa-spinner fa-spin"></i> ${msg}`);
            } }));
        if (!r) return;
        if (r.error) toastr.error(String(r.error?.message || r.error), r.doneTo === null ? '초안 모델 실패' : `${r.done}/${r.parts}까지 하고 멈췄어요 · #${r.doneTo}까지만 채웠어요`);
        if (!r.text) return;
        if (r.dropped) toastr.info(`모델이 아카이브에 이미 있는 섹션 ${r.dropped}개를 다시 써 와서 뺐어요.`);
        $out.val(auFix(r.text, m)).trigger('input');
        await remember('draft');
        toastr.success(r.parts > 1 ? `${r.parts}번에 나눠 받은 초안을 채웠어요. 확인하고 다음으로 넘어가세요.` : '초안을 채웠어요. 확인하고 다음으로 넘어가세요.');
    });
    $root.find('.na_wz_save').on('click', async () => { await build(); if (!raw) return; const { from, to } = range(); download(`원문_${chatLabel()}_${from}-${to}.txt`, full); remember('txt'); });
    $root.find('.na_wz_file_btn').on('click', () => $root.find('.na_wz_file').val('').trigger('click'));
    $root.find('.na_wz_file').on('change', async function () {
        const file = this.files?.[0];
        if (!file) return;
        const text = (await file.text()).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
        if (!text) return toastr.warning('빈 파일이에요.');
        const $out = $root.find('.na_wz_out');
        if ($out.val().trim() && !await confirm('불러오기', '붙여넣은 내용을 이 파일 내용으로 바꿀까요?', '바꾸기')) return;
        $out.val(text).trigger('input');
        toastr.success(`불러옴: ${file.name}`);
    });
    $root.find('.na_wz_out').on('input', function () {
        const v = this.value.trim();
        const n = guessEndNumber(v);
        const secsN = parseSections(v).filter(x => !x.group && !/^(?:STATE|OPEN)\b/.test(x.title)).length, hasState = /^# STATE\b/m.test(v);
        // "섹션 2개 · #35–#58 이어짐": the numbered headings' span, and whether they follow on without a gap
        const rs = headingRanges(v).map(x => ({ a: Math.min(x.from, x.to), b: Math.max(x.from, x.to) })).sort((x, y) => x.a - y.a);
        const joined = rs.length && rs.every((x, i) => !i || x.a === rs[i - 1].b + 1);
        const span = rs.length ? ` · #${rs[0].a}–#${Math.max(...rs.map(x => x.b))}${joined ? ' 이어짐' : ` · ${rangeIssues(rs)}`}` : n !== null ? ` · 끝 #${n}` : '';
        const ok = secsN && (!rs.length || joined);
        const chk = svgA(ICO_A.check, 12, 3);
        countTokens(v).then(tk => $root.find('.na_wz_outinfo').html(v ? `<span class="${ok ? 'ok' : secsN ? 'warn' : ''}">${ok ? chk : ''}섹션 ${secsN}개${span}</span>${hasState ? `<span class="ok">${chk}STATE·OPEN</span>` : ''}<span>${fmt(tk)} 토큰</span>` : ''));
        $root.find('.na_wz_gradeout').prop('hidden', true);
    });
    const grade = async $b => {
        const sum = $root.find('.na_wz_out').val().trim();
        if (!sum) return toastr.info('먼저 결과를 붙여넣어 주세요.');
        await build();
        const out = await withSpinner($b, '채점하는 중…', () => askAI(`[RAW LOG]\n${raw}\n\n[SUMMARY]\n${sum}`, { system: AI_SYS_GRADE, maxTokens: 6000 }));
        if (out === null) return;
        const ok = /^\s*문제 없음\.?\s*$/.test(out);
        $root.find('.na_wz_gradeout').prop('hidden', false).toggleClass('na_ai_ok', ok)
            .html(ok ? '<i class="fa-solid fa-circle-check"></i> 원문과 잘 맞아요' : `<div class="na_ai_box_head"><i class="fa-solid fa-clipboard-check"></i> 채점 <span class="na_dim">· 참고용</span></div>${driftHtml(out, m)}`);
        show();
    };
    $root.find('.na_wz_grade').on('click', function () { grade($(this)); });
    $root.on('click', '.na_cite_msg', function () { const n = Number(this.dataset.msg); openSource(n, n, `#${n}`); });
    $root.find('.na_wz_add').on('click', () => {
        const text = $root.find('.na_wz_out').val().trim();
        if (!text) { go(2); return toastr.info('먼저 결과를 붙여넣어 주세요.'); }
        const n = guessEndNumber(text);
        $root.closest('dialog').find('.popup-button-ok').trigger('click');
        setTimeout(() => openAppend({ text, end: n ?? range().to }), 50);
    });
    show();
    await build();
    await c.callGenericPopup($root, c.POPUP_TYPE.TEXT, '', { wide: true, large: false, allowVerticalScrolling: true, leftAlign: true, okButton: '닫기' });
}

// 쌓이면 알려 주기: after a reply, when the messages waiting to be compressed reach the set number, one note that opens
// 한 번에 압축 (or the wizard without a draft model); again only after as many more have piled up
export const NUDGE_CHOICES = { 0: '끄기', 40: '40개마다', 60: '60개마다', 100: '100개마다', 150: '150개마다' };
export const nudgeEvery = () => { const v = globalSettings().compressNudge; return v === undefined || v === null || v === '' ? 60 : Math.max(0, Number(v) || 0); };
const nudged = new Map(); // chat id → waiting count at the last note, this session
export function compressNudge() {
    const every = nudgeEvery();
    const c = ctx();
    if (!every || !(c.chatId || c.getCurrentChatId?.())) return;
    const m = getMeta();
    const { from, to, after, last } = nextRange(c, m, { afterExport: false, pick: false });
    const n = after >= last ? 0 : Math.max(0, to - from + 1);
    const id = String(c.getCurrentChatId?.() || c.chatId);
    const prev = nudged.get(id) || 0;
    if (n < every) { nudged.set(id, 0); return; }
    if (prev && n < prev + every) return;
    nudged.set(id, n);
    toastr.info(`압축할 메시지가 ${n}개 쌓였어요 · #${from}–#${to} · 누르면 압축`, '서사 아카이브', { timeOut: 12000, onclick: () => (draftReady() ? quickCompress() : openWizard()) });
}
