// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// 장면별 압축: the range is cut into scenes of about 20–30 messages (at the tracker's date / place / time jumps, just
// before a user turn), and each scene gets its own request for exactly ONE section. The extension writes the heading
// numbers, so they can't gap or overlap. Each request sees: that scene's raw log on top, the section written just before
// it (so the same moment is not counted twice), the archive's last sections for style, STATE, and the work note.
// STATE · OPEN are updated once at the end, from the new sections, as change lists.

import { loreBlock } from './lore.js';
import { WEATHER as ST_WEATHER, clockTokens, fieldClock } from './phoneparse.js';
import { SECTION_GUARD, aiLabel, askAI, askCompress, drLabel } from './ai.js';
import { ctx, getMeta, globalSettings, saveMeta } from './core.js';
import { formatExtract } from './extract.js';
import { activePrompt, auBlock, auOf, fillPrompt, langBlock, memoBlock, rulesInSystem } from './prompts.js';
import { RANGE_HEAD, headingRanges, parseSections, splitTail, trimEnd } from './sections.js';
import { esc } from './util.js';

export const SCENE_SIZES = { 20: '작게 · 약 20개씩', 30: '보통 · 약 30개씩', 40: '크게 · 약 40개씩' };
export const sceneSize = () => { const v = Number(globalSettings().sceneSize); return v in SCENE_SIZES ? v : 30; };
// 장면별 writes the sections and the STATE changes with the draft model, like every other compression (since 3.87.15)
export const sceneModel = () => 'dr';
export const stateModel = () => 'dr';
export const sceneModelLabel = k => (k === 'ai' ? aiLabel() : drLabel());
const ask = (which, prompt, system = '', guard = null, keepSystem = false) => (which === 'ai' ? askAI(prompt, { system, maxTokens: 12000, guard, keepSystem }) : askCompress(prompt, { system, guard, keepSystem }));

// "<tracker> 🌇 05:48 오후 | 하티르 여드렛날, 2년 | 옴보스 → 서쪽 별채 | ☀️ 맑음 </tracker>": time | date | place | weather.
// Named groups time / date / place / weather; an empty setting means no tracker (cut by message count only).
export const DEFAULT_TRACKER_RE = String.raw`<tracker>[^|\d]*(?<time>\d{1,2}:\d{2}\s*(?:오전|오후|AM|PM|am|pm)?)?[^|]*\|\s*(?<date>[^|]+?)\s*\|\s*(?<place>[^|<]+?)\s*(?:\|\s*(?<weather>[^|<]*?)\s*)?(?:\||</tracker>)`;
// the defaults before (3.96.4 skipped the time; 3.169.52 the weather): a setting saved with one reads as the new one
const OLD_TRACKER_RES = [String.raw`<tracker>[^|]*?(?<time>\d{1,2}:\d{2}\s*(?:오전|오후|AM|PM|am|pm)?)?[^|]*\|\s*(?<date>[^|]+?)\s*\|\s*(?<place>[^|<]+?)\s*(?:\||</tracker>)`,
    String.raw`<tracker>[^|\d]*(?<time>\d{1,2}:\d{2}\s*(?:오전|오후|AM|PM|am|pm)?)?[^|]*\|\s*(?<date>[^|]+?)\s*\|\s*(?<place>[^|<]+?)\s*(?:\||</tracker>)`];
export const trackerRe = () => { const v = globalSettings().trackerRe; return v === undefined || v === null || OLD_TRACKER_RES.includes(v) ? DEFAULT_TRACKER_RE : String(v); };
// a time field's minutes: the one clock reader every field goes by (phoneparse fieldClock), null when the field is no clock
// alone ("15:00 넘어서", "저녁")
const minutes = t => { const c = fieldClock(String(t || '')); return c ? c.h * 60 + c.m : null; };
// a status window that is not <tracker>: one short line of fields ("[ 🌙 오후 8:15 · 12월 9일 (목) · 성 → 병동 · ❄️ -1°C ]")
// or a few "label: value" lines (📅 날짜: … / 📍 장소: …). It needs a time or a date; story prose has long parts and full stops
// (a part that is a clock, maybe with its date, and nothing else: "오후 8:15", "16시 15분 (목)"; never "3시 넘어서")
const stClock = p => !!fieldClock(p);
// (and a part that holds a clock at all, "08:15 넘어서": the line is still a status window, its date and place read, only that
// part no time)
const stClockShape = p => clockTokens(p).length > 0;
const ST_DATE = /\d{1,4}\s*년|\d{1,2}\s*월\s*\d{1,2}\s*일|(?<!\d)\d{4}[-./]\d{1,2}[-./]\d{1,2}(?!\d)|[(（][월화수목금토일][)）]|[월화수목금토일]요일|\d+\s*일\s*(?:째|차)|\bday\s*\d+\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\b|\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i;
const ST_LABELS = [[/^(날짜|일자|요일|일시|date|day)$/i, 'date'], [/^(시간|시각|time)$/i, 'time'], [/^(장소|위치|location|place)$/i, 'place'], [/^(날씨|기온|weather)$/i, 'weather']];
const stClean = t => String(t || '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim();
const stLabel = l => { const mt = stClean(l).match(/^([^:：]{1,12})\s*[:：]\s*(.+)$/); const kind = mt && (ST_LABELS.find(([re]) => re.test(mt[1].trim())) || [])[1]; return kind ? [kind, mt[2].trim()] : null; };
function stFields(parts) {
    const f = { time: '', date: '', place: '', weather: '' };
    const rest = [];
    for (const raw of parts) {
        const lab = stLabel(raw), p = lab ? lab[1] : stClean(raw);
        if (!p && !ST_WEATHER.test(raw)) continue;
        const kind = lab ? lab[0] : /→|->|📍/.test(raw) ? 'place' : stClock(p) ? 'time' : ST_DATE.test(p) ? 'date' : ST_WEATHER.test(raw) ? 'weather' : '';
        // the weather keeps its emoji (a sky may be told by one alone) and every field that names it ("맑음 / 3°C")
        if (kind === 'weather') { const w = lab ? p : String(raw).replace(/\*\*|__|`|\uFE0F/g, '').replace(/\s+/g, ' ').trim(); f.weather = [f.weather, w].filter(Boolean).join(', '); continue; }
        // (a "일시:" or "날짜:" line with a clock in it is the time too: "일시: 2026-11-07 19:30")
        const fc = kind === 'time' || kind === 'date' && lab ? fieldClock(p) : null;
        if (fc) {
            // (the clock as written and the date beside it; a later line's real clock over an earlier "시간: 저녁")
            if (!f.time || f.noClock) { f.time = fc.clock; f.noClock = false; }
            if (fc.date) f.date ||= fc.date;
        }
        // (a "시간:" line that is no clock alone, "3시 넘어서", "저녁", stays as written, with no minutes)
        else if (kind === 'time') { if (!f.time) { f.time = p; f.noClock = true; } }
        else if (kind === 'date') f.date ||= p;
        else if (kind === 'place') f.place ||= p.replace(/\s*(?:->|⇒)\s*/g, ' → ');
        else if (!kind) rest.push(p);
    }
    // no arrow or label: the first short part without numbers is usually the place
    if (!f.place) f.place = rest.find(p => p.length <= 40 && !/\d/.test(p)) || '';
    return f;
}
function autoTracker(text) {
    const lines = String(text || '').replace(/<[^>]+>/g, '\n').split('\n');
    for (let i = 0; i < lines.length; i++) {
        // (a line far longer than a status window, a run of spaces or a block of text, is never read)
        if (lines[i].length > 600) continue;
        const t = lines[i].trim().replace(/^[>*_#\s]+|[*_\s]+$/g, '');
        // "label: value" lines in a row
        if (stLabel(t)) {
            const run = [];
            for (let j = i; j < lines.length && run.length < 10 && stLabel(lines[j].trim()); j++) run.push(lines[j].trim());
            const kinds = new Set(run.map(l => stLabel(l)[0]));
            if (run.length >= 2 && (kinds.has('date') || kinds.has('time'))) return stFields(run);
            continue;
        }
        if (t.length < 8 || t.length > 300 || /^["“「]/.test(t)) continue;
        const wrap = t.match(/^[[【〔(（]\s*([\s\S]+?)\s*[\]】〕)）]$/);
        const parts = (wrap ? wrap[1] : t).split(/\s*[|·•｜ㆍ]\s*|\s+\/\s+/).map(x => x.trim()).filter(Boolean);
        if (parts.length < 2 || parts.length > 10 || parts.some(x => x.length > 60)) continue;
        const has = [{ test: stClockShape }, ST_DATE, ST_WEATHER, /→|->|📍/].map(re => parts.some(x => re.test(x)));
        if (!has[0] && !has[1]) continue;
        const score = has.filter(Boolean).length;
        if (wrap ? score < 2 : score < 3 || parts.length < 3) continue;
        if (!wrap && /[.!?。]$/.test(t)) continue;
        return stFields(parts);
    }
    return null;
}
function readTracker(text, re) {
    const mt = re ? String(text || '').match(re) : null;
    let gr = mt ? { ...(mt.groups || {}) } : autoTracker(text);
    if (!gr) return null;
    // "<tracker> 오후 3:40 | …": the time group holds "3:40", the 오후 sits before it in the same field
    // (its first field is read the way every time field is: "<tracker> 오후 3시 40분 | …" is 15:40, "<tracker> 15:00 넘어서 | …" no
    // minutes)
    // (a regex with no "|" fields, "Clock=…;Date=…", keeps its own time group)
    if (mt && mt[0].includes('|')) { const first = stClean(mt[0].split('|')[0].replace(/<[^>]*>/g, '')); if (gr.time ? first.includes(gr.time.trim()) : fieldClock(first)) gr.time = first; }
    const place = String(gr.place || '').trim();
    const parts = place.split(/\s*(?:→|->|>|\/|·)\s*/).filter(Boolean);
    // the weather: its own group, or any other field of the tracker that names a sky or a temperature
    let weather = String(gr.weather || '').replace(/\uFE0F/g, '').replace(/\s+/g, ' ').trim();
    // the fourth field may be something else (a mood): then the weather is whichever field names a sky
    if (weather && !ST_WEATHER.test(weather)) weather = '';
    if (!weather && mt) {
        const known = [gr.time, gr.date, gr.place].map(v => stClean(v)).filter(Boolean);
        // the fields of the whole tracker (a saved regex may stop at the place), to its closing tag or the end of its line
        const whole = (String(text).slice(mt.index).match(/^[\s\S]*?(?:<\/tracker>|\n|$)/) || [mt[0]])[0];
        weather = whole.replace(/<[^>]*>/g, '').split('|').map(x => x.replace(/\*\*|__|`|\uFE0F/g, '').replace(/\s+/g, ' ').trim()).filter(x => x && ST_WEATHER.test(x) && !known.some(k => x.includes(k) || k.includes(stClean(x)))).join(', ');
    }
    return { date: String(gr.date || '').trim(), city: parts[0] || '', room: parts.slice(1).join(' → '), min: gr.noClock ? null : minutes(gr.time), time: String(gr.time || '').trim(), place, weather };
}
// 상태창 줄 in the settings: the last few status windows the cutter can read, newest first ([] = none found)
export function recentTrackers(n = 5, { re = trackerRe(), chat = ctx().chat || [], visibleOnly = false } = {}) {
    let rx = null;
    try { rx = re ? new RegExp(re, 's') : null; } catch { rx = null; }
    const out = [];
    for (let i = chat.length - 1; i >= 0 && out.length < n; i--) {
        if (visibleOnly && (!chat[i] || chat[i].is_system)) continue;
        const t = readTracker(chat[i]?.mes, rx);
        if (t && (t.date || t.place)) out.push({ i, ...t });
    }
    return out;
}
// a message without the date, time and place of these status windows (recentTrackers), so their words don't pass as
// what the message is about
export function withoutTrackers(text, trackers) {
    let out = String(text || '');
    const vals = [...new Set(trackers.flatMap(t => [t.place, t.city, t.room, t.date, t.time]).filter(Boolean))].sort((x, y) => y.length - x.length);
    for (const v of vals) out = out.split(v).join(' ');
    return out;
}
// how much the story moved between two trackers: 2 = new day, new place or a jump of 3+ hours; 1 = new room; 0 = same scene
function sceneJump(a, b) {
    if (!a || !b) return 0;
    if ((a.date && b.date && a.date !== b.date) || (a.city && b.city && a.city !== b.city)) return 2;
    if (a.min !== null && b.min !== null && Math.abs(b.min - a.min) >= 180) return 2;
    return a.room && b.room && a.room !== b.room ? 1 : 0;
}

// how good a place each message is to start a new part of a long raw log: 0 = never (not a user turn, so the reply would
// leave the turn it answers), 1 = just before a user turn, 2 = and a new room, 3 = and a new day, place or 3+ hours on
export function cutScores(items, { re = trackerRe(), chat = ctx().chat || [] } = {}) {
    let rx = null;
    try { rx = re ? new RegExp(re, 's') : null; } catch { rx = null; }
    const trk = items.map(x => readTracker(chat[x.i]?.mes, rx));
    const before = k => { for (let j = k - 1; j >= 0; j--) if (trk[j]) return trk[j]; return null; };
    const after = k => { for (let j = k; j < items.length; j++) if (trk[j]) return trk[j]; return null; };
    return items.map((x, k) => (k && chat[x.i]?.is_user ? 1 + sceneJump(before(k), after(k)) : 0));
}

// items (in order) → [[items], …]; cuts only just before a user turn, so a reply stays with the turn it answers
export function sceneChunks(items, { size = sceneSize(), re = trackerRe(), chat = ctx().chat || [] } = {}) {
    let rx = null;
    try { rx = re ? new RegExp(re, 's') : null; } catch { rx = null; }
    const min = Math.max(6, Math.round(size * 0.5)), mid = Math.round(size * 0.75), max = Math.round(size * 1.3);
    const trk = items.map(x => readTracker(chat[x.i]?.mes, rx));
    const isUser = k => !!chat[items[k].i]?.is_user;
    // the last tracker before k, and the first from k on
    const before = k => { for (let j = k - 1; j >= 0; j--) if (trk[j]) return trk[j]; return null; };
    const after = k => { for (let j = k; j < items.length; j++) if (trk[j]) return trk[j]; return null; };
    const jumps = items.map((_, k) => (k && isUser(k) ? sceneJump(before(k), after(k)) : 0));
    // a real scene change a little further on (still within the hard cap) is a better place to cut than the size mark
    const changeAhead = (k, start) => { for (let j = k + 1; j < items.length && j - start <= max; j++) if (jumps[j] === 2) return true; return false; };
    const out = [];
    let start = 0, lastUserCut = -1;
    for (let k = 1; k < items.length; k++) {
        const len = k - start;
        if (isUser(k) && len >= min) lastUserCut = k;
        if (!isUser(k)) {
            if (len >= max) { const at = lastUserCut > start ? lastUserCut : k; out.push(items.slice(start, at)); start = at; lastUserCut = -1; }
            continue;
        }
        const jump = jumps[k];
        if ((jump === 2 && len >= min) || (jump === 1 && len >= mid) || (len >= size && !changeAhead(k, start))) { out.push(items.slice(start, k)); start = k; lastUserCut = -1; }
    }
    out.push(items.slice(start));
    // a last scrap folds into the scene before it
    if (out.length > 1 && out[out.length - 1].length < min && out[out.length - 2].length + out[out.length - 1].length <= max) {
        const tail = out.pop(); out[out.length - 1] = out[out.length - 1].concat(tail);
    }
    return out.filter(x => x.length);
}

// the archive's last few numbered sections, whole (style and continuity; marked as already written)
export function lastSections(text, n) {
    const t = splitTail(String(text || ''))[0];
    const secs = parseSections(t).filter(x => !x.group && RANGE_HEAD.test(x.title)).slice(-n);
    return secs.map(x => trimEnd(t.slice(x.start, x.end)).replace(/\n-{3,}\s*$/, '').trim());
}

// a scene's answer → one or two sections; their numbers are checked against the scene: the first starts at its first
// message, the last ends at its last, no gap or overlap between. A split the model numbered wrong is put back to one section.
export const parseSceneAnswer = (out, from, to) => fitBlocks(answerBlocks(out), from, to);
// one scene's sections out of the blocks an answer gave for it: one, or two when the model split it at a turn
export function fitBlocks(blocks, from, to) {
    const secs = blocks.slice(0, 2);
    if (!secs.length) return [];
    if (secs.length === 2) {
        const cut = secs[1].a;
        // the split must fall inside the scene; anything else goes back to one section
        if (Number.isFinite(cut) && cut > from && cut <= to) return [{ ...secs[0], a: from, b: cut - 1 }, { ...secs[1], a: cut, b: to }];
        return [{ title: secs[0].title, a: from, b: to, bullets: [...secs[0].bullets, ...secs[1].bullets] }];
    }
    return [{ ...secs[0], a: from, b: to }];
}
// a group's answer → each scene's sections, in order. A block belongs to the scene its first number falls in; a block
// without numbers goes to the next scene still empty. It stops at the first scene the answer has nothing for
export function groupSections(blocks, ranges) {
    if (ranges.length === 1) return fitBlocks(blocks, ranges[0][0], ranges[0][1]);
    const per = ranges.map(() => []);
    for (const bl of blocks) {
        let k = Number.isFinite(bl.a) ? ranges.findIndex(([a, b]) => bl.a >= a && bl.a <= b) : -1;
        if (k < 0) k = per.findIndex(x => !x.length);
        if (k >= 0) per[k].push(bl);
    }
    const out = [];
    for (const [k, [a, b]] of ranges.entries()) {
        const got = fitBlocks(per[k], a, b);
        if (!got.length) break;
        out.push(...got);
    }
    return out;
}
// an answer's section blocks: [{ title, a, b, bullets }] (a / b null when the heading has no numbers); blocks without bullets are left out
export function answerBlocks(out) {
    // line breaks some relays send as \r or U+2028, and a heading glued to the end of the bullet before it
    const t = String(out || '').replace(/\r\n?|[\u2028\u2029]/g, '\n')
        .replace(/([^\n])[ \t]*(#{2,3}[ \t]+(?:\S{1,12}[ \t])?#\d+[ \t]*[–—~-][ \t]*#?\d+)/g, '$1\n$2')
        .replace(/^```[a-z]*\n?|```\s*$/g, '').trim();
    const blocks = [];
    let cur = null;
    for (const line of t.split('\n')) {
        const h = line.match(/^\s*(?:TITLE\s*:|#{1,3})\s*(.*)$/i);
        if (h && !/^\s*[-*•]\s/.test(line)) {
            let title = h[1].trim(), a = null, b = null;
            const r = title.match(RANGE_HEAD);
            if (r) { a = Math.min(+r[2], +r[4]); b = Math.max(+r[2], +r[4]); title = r[5].replace(/^\s*[—–-]\s*/, '').trim(); }
            cur = { title, a, b, bullets: [] };
            blocks.push(cur);
            continue;
        }
        if (/^\s*[-*•]\s/.test(line)) {
            if (!cur) { cur = { title: '', a: null, b: null, bullets: [] }; blocks.push(cur); }
            cur.bullets.push(`- ${line.replace(/^\s*[-*•]\s*/, '').trim()}`);
        }
    }
    return blocks.filter(x => x.bullets.length);
}

// cuts: <rules> already say where a section turns, so the list is not said twice; a prompt of the user's own gets it here
// what the answer holds, the same words whether one scene goes or several. "Output only" alone told the model to skip the
// plan the closing part asks for (1.0.131)
export const OUTPUT_LINES = 'After the plan, output only, for each section:\n## #<first>–#<last> — <title> (<date>, <place>)\nPLOT:\n- <bullet>\n- <bullet>';
// the plan line: the same words whether one scene goes or several (1.0.130)
export const PLAN_LINE = '- Fill in the plan once for each section.';
export const SCENE_ASK = (from, to, prefix, cuts = false) => `[THIS REQUEST]
Write the section for #${from}–#${to}, the raw log in <raw_log>, following <rules> (ignore what they say about output parts, change lists, scene lists and section counts: here you write the section for this scene and nothing else).
- ONE section: this scene was already cut where the story turns. Write TWO only when the story clearly turns to something else inside it${cuts ? ', as <rules> describe a section' : ' (a new scene opens in another time or place, an arrival or a leaving changes the situation, the mood flips, a conflict breaks out or settles, a decision is made, a secret comes out). What decides is what happens, not how much time has passed'}. The first then covers #${from} up to the turn and the second from the turn to #${to}, with no gap.
${PLAN_LINE}
- <previous_section> is already written and ends right before #${from}: do not repeat its events; carry on from where it stops.
- <recent_archive> and <current_state> are context only: nothing in them goes into this section unless <raw_log> shows it happening.
- <style_sample>, when present, is the voice to write in: how long its sentences run, how it quotes, how it names feelings. Take its voice, never its events or its length.
- <work_note>, when present, is the user's own notes on this story (canon, lines to keep, past mistakes). Follow it.
${OUTPUT_LINES}
(The extension adds the log prefix${prefix ? ` "${prefix}"` : ''} and checks that the sections cover #${from}–#${to} exactly.)`;

// 장면 묶음 (1.0.128): the writer gets a few scenes at a time, each still a section of its own. Given one scene, it took
// that scene for the whole job and wrote it full, a light one as long as a heavy one; given several side by side, it
// sizes them against each other (the 원문 그대로 runs came out the reference's size where the same instruction did not here)
export const BATCH_ASK = (ranges, prefix) => {
    const from = ranges[0][0], to = ranges[ranges.length - 1][1];
    return `[THIS REQUEST]
Write the sections for #${from}–#${to}, the raw log in <raw_log>, following <rules> (ignore what they say about output parts, change lists, scene lists and section counts: here you write these sections and nothing else).
- ${ranges.length} sections, one for each scene, in this order: ${ranges.map(([a, b]) => `#${a}–#${b}`).join(', ')}. The scenes were already cut where the story turns: keep these ranges exactly.
- Size each section on its own: a light scene stays short beside an important one.
${PLAN_LINE}
- <previous_section> is already written and ends right before #${from}: do not repeat its events; carry on from where it stops.
- <recent_archive> and <current_state> are context only: nothing in them goes into these sections unless <raw_log> shows it happening.
- <style_sample>, when present, is the voice to write in: how long its sentences run, how it quotes, how it names feelings. Take its voice, never its events or its length.
- <work_note>, when present, is the user's own notes on this story (canon, lines to keep, past mistakes). Follow it.
${OUTPUT_LINES}
(The extension adds the log prefix${prefix ? ` "${prefix}"` : ''} and checks that the sections cover #${from}–#${to} exactly.)`;
};
// scenes → groups sent together: up to BATCH_SCENES scenes and about BATCH_TOK tokens of raw log. A scene the user marked
// by hand goes alone, with its own length
export const BATCH_TOK = 20000, BATCH_SCENES = 4;
const tokOf = t => Math.ceil(String(t || '').length / 3.6);
export function batchScenes(chunks, { tok = BATCH_TOK, max = BATCH_SCENES, alone = () => false } = {}) {
    const out = [];
    let cur = [], sum = 0;
    for (const ch of chunks) {
        const t = ch.reduce((a, x) => a + tokOf(x.text) + 8, 0), solo = alone(ch);
        if (cur.length && (solo || cur.length >= max || sum + t > tok)) { out.push(cur); cur = []; sum = 0; }
        cur.push(ch); sum += t;
        if (solo) { out.push(cur); cur = []; sum = 0; }
    }
    if (cur.length) out.push(cur);
    return out;
}

// 장면 나누기: the AI 기능 모델 reads the whole stretch once and names where the story turns
export const SCENES_SYS = `GOAL
Find where the story turns in a stretch of role-play, so it can be summarized scene by scene.

YOU GET
- MESSAGES: each starts with [number] and the speaker. The bot plays every non-user character under one name tag.
- EARLIER (sometimes): the messages right before MESSAGES, already divided into scenes. Read them to know where the story stands; no line of yours starts in them.

STEPS
1. Read to the end.
2. A new scene starts where the story turns: time or place changes, the mood flips, a conflict breaks out or settles, someone arrives or leaves, a decision is made, a secret comes out. Another room during the same visit is not a change of place. Not every exchange: a scene usually runs 10–40 messages, and a shorter one is rare unless the story jumps months or years.
3. Where the story jumps months or years ahead, a new scene starts at the message where it lands. Months or years told in passing are a scene of their own. Put "!" right after the number of both. Put "!" too where what happened is undone and the story returns to an earlier moment. Days or weeks, jumped or told in passing, get no "!": step 2 decides as usual.
4. When a change begins with a user's message, the scene starts at that message.
5. Sex is cut like any other scene, wherever the relationship turns. Its line names no act.
6. A scene far longer than the rest is cut once where it turns most, sex included.

OUTPUT
One line per scene, in order: "#<its first message> <what the scene is, under 10 words>", or "#<its first message>! <…>" for a break in time. Without EARLIER, the first line starts at the first message. With EARLIER, it starts at the first message only if the story turns there; otherwise at the first turn after it. Nothing else.`;

// "#23 Set leaves Ombos" lines → [{ start, note, keep }] inside the range, first at its start.
// keep: a break in time, marked "#230! …" (1.0.13): that scene stays its own however short.
// first: false for a later part of a long stretch, where the first message need not start a scene
export function parseScenes(out, from, to, { first = true } = {}) {
    const seen = new Map();
    for (const line of String(out || '').split('\n')) {
        // the number may come in brackets, as the messages do in the raw log ("#[115] …", 1.0.106), or after its weight ("[usual] #115 …")
        const lead = line.match(/^\s*[-*•]?\s*\**\s*(\[\s*(?:minor|usual|major)\s*\])\s*\**\s*(?=#?\[?\d)/i);
        const body = lead ? line.slice(lead[0].length) : line;
        const mt0 = body.match(/^\s*[-*•]?\s*#?\[?(\d+)\]?\s*(!?)(?:\s*[–—~-]\s*#?\[?\d+\]?)?\s*(!?)\s*[:.)·|-]?\s*(.*)$/);
        const mt = mt0 && lead ? [mt0[0], mt0[1], mt0[2], mt0[3], `${lead[1]} ${mt0[4]}`] : mt0;
        if (!mt) continue;
        const n = Number(mt[1]);
        if (n < from || n > to || seen.has(n)) continue;
        seen.set(n, { note: mt[4].trim(), keep: !!(mt[2] || mt[3]) });
    }
    if (first && !seen.has(from)) seen.set(from, { note: '', keep: false });
    return [...seen.entries()].sort((x, y) => x[0] - y[0]).map(([start, v]) => ({ start, note: v.note, keep: v.keep }));
}
// A long stretch is read in parts of about 40,000 tokens (1.0.14): one request over a whole range (170,000 tokens for
// 265 messages) missed turns late in it. Each part starts just before a user turn; with no user turn for half a part
// more, it is cut where it stands
const SCENE_READ_TOK = 40000, SCENE_READ_BACK = 10;
const readTok = t => { const s = String(t), h = (s.match(/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/g) || []).length; return Math.ceil(h + (s.length - h) / 3.6); };
export function sceneReadParts(items, { chat = ctx().chat || [], tok = SCENE_READ_TOK } = {}) {
    const sizes = items.map(x => readTok(x.text) + 8);
    const total = sizes.reduce((a, t) => a + t, 0), n = Math.max(1, Math.ceil(total / tok));
    if (n <= 1) return [items];
    const target = total / n, parts = [];
    let cur = [], acc = 0;
    for (const [k, x] of items.entries()) {
        if (cur.length && parts.length < n - 1 && ((acc >= target && chat[x.i]?.is_user) || acc >= target * 1.5)) { parts.push(cur); cur = []; acc = 0; }
        cur.push(x); acc += sizes[k];
    }
    if (cur.length) parts.push(cur);
    return parts;
}
// onStep(k, n): before each part's request
export async function detectScenes(items, g, onStep = () => {}) {
    const parts = sceneReadParts(items), list = [];
    for (const [k, part] of parts.entries()) {
        onStep(k, parts.length);
        const from = part[0].i, to = part[part.length - 1].i;
        // a later part reads the last messages of the part before it (EARLIER), so its first message starts a scene
        // only where the story turns there
        const back = k ? parts[k - 1].slice(-SCENE_READ_BACK) : [];
        // the list is short, but a model that thinks spends its thinking out of the same limit: at 4,000 a long stretch
        // came back cut in the middle of a line, and the rest was cut by message count (1.0.11)
        const out = await askAI(`${back.length ? `EARLIER:\n${formatExtract(back, g)}\n\n` : ''}MESSAGES #${from}–#${to}:\n${formatExtract(part, g)}`, { system: SCENES_SYS, maxTokens: 16000 });
        const got = parseScenes(out, from, to, { first: !k });
        if (k && !got.length) throw new Error(`#${from}–#${to} 장면 목록을 읽지 못했습니다.`);
        list.push(...got);
    }
    return list.length > 1 || items.length <= sceneSize() * 1.5 ? list : null;
}
// scene starts → item groups: a start on a bot reply moves back to the user turn it answers, a short scene joins the scene
// before it (the section writer can still split it off), a scene far over the size is cut at a user turn.
// Short: under SHORT_SCENE messages. The divider cuts the same stretch whole one time and in two the next; joining here
// makes the list come out the same (1.0.116). Eight, not ten (the low end the divider is told): a scene of eight that
// opens a year later came without its "!" and must not be joined. A scrap under 5 may fill the scene before it up to 1.5
// sizes, as before; a longer short scene only up to one size, so that a row of short scenes does not roll up into one
export const SHORT_SCENE = 8;
export function chunksFromStarts(items, starts, { size = sceneSize(), exact = false, chat = ctx().chat || [] } = {}) {
    const idx = new Map(items.map((x, k) => [x.i, k]));
    const back = k => (!exact && k > 0 && !chat[items[k].i]?.is_user && chat[items[k - 1].i]?.is_user ? k - 1 : k);
    const found = starts.map(s => ({ k: idx.get(s.start ?? s), keep: !!s.keep })).filter(x => x.k !== undefined).map(x => ({ ...x, k: back(x.k) }));
    // a break in time (parseScenes' keep) is never joined to the scene before it
    const kept = new Set(found.filter(x => x.keep).map(x => items[x.k].i));
    const ks = [...new Set([0, ...found.map(x => x.k)])].sort((a, b) => a - b);
    let groups = ks.map((k, j) => items.slice(k, ks[j + 1] ?? items.length)).filter(x => x.length);
    if (exact) return groups;
    const max = Math.round(size * 1.5);
    const merged = [];
    for (const gr of groups) {
        const room = gr.length < 5 ? max : size;
        if (merged.length && gr.length < SHORT_SCENE && !kept.has(gr[0].i) && merged[merged.length - 1].length + gr.length <= room) merged[merged.length - 1] = merged[merged.length - 1].concat(gr);
        else merged.push(gr);
    }
    const out = [];
    for (const gr of merged) {
        if (gr.length <= max) { out.push(gr); continue; }
        // over the cap: the same size cutter, inside this scene
        out.push(...sceneChunks(gr, { size, re: '', chat }));
    }
    return out;
}
// the editable list in the confirm dialog: "#4–#22  Mara locks the door"
export const scenesText = (chunks, notes = new Map()) => chunks.map(c => `#${c[0].i}–#${c[c.length - 1].i}  ${notes.get(c[0].i) || ''}`.trimEnd()).join('\n');
export const startsFromText = text => String(text || '').split('\n').map(l => l.match(/^\s*#?(\d+)/)).filter(Boolean).map(mt => ({ start: Number(mt[1]) }));
// the end number on the last scene line the user left ("#90–#113 Ren packs" → 113), null when it has none
export function endFromText(text) {
    let last = null;
    for (const l of String(text || '').split('\n')) {
        const mt = l.match(/^\s*#?(\d+)(?:\s*[–—~-]\s*#?(\d+))?/);
        if (mt && (!last || Number(mt[1]) >= last.start)) last = { start: Number(mt[1]), end: mt[2] === undefined ? null : Number(mt[2]) };
    }
    return last && last.end !== null && last.end >= last.start ? last.end : null;
}
// the edited list → the messages it covers and their scenes: lines deleted off the end stop the run at the last line's
// end number, a line deleted in the middle joins the scene before it (1.0.2)
export function scenesFromText(items, text) {
    const end = endFromText(text);
    const kept = end === null ? items : items.filter(x => x.i <= end);
    const use = kept.length ? kept : items;
    return { items: use, list: chunksFromStarts(use, startsFromText(text), { exact: true, size: 0, chat: [] }) };
}

export const STATE_SYS = `GOAL
Update the archive's STATE and OPEN for the new sections, as two change lists. You do not rewrite them: the extension applies your lists, and every line you do not list stays exactly as it is.

YOU GET
- <current_state>: the archive's STATE and OPEN now.
- <new_sections>: what happened since, already summarized, with message numbers.
- <work_note> (sometimes): the user's own notes on this story. Follow it.

RULES
- EDIT a STATE line only when the new sections make it untrue or outdated, so an old behavior a later arc changed does not stay in the present tense. Change only what changed and keep the rest of the line word for word; never shorten a line to save space, never merge lines.
- DROP a STATE line only when the story itself has overturned it. What a character realized or resolved not to do stays until the story overturns it. Keep safety lines that lock the current state.
- New and edited lines: per character + relationships + current life. Only changes and tendencies the sections alone do not capture, briefly; do not restate events. Scope principles narrowly ("no commands" ✗ → "no longer dictates her choices or movements" ✓); use "tends to" or "since #n" instead of "now".
- "## Heading" / "## Group" is the one the line sits under, spelled exactly as in <current_state>; leave it out when OPEN has no groups. Do not invent headings.
- OPEN: drop only threads the new sections closed; add threads they opened, short; do not prescribe future actions.
- Copy old lines exactly in EDIT and DROP.

OUTPUT
# STATE CHANGES
ADD ## Heading :: - the new line
EDIT ## Heading :: - the old line ==> - the new line
DROP ## Heading :: - the old line
# OPEN CHANGES
ADD ## Group :: - a new thread
DROP ## Group :: - a closed thread
A list with nothing in it is (none). Nothing else.`;

// an archive with no STATE / OPEN yet (a new chat): the first ones, written in full ({{to}}: the last message covered)
export const STATE_NEW_SYS = `GOAL
Write the archive's first STATE and OPEN from the new sections: where things stand at the end of them.

YOU GET
- <new_sections>: the story so far, already summarized, with message numbers.
- <work_note> (sometimes): the user's own notes on this story. Follow it.

RULES
- STATE: what is true at #{{to}}. One "## Name" part per main character, then "## Relationships", then "## Current situation". Short lines. Only states and tendencies the sections alone do not make plain; do not retell events. A character's reading of something is marked as theirs.
- Scope principles narrowly; use "tends to" or "since #n" instead of "now".
- OPEN: threads still unresolved at #{{to}}, short; do not prescribe future actions. Group them under "## " headings when there are many.
- Same language as the sections.

OUTPUT
# STATE AT #{{to}} (date, part of day, place)
_True at #{{to}}. A character's reading marked as such is not canon._
## <each character>
## Relationships
## Current situation
# OPEN AT #{{to}}
_Unresolved at #{{to}}; check recent messages before treating any as pending._
Nothing else.`;

// a change list as models write its heading ("## STATE CHANGES", "**STATE CHANGES**", "STATE CHANGES:"), made "# STATE CHANGES"
export const normalChangeHeads = t => String(t || '').replace(/^[ \t]*(?:#{1,6}[ \t]*)?\**[ \t]*(STATE|OPEN)[ \t]+CHANGES[ \t]*\**[ \t]*:?[ \t]*\**[ \t]*$/gim, (_, k) => `# ${k.toUpperCase()} CHANGES`);

// 기본's "# 10. STATE and OPEN changes": 장면별 and 작업실 ask for those lists on their own (STATE_SYS), so a scene goes without it (1.0.26)
const STATE_RULES = /\n# \d+\. STATE and OPEN changes\n[\s\S]*?(?=\n# \d+\. )/;
// …and without the lines on how to hand those lists over; the language and the finished ending stay (1.0.73)
const LIST_OUTPUT = /(\n# 1\. Output\n)- \*\*Sections\*\* covering [^\n]*\n(?: {2}- [^\n]*\n)*/;
// the built-in instruction for 원문 그대로 when STATE · OPEN are written once at the end (1.0.119): the STATE rules go, and
// the output line asks for the sections alone. null for a template without both parts (it keeps writing its own lists)
export const SECTIONS_ONLY_LINE = '- **Sections** covering #{{from}}–#{{to}} with no gap or overlap, and nothing else: STATE and OPEN are written afterwards.\n';
export function sectionsOnly(text) {
    const t = String(text || '');
    if (!STATE_RULES.test(t) || !LIST_OUTPUT.test(t)) return null;
    return t.replace(STATE_RULES, '').replace(LIST_OUTPUT, `$1${SECTIONS_ONLY_LINE}`);
}
// the compress instruction as <rules>: the raw log and STATE are sent apart from it
export const rulesText = (p, from, to) => fillPrompt(p.text.replace(STATE_RULES, '').replace(LIST_OUTPUT, '$1'), { raw: '(given above in <raw_log>)', state: '(given above in <current_state>)', from: String(from), to: String(to), last_section: '', archive: '', recent: '' })
    .replace(/<raw_log[^>]*>\s*\(given above in <raw_log>\)\s*<\/raw_log>\s*/, '').replace(/<current_state>\s*\(given above in <current_state>\)\s*<\/current_state>\s*/, '');

// the rules without their closing "# N. Before you write" section, and that section ('' when the template has none)
export function splitCheck(text) {
    const t = String(text || '').trim();
    const at = t.search(/\n# \d+\. Before you write\b/);
    // 상세's closing step asks for a <scenes> list first; read last, it could end up in the answer, so it stays in the rules
    if (at < 0 || /<scenes>/.test(t.slice(at))) return [t, ''];
    return [t.slice(0, at).trim(), t.slice(at).trim()];
}

// an answer whose last bullet stops mid-sentence was cut off on the way (a relay timeout): null, so it is not kept as a section.
// A bullet ends on a full stop, a quote mark, a bracket or a message mark
export const cutOff = secs => (secs.length && !/[.!?…"”’')\]]\s*$/.test(secs[secs.length - 1].bullets.at(-1) || '') ? null : secs);

// 장면의 무게 (1.0.104): the scene divider marks each line [minor] · [usual] · [major], and that mark travels in the scene's
// note, in front of its words, through the list the user can edit. No mark, or any other word, is [usual].
export const WEIGHTS = ['minor', 'usual', 'major'];
export const weightOf = note => { const w = (String(note || '').match(/^[\s*_]*[[(]\s*(minor|usual|major)\s*[\])]/i) || [])[1]; return w ? w.toLowerCase() : 'usual'; };
// '' when the note carries no mark: the scene's writer weighs it then
export const markedWeight = note => (/^[\s*_]*[[(]\s*(minor|usual|major)\s*[\])]/i.test(String(note || '')) ? weightOf(note) : '');
// the last lines a scene's request ends on: this scene's own length, not three to choose from
// the names the plan's Length slot offers
export const WEIGHT_NAME = { minor: 'light', usual: 'usual', major: 'narratively important' };
export const WEIGHT_LINE = {
    minor: 'THIS SCENE IS LIGHT: ABOUT 100 WORDS.',
    usual: 'THIS SCENE IS A USUAL ONE: ABOUT 200 WORDS.',
    major: 'THIS SCENE IS NARRATIVELY IMPORTANT: ABOUT 400 WORDS, UP TO 700.',
};
// the instruction's closing part for one scene. A scene the user marked in the list gets its own length in place of the
// general length line (usually 250, minor 100, important 450 to 800). A closing part without that line (an instruction of the user's own) is left as it is
const LENGTH_LINE = /^- \*\*THIS IS A SUMMARY FOR THE ARCHIVE\.[^\n]*$/m;
export function weighCheck(check, weight = '') {
    const t = String(check || '');
    if (!LENGTH_LINE.test(t) || !WEIGHTS.includes(weight)) return t;
    // the plan's own Length slot says the same: the size is given, not picked (1.0.124)
    return t.replace(LENGTH_LINE, `- **THIS IS A SUMMARY FOR THE ARCHIVE. ${WEIGHT_LINE[weight]}** That is a ceiling, not something to fill.`).replace(/^( {3}\d+\. Length: )\[[^\n]*\]$/m, `$1[${WEIGHT_NAME[weight]}]`);
}
// the count line a scene's answer opens with ("BEATS: 9") → { beats (null when it has none), text (the answer without that line) }
export function takeBeats(out) {
    const t = String(out || '');
    // the line must open with the word itself: a heading ("## #45–#47 — …") is never taken for it
    const mt = t.match(/^([ \t]*(?:\*\*|__)?[ \t]*BEATS[ \t]*(?:\*\*|__)?[ \t]*[:：-][ \t]*(?:\*\*|__)?[ \t]*(\d+)\b[^\n]*)(?:\n+|$)/i);
    return mt ? { beats: Number(mt[2]), text: t.slice(mt[0].length) } : { beats: null, text: t };
}

// the notes of the scenes as they ended up after short scraps were joined to the scene before them: each scene keeps its own
// words, and the heaviest weight of everything that went into it (a [major] scrap joined to a [usual] scene is not lost)
export function notesForChunks(chunks, notes) {
    const starts = [...notes.keys()].sort((a, b) => a - b);
    return new Map(chunks.map(ch => {
        const a = ch[0].i, b = ch[ch.length - 1].i;
        const own = notes.get(a) ?? notes.get(a + 1) ?? '';
        // only marks count: a scene with none is not "usual", it is not weighed yet (its writer will weigh it)
        const marks = [markedWeight(own), ...starts.filter(s => s > a + 1 && s <= b).map(s => markedWeight(notes.get(s)))].filter(Boolean);
        const mine = markedWeight(own);
        const top = marks.length ? WEIGHTS[Math.max(...marks.map(w => WEIGHTS.indexOf(w)))] : '';
        const words = String(own).replace(/^[\s*_]*[[(][^\])]*[\])][\s*_]*/, '');
        // its own mark stays unless a heavier scene was joined to it
        const keep = mine && WEIGHTS.indexOf(top) <= WEIGHTS.indexOf(mine) ? mine : top;
        return [a, keep ? `[${keep}] ${words}`.trim() : words];
    }));
}

// the whole run: sections scene by scene, then the change lists. Same shape as draftCompress's answer.
// notes: Map(first message of a scene → its line in the list, "[minor] …"), for the scene's weight
export async function sceneCompress({ m, g, p, items, onStep = () => {}, memo = '', chunks: given = null, notes = null }) {
    const chunks = given?.length ? given : sceneChunks(items);
    const au = auOf(m);
    const prefix = au.on ? au.name : (headingRanges(splitTail(m.text)[0]).pop()?.prefix || '');
    const tail = splitTail(m.text)[1].trim();
    const note = String(m.workNote || '').trim();
    // the archive's last sections for style; the very last one is also the first scene's <previous_section>
    const recentAll = lastSections(m.text, 4);
    const recentFor = k => (k === 0 ? recentAll.slice(0, -1) : recentAll.slice(-3)).join('\n\n');
    const rulesFor = (from, to) => rulesText(p, from, to);
    const secs = [];
    let prev = recentAll[recentAll.length - 1] || '', doneTo = null, error = null;
    const groups = batchScenes(chunks, { alone: ch => !!markedWeight(notes?.get(ch[0].i)) });
    let at = 0;
    for (const [k, group] of groups.entries()) {
        const part = group.flat();
        const from = part[0].i, to = part[part.length - 1].i;
        const ranges = group.map(ch => [ch[0].i, ch[ch.length - 1].i]);
        onStep(at, chunks.length, from, to, 'scenes');
        at += group.length;
        // the instruction's closing "Before you write" check goes last, after the request, so it is the last thing read
        const [rules, check0] = splitCheck(rulesFor(from, to));
        const check = group.length > 1 ? check0 : weighCheck(check0, markedWeight(notes?.get(from)));
        // 규칙은 시스템 메시지로: the same rules, in the system part instead of <rules>
        const sys = rulesInSystem() ? rules : '';
        // the order of a story preset: the rules first, then the context, the raw log near the end, then the request and the check
        const lore = await loreBlock(formatExtract(part, g));
        const request = group.length > 1 ? BATCH_ASK(ranges, prefix) : SCENE_ASK(from, to, prefix, /Start a new one only where the story turns to something else:/.test(rules));
        const prompt = `${sys ? '[The rules for this job are in the system message. Follow them.]' : `<rules>\n${rules}\n</rules>`}${au.on ? `\n\n${auBlock(m).trim()}` : ''}\n\n<previous_section>\n${prev || '(none: this is the start of the archive)'}\n</previous_section>\n\n<recent_archive>\n${recentFor(k) || '(none)'}\n</recent_archive>${styleBlock(m)}\n\n<current_state>\n${tail || '(none)'}\n</current_state>${note ? `\n\n<work_note>\n${note}\n</work_note>` : ''}${lore}\n\n<raw_log range="#${from}–#${to}">\n${formatExtract(part, g)}\n</raw_log>${memoBlock(memo)}${langBlock(m.text, { tail: false })}\n\n${request}${check ? `\n\n${check}` : ''}`;
        let got;
        // the count line the answer opens with is taken off before the sections are read
        try { got = cutOff(groupSections(answerBlocks(takeBeats(await ask(sceneModel(), prompt, sys, SECTION_GUARD, !!sys)).text), ranges)); }
        catch (e) { error = e; break; }
        // an answer cut off mid-sentence (the connection dropped) or with no bullets: the run stops, and what came before it is kept (1.0.96)
        if (!got) { error = new Error(`#${from}–#${to} 응답이 중간에 끊겼습니다.`); break; }
        if (!got.length) { error = new Error(`#${from}–#${to} 답에 불릿이 없어요`); break; }
        const blocks = got.map(x => `## ${prefix ? `${prefix} ` : ''}#${x.a}–#${x.b} — ${x.title || 'Untitled'}\nPLOT:\n${x.bullets.join('\n')}`);
        secs.push(...blocks);
        prev = blocks[blocks.length - 1];
        // a group that came back short of its last scenes: what it gave is kept and the run stops there
        doneTo = got[got.length - 1].b;
        if (doneTo < to) { error = new Error(`#${doneTo + 1}–#${to} 섹션이 답에 없습니다.`); break; }
    }
    if (!secs.length) return { text: '', dropped: 0, parts: chunks.length, done: 0, doneTo: null, error, grades: [] };
    // STATE · OPEN once, from the new sections (not when a scene failed)
    let changes = '';
    if (!error) {
        onStep(chunks.length, chunks.length, items[0].i, doneTo, 'state');
        changes = await stateFromSections({ m, secs, doneTo, where: '장면별 압축' });
    }
    const text = `${secs.join('\n\n')}${changes ? `\n\n---\n${changes}` : ''}`;
    return { text, dropped: 0, parts: chunks.length, done: secs.length, doneTo, error, grades: [], scenes: chunks.map(c => [c[0].i, c[c.length - 1].i]) };
}

// STATE · OPEN once, from sections just written: change lists against the archive's, or, when it has none yet, the first
// blocks in full. '' when it could not be had (the sections go in alone and STATE stays as it was).
// Both ways of compressing end on this (장면별 since 3.87, 원문 그대로 with the built-in instruction since 1.0.119)
export async function stateFromSections({ m, secs, doneTo, where = '압축' }) {
    const tail = splitTail(m.text)[1].trim();
    const note = String(m.workNote || '').trim();
    const notes = `${note ? `\n\n<work_note>\n${note}\n</work_note>` : ''}${langBlock(m.text)}`;
    let changes = '';
    try {
        if (tail) {
            const out = await ask(stateModel(), `<current_state>\n${tail}\n</current_state>\n\n<new_sections>\n${secs.join('\n\n')}\n</new_sections>${notes}`, STATE_SYS);
            changes = normalChangeHeads(String(out || '').replace(/^```[a-z]*\n?|```\s*$/g, '').trim());
            const at = changes.search(/^# (STATE|OPEN) CHANGES/m);
            changes = at >= 0 ? changes.slice(at) : '';
            if (!changes) toastr.warning('STATE·OPEN 변경 목록을 못 읽었어요 · 섹션만 넣고, STATE는 그대로 남아요', where);
        } else {
            const out = await ask(stateModel(), `<new_sections>\n${secs.join('\n\n')}\n</new_sections>${notes}`, STATE_NEW_SYS.split('{{to}}').join(String(doneTo)));
            const full = String(out || '').replace(/^```[a-z]*\n?|```\s*$/g, '').trim();
            const at = full.search(/^# STATE\b/m);
            changes = at >= 0 ? full.slice(at).trim() : '';
            if (!changes) toastr.warning('STATE·OPEN을 못 읽었어요 · 섹션만 넣어요', where);
        }
    } catch (e) { console.error('[NarrativeArchive] state changes', e); toastr.warning(`STATE·OPEN을 못 받았어요 (${e?.message || e}) · 섹션만 넣고, STATE는 추가 창에서 그대로 남아요`, where); }
    return changes;
}

// 문체 예시: one or two sections the user picked as the voice to write in. Kept as text, so they stay put
// however the archive grows; sent with every scene, after <recent_archive>
export const STYLE_MAX = 2;
export const styleSamples = m => (Array.isArray(m?.styleSamples) ? m.styleSamples.filter(x => x?.text) : []);
export const styleBlock = m => { const xs = styleSamples(m); return xs.length ? `\n\n<style_sample>\n${xs.map(x => x.text).join('\n\n')}\n</style_sample>` : ''; };
export async function openStyleSamples() {
    const c = ctx(), m = getMeta();
    const t = splitTail(String(m.text || ''))[0];
    const secs = parseSections(t).filter(x => !x.group && RANGE_HEAD.test(x.title)).reverse();
    const textOf = x => trimEnd(t.slice(x.start, x.end)).replace(/\n-{3,}\s*$/, '').trim();
    // 직접 넣기 (1.0.64): a section pasted in from anywhere, for a chat whose archive has none to pick yet
    const pastedOld = styleSamples(m).find(x => x.pasted)?.text || '';
    const picked = new Set(styleSamples(m).filter(x => !x.pasted).map(x => x.title));
    const $root = $(`
      <div class="na_popup na_v2 na_ss na_wn">
        <div class="na_v2_title"><b>문체 예시</b><small>마음에 드는 섹션 ${STYLE_MAX}개까지 · 압축할 때 이 목소리로 쓰게 해요</small></div>
        <input type="search" class="text_pole na_ss_find" placeholder="제목으로 찾기">
        <div class="na_ss_list"></div>
        <div class="na_v2_label">직접 넣기</div>
        <textarea class="text_pole na_wn_ta na_ss_paste" rows="5" spellcheck="false" placeholder="섹션 붙여넣기"></textarea>
        <small class="na_v2_note na_ss_info"></small>
      </div>`);
    const draw = () => {
        const q = String($root.find('.na_ss_find').val() || '').trim().toLowerCase();
        $root.find('.na_ss_list').html(secs.filter(x => !q || x.title.toLowerCase().includes(q)).map(x => {
            const first = (textOf(x).split('\n').find(l => /^\s*-\s/.test(l)) || '').replace(/^\s*-\s*/, '');
            return `<label class="na_ss_row${picked.has(x.title) ? ' on' : ''}"><input type="checkbox" data-t="${esc(x.title)}" ${picked.has(x.title) ? 'checked' : ''}><span><b>${esc(x.title)}</b><small>${esc(first.slice(0, 120))}</small></span></label>`;
        }).join('') || '<small class="na_v2_note">섹션이 없어요</small>');
        info();
    };
    const pasted = () => String($root.find('.na_ss_paste').val() || '').trim();
    const count = () => picked.size + (pasted() ? 1 : 0);
    const info = () => $root.find('.na_ss_info').text(count() > STYLE_MAX ? `${STYLE_MAX}개까지 · 직접 넣은 것과 먼저 고른 섹션을 씁니다` : count() ? `${count()}개 골랐어요` : '안 골랐어요 · 그동안은 최근 섹션 문체를 따라가요');
    $root.find('.na_ss_paste').val(pastedOld).on('input', info);
    $root.on('input', '.na_ss_find', draw);
    $root.on('change', '.na_ss_row input', function () {
        const k = this.dataset.t;
        if (this.checked) {
            if (count() >= STYLE_MAX) { this.checked = false; return toastr.info(`${STYLE_MAX}개까지예요. 하나를 먼저 빼 주세요.`, '문체 예시'); }
            picked.add(k);
        } else picked.delete(k);
        draw();
    });
    draw();
    const r = await c.callGenericPopup($root, c.POPUP_TYPE.CONFIRM, '', { wide: true, large: false, allowVerticalScrolling: true, okButton: '저장', cancelButton: '취소' });
    if (!(r === c.POPUP_RESULT.AFFIRMATIVE || r === true)) return;
    // the old sample's text stays when its section is no longer in the archive
    const old = new Map(styleSamples(m).map(x => [x.title, x.text]));
    const own = pasted() ? [{ title: (pasted().match(/^##\s+(.+)$/m) || [])[1] || '직접 넣은 예시', text: pasted(), pasted: true }] : [];
    getMeta().styleSamples = [...own, ...[...picked].map(k => { const x = secs.find(y => y.title === k); return { title: k, text: x ? textOf(x) : old.get(k) || '' }; }).filter(x => x.text)].slice(0, STYLE_MAX);
    await saveMeta();
    $('#na_style_sub').text(styleLabel(getMeta()));
    toastr.success(count() ? '문체 예시를 저장했어요' : '문체 예시를 비웠어요', '문체 예시');
}
export const styleLabel = m => { const xs = styleSamples(m); return xs.length ? xs.map(x => x.title.replace(RANGE_HEAD, '$5').replace(/^\s*[—–-]\s*/, '').replace(/\s*\([^()]*\)\s*$/, '')).join(' · ') : '마음에 드는 섹션 1–2개'; };

// the work note's parts; a line added from the 압축 작업실 goes under one of them
export const NOTE_PARTS = ['Canon', '인용 대사', '실수 목록', '문체'];
// older names a heading may still carry
const NOTE_ALIAS = { 'canon 요지': 'Canon', '살린 줄': '인용 대사' };
export function noteInsert(note, part, line) {
    const n = noteParts(note);
    n.parts[part] = n.parts[part] ? `${n.parts[part]}\n${line}` : line;
    return noteJoin(n);
}

// 작업 노트: the user's handover for this story (canon, lines to keep, past mistakes), sent with every scene.
// Kept with the chat and carried into the next one.
// the note as its four parts (plus whatever sits outside them); headings that are not a part stay inside the part they are in
export function noteParts(note) {
    const acc = Object.fromEntries(NOTE_PARTS.map(x => [x, []])), other = [];
    let cur = null;
    for (const l of String(note || '').split('\n')) {
        const h = l.match(/^#{1,3}\s*(.+?)\s*$/);
        const k = h && (NOTE_PARTS.find(x => x.toLowerCase() === h[1].toLowerCase()) || NOTE_ALIAS[h[1].toLowerCase()]);
        if (k) { cur = k; continue; }
        (cur ? acc[cur] : other).push(l);
    }
    const trim = arr => arr.join('\n').replace(/^\s+|\s+$/g, '');
    return { parts: Object.fromEntries(NOTE_PARTS.map(x => [x, trim(acc[x])])), other: trim(other) };
}
export const noteJoin = ({ parts, other }) => [...(other ? [other] : []), ...NOTE_PARTS.filter(x => parts[x]).map(x => `# ${x}\n${parts[x]}`)].join('\n\n');
const NOTE_HINT = {
    'Canon': '- 이 이야기에서 절대 틀리면 안 되는 사실을 한 줄씩\n- 예: Ren은 Mara보다 열 살 많다',
    '인용 대사': '- 원문 그대로 남길 대사\n- 예: #63 Mara "Then I\'ll wait."',
    '실수 목록': '- 요약이 틀렸던 것과 바른 쪽',
    '문체': '- 섹션 길이, 대사 길이, 제목 모양\n- 예: 대사는 섹션당 한두 개, 짧게',
    '기타': '- 네 칸 밖에 있던 내용',
};

// 작업 노트: the user's handover for this story, in four parts picked from the row on top. Sent with every scene;
// kept with the chat and carried into the next one.
// 개발자 모드 · 장면 목록 (1.0.62): a scene list put in by hand, used in place of 장면 읽기. It lives in the chat.
const SCENE_LINE = /^\s*#?(\d+)(?:\s*[–—~-]\s*#?(\d+))?\s*(.*)$/;
export const sceneLines = text => String(text || '').split('\n').map(l => l.match(SCENE_LINE)).filter(Boolean).map(mt => ({ start: Number(mt[1]), end: mt[2] === undefined ? null : Number(mt[2]), note: mt[3].trim() }));
export const pastedScenes = (m = getMeta()) => (m?.sceneList?.on && sceneLines(m.sceneList.text).length ? String(m.sceneList.text) : '');
// the list against the messages about to be compressed: lines that are already behind them are skipped, the rest are
// taken as given, and the run stops at the list's last end number. null when no line reaches these messages
export function scenesFromPasted(items, text) {
    if (!items.length) return null;
    const lo = items[0].i, hi = items[items.length - 1].i;
    // a line whose first message is not among them (empty, left out) starts at the next one that is
    const lines = sceneLines(text).filter(l => (l.end ?? l.start) >= lo && l.start <= hi)
        .map(l => ({ ...l, at: items.find(x => x.i >= l.start && x.i <= (l.end ?? l.start))?.i })).filter(l => l.at !== undefined);
    if (!lines.length) return null;
    const got = scenesFromText(items, lines.map(l => `#${l.at}${l.end === null ? '' : `–#${l.end}`}`).join('\n'));
    return { ...got, notes: new Map(lines.map(l => [l.at, l.note])) };
}
const sceneListLabel = text => { const ls = sceneLines(text); return ls.length ? `장면 ${ls.length}개 · #${ls[0].start}–#${ls[ls.length - 1].end ?? ls[ls.length - 1].start}` : ''; };
export function syncSceneList(m = getMeta()) {
    const s = m?.sceneList || {}, label = sceneListLabel(s.text);
    $('#na_scenelist_sub').text(label || '직접 넣은 목록대로 압축');
    $('#na_scenelist_on').prop('hidden', !(s.on && label));
}
export async function openSceneList() {
    const c = ctx(), s = getMeta().sceneList || {};
    const $root = $(`
      <div class="na_popup na_v2 na_wn na_sl">
        <div class="na_v2_title"><b>장면 목록</b><small>한 줄에 장면 하나 · 이 채팅에 저장</small></div>
        <div class="na_v2_card na_v2_list"><label class="na_cp_row"><span class="na_cp_txt"><span>이 목록대로 압축</span><small>장면 읽기 생략</small></span><input type="checkbox" class="na_toggle na_sl_on"></label></div>
        <textarea class="text_pole na_wn_ta na_sl_ta" rows="12" spellcheck="false" placeholder="#0–#21  …"></textarea>
        <div class="na_v2_row2"><button type="button" class="na_v2_btn na_sl_paste">붙여넣기</button><button type="button" class="na_v2_btn na_sl_clear">비우기</button></div>
        <small class="na_v2_note na_sl_info"></small>
      </div>`);
    const $ta = $root.find('.na_sl_ta').val(String(s.text || ''));
    $root.find('.na_sl_on').prop('checked', !!s.on);
    const info = () => $root.find('.na_sl_info').text(sceneListLabel($ta.val()) || '비어 있음');
    $ta.on('input', info);
    $root.find('.na_sl_clear').on('click', () => { $ta.val(''); info(); });
    $root.find('.na_sl_paste').on('click', async () => {
        try { $ta.val(await navigator.clipboard.readText()); info(); }
        catch { toastr.warning('클립보드를 읽을 수 없습니다. 칸에 직접 붙여 넣으세요.'); }
    });
    info();
    const r = await c.callGenericPopup($root, c.POPUP_TYPE.CONFIRM, '', { wide: true, large: false, allowVerticalScrolling: true, okButton: '저장', cancelButton: '취소' });
    if (!(r === c.POPUP_RESULT.AFFIRMATIVE || r === true)) return;
    const m = getMeta(), text = String($ta.val() || '').replace(/\s+$/, '');
    m.sceneList = { on: !!$root.find('.na_sl_on').prop('checked'), text };
    await saveMeta();
    syncSceneList(m);
    toastr.success('장면 목록을 저장했습니다.');
}

export async function openWorkNote() {
    const c = ctx(), m = getMeta();
    const note = noteParts(m.workNote);
    const tabs = () => [...NOTE_PARTS, ...(note.other ? ['기타'] : [])];
    let cur = NOTE_PARTS[0];
    const $root = $(`
      <div class="na_popup na_v2 na_wn">
        <div class="na_v2_title"><b>작업 노트</b><small>장면별 압축 · 작업실에서 장면마다 같이 보내요 · 이 채팅에 저장되고 다음 채팅으로 이어져요</small></div>
        <div class="na_v2_seg na_wn_seg"></div>
        <textarea class="text_pole na_wn_ta" spellcheck="false"></textarea>
        <div class="na_v2_row2"><button type="button" class="na_v2_btn na_wn_file_btn">.md · .txt 불러오기</button><button type="button" class="na_v2_btn na_wn_clear">이 칸 비우기</button></div>
        <input type="file" class="na_wn_file" accept=".md,.txt,text/plain,text/markdown" hidden>
        <small class="na_v2_note na_wn_info"></small>
      </div>`);
    const $ta = $root.find('.na_wn_ta');
    const get = k => (k === '기타' ? note.other : note.parts[k]);
    const set = (k, v) => { if (k === '기타') note.other = v; else note.parts[k] = v; };
    const lines = v => String(v || '').split('\n').filter(l => l.trim()).length;
    const drawTabs = () => $root.find('.na_wn_seg').html(tabs().map(k => `<button type="button" data-k="${k}" class="${k === cur ? 'on' : ''}">${k}${lines(get(k)) ? `<small>${lines(get(k))}</small>` : ''}</button>`).join(''));
    const info = () => { const v = noteJoin(note); $root.find('.na_wn_info').text(v.trim() ? `전체 약 ${v.length.toLocaleString()}자` : '비어 있어요'); };
    const show = k => { cur = k; $ta.val(get(k)).attr('placeholder', NOTE_HINT[k] || ''); drawTabs(); };
    $ta.on('input', () => { set(cur, String($ta.val() || '').replace(/\s+$/, '')); drawTabs(); info(); });
    $root.on('click', '.na_wn_seg button', function () { show(this.dataset.k); $ta.trigger('focus'); });
    $root.find('.na_wn_file_btn').on('click', () => $root.find('.na_wn_file').val('').trigger('click'));
    $root.find('.na_wn_file').on('change', async function () {
        const f = this.files?.[0];
        if (!f) return;
        // a whole note: its "# Canon" … headings fill the parts, the rest goes to 기타
        const got = noteParts((await f.text()).replace(/\r\n/g, '\n'));
        Object.assign(note.parts, got.parts); note.other = got.other;
        show(tabs().includes(cur) ? cur : NOTE_PARTS[0]); info();
    });
    $root.find('.na_wn_clear').on('click', () => { set(cur, ''); show(cur); info(); });
    show(cur); info();
    const r = await c.callGenericPopup($root, c.POPUP_TYPE.CONFIRM, '', { wide: true, large: false, allowVerticalScrolling: true, okButton: '저장', cancelButton: '취소' });
    if (!(r === c.POPUP_RESULT.AFFIRMATIVE || r === true)) return;
    const v = noteJoin(note).trim();
    getMeta().workNote = v;
    await saveMeta();
    $('#na_worknote_sub').text(v ? `있음 · 약 ${v.length.toLocaleString()}자 · 장면마다 같이 보내요` : '이 이야기의 인수인계 · canon · 인용 대사 · 이전 실수 · 장면마다 같이 보내요');
    toastr.success(v ? '작업 노트를 저장했어요' : '작업 노트를 비웠어요');
}
