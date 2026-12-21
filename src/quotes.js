// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// Quote bank and voice fingerprints.

import { loreBlock } from './lore.js';
import { aiLabel, askAI, withSpinner } from './ai.js';
import { ctx, getMeta, saveMeta } from './core.js';
import { applyInjection, extraBlocks } from './inject.js';
import { KW_STOP } from './keywords.js';
import { castNames, currentCast, inCast } from './knowledge.js';
import { syncPanel } from './panel.js';
import { cleanMessage } from './extract.js';
import { exFace, faceHtml, nameKey, peopleList } from './people.js';
import { offstageSet } from './recall.js';
import { mountSectionPicker } from './picker.js';
import { headingRanges, parseSections, sectionKey, splitTail } from './sections.js';
import { sceneChunks } from './scenes.js';
import { SVG_B, svgA, svgB } from './theme.js';
import { confirm, countTokens, esc, fmt } from './util.js';

// who says the quote that follows `before`: "Name:" → Name; "Name said/told …" → Name;
// "He told Name" → the first name earlier on the line (not the one being spoken to); else the nearest name
export const SPEECH = 'said|says|told|tells|asked|asks|answered|replied|whispered|murmured|snapped|added|called|warned|admitted|insisted|thought|wrote';
export function guessSpeaker(before, names) {
    const isName = w => names.has(w) && !KW_STOP.has(w);
    const colon = before.match(/([A-Z][a-z][A-Za-z'’]*)['’]?s?\s*:\s*$/);
    if (colon && isName(colon[1])) return colon[1];
    const verbs = [...before.matchAll(new RegExp(`\\b([A-Z][a-z][A-Za-z'’]*)\\s+(?:\\w+ly\\s+)?(?:${SPEECH})\\b`, 'g'))];
    const lastVerb = verbs[verbs.length - 1];
    if (lastVerb && isName(lastVerb[1])) return lastVerb[1];
    const all = [...before.matchAll(/\b([A-Z][a-z][A-Za-z'’]*)\b/g)].map(x => x[1].replace(/['’]s$/, '')).filter(isName);
    if (lastVerb && /^(He|She|They|It)$/.test(lastVerb[1])) {
        const head = before.slice(0, lastVerb.index);
        const earlier = [...head.matchAll(/\b([A-Z][a-z][A-Za-z'’]*)\b/g)].map(x => x[1].replace(/['’]s$/, '')).filter(isName);
        if (earlier.length) return earlier[earlier.length - 1];
    }
    return all.length ? all[all.length - 1] : '?';
}

// quoted lines in the archive with a guessed speaker
export function archiveQuotes(m) {
    const names = new Set([...m.text.matchAll(/[a-z,;]\s+([A-Z][a-z][A-Za-z'’]*)/g)].map(x => x[1].replace(/['’]s$/, '')));
    const out = [];
    const secs = parseSections(m.text).filter(x => !x.group);
    for (const s of secs) {
        const body = m.text.slice(s.start, s.end);
        for (const line of body.split('\n')) {
            for (const mt of line.matchAll(/["“]([^"“”]{15,400})["”]/g)) {
                out.push({ who: guessSpeaker(line.slice(0, mt.index), names), text: mt[1].trim(), src: s.title });
            }
        }
    }
    const seen = new Set();
    return out.filter(q => !seen.has(q.text) && seen.add(q.text));
}

// characters the user never wants in the bank (e.g. their own persona)
export const quoteExcluded = m => new Set((Array.isArray(m.quoteExclude) ? m.quoteExclude : []).map(x => String(x).toLowerCase()));
export const isExcluded = (m, who) => quoteExcluded(m).has(String(who).toLowerCase());

// ticked lines, up to N per speaker, only for people in the story now (an absent character's voice is wasted tokens)

export const AI_SYS_QUOTES = `GOAL
Collect VOICE SAMPLES for a role-play: lines in quotation marks that show HOW a character talks (their rhythm, word choice, attitude).
The user will pick from your list, so list every good one. Do not cut the list short.

YOU GET
SECTIONS of a story archive, written in the third person. Lines people said are inside quotation marks.

STEP 1. Read every section, all the way to the last one. Do not stop early.

STEP 2. For each quoted line, find who SAID it. Be careful, the archive is third person:
- The speaker is the one doing the speaking verb (said, told, asked, answered, whispered, swore, warned, thought…), NOT the person spoken to.
    "Ivo told Ren, \"…\"" → Ivo
    "Ren asked him, \"…\"" → Ren
- "she" / "he" / "they": look at the sentences around it to find who that is.
    "Mara turned to Ivo. She said, \"…\"" → Mara
- A name followed by a colon owns the line after it.
    "Ren: \"…\"" → Ren
- One bullet can quote two different people. Decide for each quote separately.
    "Ivo refused, \"…\"; Ren laughed, \"…\"" → first Ivo, second Ren
- A line someone repeats, reads out, or remembers from another person belongs to the person who first said it, and only if the archive makes that clear.
- If you cannot tell who said it, skip it. Never guess.

STEP 3. Keep only lines that are good voice samples. If SKIP THESE SPEAKERS is given, leave out every line by those speakers.
KEEP: lines that sound like that person and still make sense on their own.
SKIP:
- one- or two-word lines ("Yes." "Go.")
- lines that only explain the plot
- lines that make no sense without the scene around them
- labels, titles, names of places or things in quotation marks (those are not speech)

STEP 4. Copy each kept line EXACTLY as written in the archive: same words, same punctuation. Leave out the quotation marks. Never write new lines or fix the wording.

OUTPUT: nothing else, one line each, exactly like this
<speaker> | <the line>
Example:
Ivo | You can hate me tomorrow. Tonight you eat.
Ren | I'm not afraid of you, I'm afraid of the quiet.
Use the archive's own spelling of names. If there are no good lines, write exactly: none`;

// normalise a quote for matching against the archive
export const quoteKey = t => String(t).replace(/[“”„"]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();

// ---- voice fingerprint: a few speech rules per character, drawn from that character's lines in the quote bank
export const AI_SYS_VOICE = `GOAL
Write a speech guide for one character: 4 to 7 rules that let another writer make NEW lines sound like this character.
Use only the LINES you are given.

YOU GET
- NAME: the character.
- LINES: things this character said in the story, one per line.

STEPS
1. Read all the LINES. Look for habits that show up in at least 2 lines. Check:
   sentence length and rhythm · how they address others (names, titles, pet names) · orders, questions or statements ·
   formal or casual · words, images or topics they come back to · humor · what they never say · how feelings leak out.
2. For each habit write ONE rule: a full English sentence saying what the character does when they talk.
   Concrete enough to imitate ("Answers questions with a question"), not a label ("Questions").
3. After the rule, add one short example copied word for word from the LINES, in parentheses and quotes.
   Leave the example out if no line fits.
4. Before the rule put one Korean tag in square brackets:
   길이 · 명령 · 질문 · 호칭 · 존댓말 · 반말 · 감정 · 유머 · 반복 · 말버릇 · 비유 · 조건 · 금기 · 침묵.
5. Drop rules any character could have ("speaks naturally", "shows emotion"). Keep the 4 to 7 strongest.

DO NOT
- No headings, numbering, bold, or labels such as "Pattern:", "Rule:", "Verb start:".
- No personality, looks or plot. Only how they speak.
- No catchphrases that are not in the LINES.

EXAMPLE
NAME: Ivo
LINES:
Sit. Eat. We talk after.
You think I'd let you walk there alone? Funny.
Mara. Look at me. Breathe.
I said I'd come back. I came back.
If you fall, I catch you. That's the deal.
Answer:
- [길이] Speaks in very short sentences, often two or three words. ("Sit. Eat.")
- [명령] Gives orders instead of asking. ("Mara. Look at me. Breathe.")
- [호칭] Says the other person's name alone before an important line. ("Mara. Look at me.")
- [유머] Hides worry behind dry one-word sarcasm. ("Funny.")
- [반복] Repeats his own words back to make a point. ("I said I'd come back. I came back.")
- [조건] States promises as plain if-then terms. ("If you fall, I catch you.")

OUTPUT
4 to 7 lines and nothing before or after them. Every line exactly like:
- [태그] Rule sentence. ("example")`;

// keeps the "- [태그] rule" lines; tolerates numbering, bold and "Pattern:"-style labels, drops a rule cut off mid-sentence
export function voiceRules(out) {
    const rules = String(out || '').split('\n').map(l => l.trim())
        .filter(l => /^([-*•]|\d+[.)])\s+\S/.test(l))
        .map(l => l.replace(/^([-*•]|\d+[.)])\s+/, '').replace(/\*\*/g, '').replace(/^(\[[^\]]{1,8}\]\s*)?(pattern|rule|habit|verb start|example)\s*:\s*/i, '$1').trim())
        .filter(l => l.replace(/^\[[^\]]*\]\s*/, '').length >= 12);
    const cut = l => { const q = (l.match(/["“”]/g) || []).length, open = (l.match(/\(/g) || []).length - (l.match(/\)/g) || []).length; return q % 2 === 1 || open > 0 || !/[.!?)"”'’。]$/.test(l); };
    if (rules.length && cut(rules[rules.length - 1])) rules.pop();
    return rules.map(l => `- ${l}`);
}

// ---- voice sheet: a constant core, speech rules and real lines, from the character card and the chat itself
// (hidden messages too, spread over the whole story) as well as the quote bank. The samples must be in the chat word for word.
export const AI_SYS_VOICE2 = `GOAL
Write the notes another writer needs to go on writing one character of a long role-play the way they have been written so far: who they are, how they sound, and a few of their real lines.

YOU GET
- NAME: the character.
- CARD (sometimes): the character card written by the user. It wins when it and the chat disagree on who the character is.
- STORY PARTS: the story in order, cut where its archive sections or its scenes end. Under each part, a line or two this character said or did there, with message numbers.
- ARCHIVE LINES (sometimes): quotes of this character from the story archive.

STEPS
1. PERSON: 4 to 6 lines that stay true for this character in any scene. Cover what drives them, what they want and what they fear, where they are soft and where they are hard, how they act toward the user's character and toward everyone else, and the lines they will not cross. Write each as something they do: "Teases when worried instead of saying so", not "Caring". Keep only what the CARD says or at least two parts show. When something about them changed from the early parts to the late ones, write it as it is now and from which part. No plot, no events, no looks.
2. VOICE: 4 to 7 rules for how they talk. Check: sentence length and rhythm · speech level, formal or casual · first-person word · how they address each person (names, titles, pet names) · orders, questions or statements · words and images they come back to · humor · how feelings leak out · what they never say.
   Each rule: one Korean tag in square brackets, then one full English sentence saying what they do, then one short example copied word for word from the lines, in parentheses and quotes. Leave the example out if no line fits.
   Tags: 길이 · 명령 · 질문 · 호칭 · 존댓말 · 반말 · 1인칭 · 감정 · 유머 · 반복 · 말버릇 · 비유 · 조건 · 금기 · 침묵.
3. LINES: up to 5 of this character's own lines that a reader would know as theirs even with the name hidden, taken from different parts. Copy each one exactly as it stands: same language, same spelling, same punctuation. Prefer lines spoken to someone over lines that explain the plot. One or two sentences each, no longer.

DO NOT
- No rules any character could have ("speaks naturally", "shows emotion").
- No catchphrases or lines that are not in what you got.
- No headings other than the three below, no bold, no numbering.

OUTPUT: exactly this, nothing before or after
PERSON:
- <line>
VOICE:
- [태그] Rule sentence. ("example")
LINES:
- "<line copied exactly>"`;

const normQ = s => String(s).normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();
const sameName = (a, b) => { const x = nameKey(a), y = nameKey(b); return !!x && !!y && (x === y || x.split(/\s+/)[0] === y.split(/\s+/)[0]); };

// what the character said in the chat: each quote goes to the name mentioned last before it (the message's speaker
// when no name is near); a message of theirs with no quotes counts whole
function linesOf(m, who) {
    const c = ctx();
    const chat = c.chat || [];
    const off = offstageSet(chat);
    const names = [...new Set([...castNames(m), ...peopleList(m).map(p => p.name), c.name1, who].filter(Boolean))];
    const out = [];
    chat.forEach((x, i) => {
        if (!x || x.is_user || off.has(i)) return;
        const text = cleanMessage(String(x.mes || ''), { stripTags: true });
        if (text.length < 8) return;
        const own = sameName(x.name, who);
        const quotes = [...text.matchAll(/["“「『]([^"“”」』\n]{4,300})["”」』]/g)];
        if (!quotes.length) { if (own) out.push({ i, text: text.slice(0, 600), q: 0 }); return; }
        if (!own && !text.includes(who.split(/\s+/)[0])) return;
        const got = [];
        for (const mt of quotes) {
            const before = text.slice(Math.max(0, mt.index - 160), mt.index);
            let best = null, at = -1;
            for (const n of names) { const k = before.lastIndexOf(n); if (k > at) { at = k; best = n; } }
            if (best ? sameName(best, who) : own) got.push(mt[0]);
        }
        if (got.length) out.push({ i, text: got.join(' ').slice(0, 600), q: got.join('').length });
    });
    return out;
}

// the story's parts, in order: the archive's numbered sections of this chat, then the rest cut into scenes the way
// 장면별 압축 cuts them (trackers, or message count). With no archive yet the whole chat is scenes.
export function storyParts(m) {
    const c = ctx();
    const chat = c.chat || [];
    const rs = headingRanges(splitTail(m.text)[0]);
    const cur = rs.length ? rs[rs.length - 1].prefix : '';
    const parts = rs.filter(r => r.prefix === cur).map(r => ({ a: Math.min(r.from, r.to), b: Math.max(r.from, r.to), how: 'sec' })).filter(p => p.a < chat.length);
    const after = parts.length ? Math.max(...parts.map(p => p.b)) : -1;
    const rest = chat.flatMap((x, i) => (i > after && x ? [{ i, name: x.name, text: String(x.mes || '') }] : []));
    if (rest.length) for (const sc of sceneChunks(rest)) if (sc.length) parts.push({ a: sc[0].i, b: sc[sc.length - 1].i, how: 'scene' });
    return parts;
}

// a line or two from every part, the ones with the most of their own speech; at most 40 in all
export function chatSamples(m, who, max = 40) {
    const all = linesOf(m, who);
    const parts = storyParts(m).map(p => ({ ...p, lines: all.filter(x => x.i >= p.a && x.i <= p.b) })).filter(p => p.lines.length);
    const per = parts.length * 2 <= max ? 2 : 1;
    let use = parts;
    if (parts.length > max) { const step = parts.length / max; use = Array.from({ length: max }, (_, k) => parts[Math.floor(k * step)]); }
    const picked = use.map(p => ({ ...p, lines: [...p.lines].sort((x, y) => y.q - x.q || y.text.length - x.text.length).slice(0, per).sort((x, y) => x.i - y.i) }));
    return { parts: picked, items: picked.flatMap(p => p.lines), total: all.length };
}

// the card of the character this chat is with, when the name matches
function cardOf(who) {
    const c = ctx();
    const ch = c.characters?.[c.characterId];
    if (!ch || !sameName(ch.name, who)) return '';
    const part = (label, t) => (String(t || '').trim() ? `${label}:\n${String(t).trim().slice(0, 2500)}` : '');
    return [part('Description', ch.description), part('Personality', ch.personality), part('Example dialogue', ch.mes_example)].filter(Boolean).join('\n\n');
}

export function parseSheet(out) {
    const parts = { CORE: [], SPEECH: [], SAMPLES: [] };
    const alias = { PERSON: 'CORE', VOICE: 'SPEECH', LINES: 'SAMPLES', CORE: 'CORE', SPEECH: 'SPEECH', SAMPLES: 'SAMPLES' };
    let cur = null;
    for (const raw of String(out || '').split('\n')) {
        const l = raw.trim().replace(/\*\*/g, '');
        const h = l.match(/^#*\s*(PERSON|VOICE|LINES|CORE|SPEECH|SAMPLES)\s*:?\s*$/i);
        if (h) { cur = alias[h[1].toUpperCase()]; continue; }
        if (cur) parts[cur].push(l);
    }
    const bullets = ls => ls.filter(l => /^[-*•]\s+\S/.test(l)).map(l => l.replace(/^[-*•]\s+/, '').trim());
    return {
        core: bullets(parts.CORE).filter(l => l.length >= 10).slice(0, 8),
        rules: voiceRules((parts.SPEECH.length ? parts.SPEECH : String(out || '').split('\n')).join('\n')),
        samples: bullets(parts.SAMPLES).map(l => l.replace(/^["“「『]+|["”」』]+$/g, '').trim()).filter(Boolean),
    };
}

export async function makeVoice(m, who) {
    const bank = [...new Set((m.quotes || []).filter(q => q.who === who).map(q => q.text))].slice(0, 80);
    const { parts, items } = chatSamples(m, who);
    const card = cardOf(who);
    if (items.length + bank.length < 3) throw new Error(`${who}: 채팅이나 대사 은행에 대사가 3개는 있어야 말투를 볼 수 있어요`);
    const prompt = `NAME: ${who}${card ? `\n\nCARD:\n${card}` : ''}\n\nSTORY PARTS:\n${parts.map((p, k) => `[part ${k + 1} · #${p.a}–#${p.b}]\n${p.lines.map(x => `[#${x.i}] ${x.text}`).join('\n')}`).join('\n\n') || '(none)'}${bank.length ? `\n\nARCHIVE LINES:\n${bank.join('\n')}` : ''}`;
    const lore = await loreBlock(`${who}\n${card}`, { budget: 800 });
    // room for models that think before answering (their thinking counts against the limit and cut the rules short)
    const ask = extra => askAI(`${prompt}${lore}${extra}`, { system: AI_SYS_VOICE2, maxTokens: 8000 });
    let sh = parseSheet(await ask(''));
    if (sh.rules.length < 3) sh = parseSheet(await ask('\n\nYour last answer was cut off or not in the format. Answer again with the three parts PERSON:, VOICE:, LINES: exactly as asked, nothing else.'));
    if (!sh.rules.length) throw new Error(`${who}: 모델 답에서 규칙을 못 찾았어요. 다시 눌러 주세요`);
    // a sample is kept only when the chat or the bank really has it
    const src = [...items.map(x => x.text), ...bank].map(normQ);
    const samples = [...new Set(sh.samples)].filter(q => normQ(q).length >= 4 && q.length <= 240 && src.some(x => x.includes(normQ(q)))).slice(0, 5);
    m.voice = m.voice && typeof m.voice === 'object' ? m.voice : {};
    m.voice[who] = { text: sh.rules.slice(0, 8).join('\n'), core: sh.core.map(l => `- ${l}`).join('\n'), samples, n: bank.length, chat: items.length, parts: parts.length, card: !!card, at: Date.now() };
}

// how many lines a character has to make a sheet from: the quote bank, and their own messages in the chat
export function voiceSources(m) {
    const counts = new Map();
    for (const x of m.quotes || []) if (x.who && x.who !== '?' && !isExcluded(m, x.who)) counts.set(x.who, (counts.get(x.who) || 0) + 1);
    const c = ctx(), off = offstageSet(c.chat || []);
    (c.chat || []).forEach((x, i) => {
        if (!x || x.is_user || off.has(i) || !x.name || isExcluded(m, x.name)) return;
        const k = [...counts.keys()].find(w => sameName(w, x.name)) || x.name;
        counts.set(k, (counts.get(k) || 0) + 1);
    });
    return counts;
}

export async function openQuotes() {
    const c = ctx();
    const m = getMeta();
    m.quotes = Array.isArray(m.quotes) ? m.quotes : [];
    const $root = $(`
      <div class="na_popup na_v2 na_qb_root" aria-label="대사 은행">
        <div class="na_v2_tabs na_qb_tabs" role="tablist"><button type="button" data-p="quotes" class="on">대사 <span class="na_qb_nq"></span></button><button type="button" data-p="voice">말투 지문 <span class="na_qb_nv"></span></button></div>
        <div class="na_qb_pane" data-pane="voice" hidden><div class="na_v2 na_vc_body"></div></div>
        <div class="na_qb_pane na_v2 na_qb2" data-pane="quotes">
        <div class="na_v2_row2">
          <button type="button" class="na_v2_btn primary na_qb_ai" title="AI가 고른 섹션을 읽고 인물별 대사를 모아요">AI로 모으기</button>
          <button type="button" class="na_v2_btn na_qb_find" title="아카이브의 따옴표 대사를 AI 없이 모아요">아카이브에서 모으기</button>
        </div>
        <div class="na_qb_pickhost"></div>
        <div class="na_search_wrap na_qb2_search">${svgB(SVG_B.mag, 16)}<input type="search" class="text_pole na_search na_qb_q" placeholder="인물 · 대사로 찾기"></div>
        <div class="na_qb_excl">
          <span class="na_qb_excl_label">제외 인물</span>
          <span class="na_qb_excl_chips"></span>
          <button type="button" class="na_qb_excl_plus" title="대사를 모으거나 주입하지 않을 인물">+ 추가</button>
          <input type="text" class="text_pole na_qb_excl_in" placeholder="이름" enterkeyhint="done" hidden>
          <button type="button" class="na_v2_pillbtn na_qb_excl_add" hidden>추가</button>
        </div>
        <div class="na_qb_list"></div>
        <button type="button" class="na_linkbtn na_danger na_qb_clear">${svgB(SVG_B.trash, 13)} 모은 대사 전체 삭제</button>
        </div>
      </div>`);
    // ---- 말투 지문 pane: one open card, the rest as rows; characters with enough lines but no fingerprint as dashed rows
    let vOpen = null, vEdit = null, vSkip = new Set();
    const FP_ICON = '<path d="M12 11v4M8.5 8.5A5 5 0 0 1 17 12v2M7 12c0 2 .5 4 1.5 5.5M12 6.5a5.5 5.5 0 0 0-2 .4M15.5 16.5c-.3 1-.7 1.8-1.2 2.5M4.5 9A8 8 0 0 1 19 7.5M20 12v1"/>';
    const parseRule = l => {
        let t = l.replace(/^[-*•]\s*/, '').trim();
        const tag = (t.match(/^\[([^\]\n]{1,10})\]\s*/) || [, ''])[1];
        t = t.replace(/^\[[^\]\n]{1,10}\]\s*/, '');
        const ex = t.match(/\s*\(\s*((?:["“][^"”]+["”][\s.,…]*)+)\)\s*\.?\s*$/);
        return { tag, rule: ex ? t.slice(0, ex.index).replace(/[\s,.]+$/, '') + '.' : t, ex: ex ? ex[1].trim() : '' };
    };
    const renderVoice = () => {
        const voice = m.voice && typeof m.voice === 'object' ? m.voice : {};
        const counts = voiceSources(m);
        const whos = Object.keys(voice).sort((a, b) => (counts.get(b) || 0) - (counts.get(a) || 0));
        const missing = [...counts].filter(([who, n]) => n >= 3 && !voice[who]).map(([who]) => who);
        vOpen = whos.includes(vOpen) ? vOpen : whos[0] || null;
        const $b = $root.find('.na_vc_body');
        // collapsed rows sit together in gap-6 groups, around the open card
        const rowsHtml = list => (list.length ? `<div class="na_vc_rows">${list.join('')}</div>` : '');
        const before = [], after = [];
        let card = '';
        whos.forEach(who => { const v = voice[who], n = counts.get(who) || 0, rules = String(v.text || '').split('\n').map(l => l.trim()).filter(Boolean);
            if (who !== vOpen) { (card ? after : before).push(`<button type="button" class="na_v2_card na_vc_row" data-who="${esc(who)}">${faceHtml(who, 32)}<span class="na_vc_who1">${esc(who)} <small>· 규칙 ${rules.length}개</small></span>${svgB(SVG_B.right, 16)}</button>`); return; }
            card = `
            <div class="na_v2_card na_vc_card" data-who="${esc(who)}">
              <div class="na_vc_head">${faceHtml(who, 40)}<span class="na_vc_who"><b>${esc(who)}</b><small>${v.chat !== undefined ? `${v.card ? '캐릭터 카드, ' : ''}${v.parts ? `이야기 ${v.parts}부분의 ` : '채팅 '}${v.chat}곳${v.n ? `, 대사 은행 ${v.n}줄` : ''}로 만듦` : `대사 ${v.n || '?'}개로 만듦 · 다시 만들면 성격과 옮긴 대사도 넣어요`}</small></span><button type="button" class="na_v2_pillbtn na_vc_make" ${n >= 3 ? '' : 'disabled'}>${svgB(SVG_B.redo, 13)}다시</button></div>
              ${vEdit === who
                ? `<small class="na_v2_note">성격 · 한 줄에 하나</small><textarea class="text_pole na_vc_core" rows="${Math.min(8, String(v.core || '').split('\n').length + 1)}" spellcheck="false">${esc(v.core || '')}</textarea><small class="na_v2_note">말버릇 · 한 줄에 규칙 하나 · [태그]는 주입할 땐 빠져요</small><textarea class="text_pole na_vc_text" rows="${Math.min(10, rules.length + 2)}" spellcheck="false">${esc(v.text)}</textarea>`
                : `${String(v.core || '').trim() ? `<div class="na_vc_core_view"><span class="na_vc_sub">성격</span>${String(v.core).split('\n').map(l => l.replace(/^[-*•]\s*/, '').trim()).filter(Boolean).map(l => `<div class="na_vc_coreline">${esc(l)}</div>`).join('')}</div><span class="na_vc_sub">말버릇</span>` : ''}<div class="na_vc_rules">${rules.map(l => { const r = parseRule(l); return `<div class="na_vc_rule">${r.tag ? `<span class="na_vc_tag">${esc(r.tag)}</span>` : ''}<span><span>${esc(r.rule)}</span>${r.ex ? `<i>${esc(r.ex)}</i>` : ''}</span></div>`; }).join('')}</div>${v.samples?.length ? `<span class="na_vc_sub">그대로 옮긴 대사</span><div class="na_vc_samples">${v.samples.map(q => `<i>“${esc(q)}”</i>`).join('')}</div>` : ''}`}
              <div class="na_vc_foot"><button type="button" class="na_linkbtn na_vc_edit">${vEdit === who ? '그만 고치기' : '직접 고치기'}</button><button type="button" class="na_linkbtn na_danger na_vc_del">지우기</button></div>
            </div>`; });
        after.push(...missing.map(who => `<div class="na_v2_card na_vc_row dashed" data-who="${esc(who)}" title="대사 ${counts.get(who)}개">${faceHtml(who, 32)}<span class="na_vc_who1">${esc(who)} <small>· 아직 없음</small></span><button type="button" class="na_vc_make na_vc_mk">만들기</button></div>`));
        // no fingerprint yet (docs/mockups/ext-voice B+D): a welcome card like the 대사 tab's. People with enough lines are chips
        // (tap to leave one out) over one 만들기 button; with nobody to make it from, the button goes to the 대사 tab instead.
        // A faded Claude card shows what comes out. The switch and the long note wait until there is something to inject.
        if (!whos.length) {
            vSkip = new Set([...vSkip].filter(w => missing.includes(w)));
            const pick = missing.filter(w => !vSkip.has(w));
            $b.html(`<div class="na_v2_card na_kn3_hello"><span class="na_kn3_big">${svgA(FP_ICON, 26, 1.8)}</span>
                <b>아직 말투 지문이 없어요</b>
                ${missing.length
                    ? `<small>모은 대사로 인물마다 말버릇을 정리해서<br>RP 모델이 그 말투를 따라 하게 해요</small>
                       <div class="na_vc3_chips">${missing.map(w => `<button type="button" class="na_vc3_chip${vSkip.has(w) ? '' : ' on'}" data-who="${esc(w)}" aria-pressed="${!vSkip.has(w)}">${faceHtml(w, 24)}<em>${esc(w)}</em><small>${counts.get(w)}</small></button>`).join('')}</div>
                       <button type="button" class="na_kn3_make na_vc3_go" ${pick.length ? '' : 'disabled'}>✧ 지문 ${pick.length}개 만들기</button>`
                    : `<small>대사가 3개 넘게 모인 인물부터 만들 수 있어요</small>
                       <button type="button" class="na_kn3_make na_vc3_toq">대사 모으러 가기</button>`}</div>
              <div class="na_kn3_sect"><span>이렇게 정리돼요</span><small>예시</small></div>
              <div class="na_v2_card na_vc_card na_vc3_ex">
                <div class="na_vc_head">${exFace('Claude', 40)}<span class="na_vc_who"><b>Claude</b><small>예시 · 대사 12개로 만듦</small></span></div>
                <span class="na_vc_sub">성격</span><div class="na_vc3_core">조심스럽지만 솔직해요</div>
                <span class="na_vc_sub">말버릇</span>
                <div class="na_vc_rules"><div class="na_vc_rule"><span class="na_vc_tag">말끝</span><span><span>“~요”로 부드럽게 끝내요</span><i>“확인해 볼게요.”</i></span></div>
                  <div class="na_vc_rule"><span class="na_vc_tag">습관</span><span><span>틀릴 수 있다고 먼저 말해요</span><i>“틀렸으면 말해 줘요.”</i></span></div></div>
              </div>`);
            return;
        }
        $b.html(`
          <label class="na_v2_card na_v2_switchrow"><span class="na_vc_sw"><b>조용히 주입</b><small>“본문에서 언급하지 말 것”을 붙여 보내요<span class="na_vc_tok"></span></small></span><input type="checkbox" class="na_toggle na_vc_inject" ${m.voiceInject ? 'checked' : ''}></label>
          ${rowsHtml(before)}${card}${rowsHtml(after)}
          ${missing.length > 1 ? `<button type="button" class="na_v2_btn primary wide na_vc_all"><i class="fa-solid fa-fingerprint"></i> 없는 지문 ${missing.length}개 한꺼번에 만들기</button>` : ''}
          <small class="na_v2_foot">캐릭터 카드 · 대사 은행 · 아카이브를 읽고 만들어요 · 모델 ${esc(aiLabel())}</small>`);
        const blk = extraBlocks({ ...m, knowInject: false, voiceInject: true });
        if (blk) countTokens(blk).then(t => $b.find('.na_vc_tok').text(` · 약 ${fmt(t)} 토큰`));
    };
    const render = () => {
        const q = $root.find('.na_qb_q').val().trim().toLowerCase();
        const by = new Map();
        m.quotes.forEach((x, i) => { if (q && !`${x.who} ${x.text}`.toLowerCase().includes(q)) return; if (!by.has(x.who)) by.set(x.who, []); by.get(x.who).push({ x, i }); });
        const cast = currentCast(m);
        $root.find('.na_qb_clear').prop('hidden', !m.quotes.length);
        const ex = Array.isArray(m.quoteExclude) ? m.quoteExclude : [];
        $root.find('.na_qb_excl_chips').html(ex.map(n => `<span class="na_pchip na_qb_exchip">${esc(n)}<button type="button" class="na_qb_unex" data-n="${esc(n)}" title="다시 모으기" aria-label="다시 넣기">×</button></span>`).join(''));
        $root.find('.na_qb_nq').text(m.quotes.length || '');
        $root.find('.na_qb_nv').text(Object.keys(m.voice || {}).length || '');
        renderVoice();
        const gbtns = (who, xs) => `<span class="na_qb_gbtns" data-who="${esc(who)}">
              ${who !== '?' ? `<button type="button" class="na_icon na_icon_sm na_qb_gexcl" title="이 인물 빼기 (대사 지우고 앞으로도 안 모음)" aria-label="이 인물 빼기">${svgB(SVG_B.userx, 15)}</button>` : ''}
              ${xs.length ? `<button type="button" class="na_icon na_icon_sm na_qb_gdel" title="이 인물 대사 모두 지우기" aria-label="이 인물 대사 모두 지우기">${svgB(SVG_B.trash, 15)}</button>` : ''}
            </span>`;
        const rows = xs => `<div class="na_qb_rows">${xs.map(({ x, i }) => `<div class="na_qb_row" data-i="${i}">
              <div class="na_qb_text"><span>“${esc(x.text)}”</span><div class="na_qb_src">${esc(String(x.src || '').slice(0, 50).replace(/\s+[—–]\s+/, ' · '))}</div></div>
              <input type="text" class="text_pole na_qb_whoin" value="${esc(x.who === '?' ? '' : x.who)}" placeholder="누구?" title="말한 사람">
              <button type="button" class="na_icon na_icon_sm na_qb_del" title="빼기" aria-label="빼기">${svgB(SVG_B.x, 13, 2.2)}</button>
            </div>`).join('')}</div>`;
        // unknown speaker: one dashed row; opens into the editable lines
        const unkOpen = qbUnkOpen || !!q;
        const group = ([who, xs]) => (who === '?' ? `
          <div class="na_qb_group na_qb_unknown${unkOpen ? ' open' : ''}">
            <div class="na_qb_unkrow" role="button" tabindex="0" aria-expanded="${unkOpen}"><span>말한 사람 모름 <b>${xs.length}</b>개 · ${unkOpen ? '누구인지 적어 주세요' : '눌러서 고쳐 주세요'}</span>${unkOpen ? gbtns(who, xs) : ''}${svgB(SVG_B.right, 15, 2.2, 'na_qb_unkchev')}</div>
            ${unkOpen ? rows(xs) : ''}</div>` : `
          <div class="na_qb_group ${!inCast(cast, who) ? 'na_qb_away' : ''}"><div class="na_qb_who">${faceHtml(who, 26)}<b>${esc(who)}</b><span class="na_qb_n">대사 ${xs.length}개</span>${!inCast(cast, who) ? '<span class="na_qb_awaytag" title="STATE의 인물 제목과 최근 섹션 4개에 안 나와요. 다시 나오면 말투 지문이 자동으로 들어가요">지금 안 나옴</span>' : ''}${m.voice?.[who] ? '<span class="na_qb_fp">지문 있음</span>' : ''}
            ${gbtns(who, xs)}</div>
            ${rows(xs)}</div>`);
        // nothing gathered yet (docs/mockups/ext-quotes A+C): the welcome card like 누가 아는가, and faded speech bubbles as the
        // example (played by Claude · GPT · Gemini, so nobody takes them for the story's own lines)
        const none = !m.quotes.length;
        $root.find('.na_qb2').toggleClass('na_qb3_new', none);
        if (none) return $root.find('.na_qb_list').html(`<div class="na_v2_card na_kn3_hello"><span class="na_kn3_big na_qb3_big">&ldquo;</span>
            <b>아직 모은 대사가 없어요</b><small>아카이브를 읽고 인물마다 한 말을 모아요<br>모은 대사로 말투 지문을 만들어요</small>
            <button type="button" class="na_kn3_make na_qb3_make">✧ AI로 모으기</button>
            <button type="button" class="na_linkbtn na_qb3_find">AI 없이 아카이브에서 모으기</button></div>
          <div class="na_kn3_sect"><span>이렇게 모여요</span><small>예시</small></div>
          <div class="na_qb3_ex">${[['Claude', '그건 제가 확인해 볼게요.', '#1–#12'], ['GPT', '물론이죠! 바로 해 볼게요.', '#13–#29'], ['Gemini', '흥미로운 질문이네요.', '#13–#29']]
              .map(([w, t, at], i) => `<div class="na_qb3_bub${i % 2 ? ' r' : ''}">${exFace(w, 26)}<div><span>“${esc(t)}”</span><small>${esc(w)} · ${at}</small></div></div>`).join('')}</div>`);
        $root.find('.na_qb_list').html(by.size ? [...by].sort((a, b) => (a[0] === '?') - (b[0] === '?') || b[1].length - a[1].length).map(group).join('') : '<div class="na_empty">찾는 대사가 없어요</div>');
    };
    let qbUnkOpen = false;
    $root.on('click', '.na_qb_unkrow', function (e) { if ($(e.target).closest('.na_qb_gbtns').length) return; qbUnkOpen = !$(this).closest('.na_qb_group').hasClass('open'); render(); });
    $root.on('keydown', '.na_qb_unkrow', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $(this).trigger('click'); } });
    render();
    const save = async () => { await saveMeta(); applyInjection(); syncPanel(); render(); };
    $root.find('.na_qb_q').on('input', render);
    $root.on('click', '.na_qb_tabs button', function () {
        const p = this.dataset.p;
        $root.find('.na_qb_tabs button').each(function () { $(this).toggleClass('on', this.dataset.p === p); });
        $root.find('.na_qb_pane').each(function () { this.hidden = this.dataset.pane !== p; });
    });
    $root.on('change', '.na_vc_inject', async function () { m.voiceInject = this.checked; await save(); });
    $root.on('click', '.na_vc_row:not(.dashed)', function () { vOpen = String($(this).data('who')); vEdit = null; renderVoice(); });
    $root.on('click', '.na_vc_row.dashed', function (e) { if (!$(e.target).closest('.na_vc_make').length) $(this).find('.na_vc_make').trigger('click'); });
    $root.on('click', '.na_vc_edit', function () { const who = String($(this).closest('.na_vc_card').data('who')); vEdit = vEdit === who ? null : who; renderVoice(); });
    $root.on('change', '.na_vc_text', async function () {
        const who = String($(this).closest('.na_vc_card').data('who'));
        const v = this.value.trim();
        if (v) m.voice[who] = { ...m.voice[who], text: v }; else delete m.voice[who];
        // the editor stays open: "그만 고치기" right after typing must close it, not reopen it
        await save();
    });
    $root.on('change', '.na_vc_core', async function () {
        const who = String($(this).closest('.na_vc_card').data('who'));
        if (!m.voice[who]) return;
        m.voice[who] = { ...m.voice[who], core: this.value.split('\n').map(l => l.trim()).filter(Boolean).map(l => (/^[-*•]\s/.test(l) ? l : `- ${l}`)).join('\n') };
        await save();
    });
    $root.on('click', '.na_vc_del', async function () {
        const who = String($(this).closest('.na_vc_card').data('who'));
        if (!await confirm('말투 지문 지우기', `${esc(who)}의 말투 지문을 지울까요?`, '지우기', { danger: true })) return;
        delete m.voice[who]; await save();
    });
    $root.on('click', '.na_vc_make', async function () {
        const who = String($(this).closest('[data-who]').data('who'));
        const ok = await withSpinner($(this), '만드는 중…', async () => { await makeVoice(m, who); return true; });
        if (ok) { vOpen = who; await save(); toastr.success(`${who}: 말투 지문을 만들었어요${m.voiceInject ? '' : '. "조용히 주입"을 켜면 RP 모델에 들어가요'}`); }
    });
    const makeMany = async ($b, todo) => {
        let done = 0;
        await withSpinner($b, '만드는 중…', async () => {
            for (const who of todo) { $b.html(`<i class="fa-solid fa-spinner fa-spin"></i> ${esc(who)} (${done + 1}/${todo.length})`); await makeVoice(m, who); done++; await saveMeta(); }
        });
        await save();
        if (done) toastr.success(`말투 지문 ${done}개를 만들었어요${m.voiceInject ? '' : '. "조용히 주입"을 켜면 RP 모델에 들어가요'}`);
    };
    $root.on('click', '.na_vc3_chip', function () {
        const who = String($(this).data('who'));
        if (vSkip.has(who)) vSkip.delete(who); else vSkip.add(who);
        renderVoice();
    });
    $root.on('click', '.na_vc3_go', async function () {
        const counts = voiceSources(m), voice = m.voice || {};
        const todo = [...counts].filter(([who, n]) => n >= 3 && !voice[who] && !vSkip.has(who)).map(([who]) => who);
        if (todo.length) await makeMany($(this), todo);
    });
    $root.on('click', '.na_vc3_toq', () => $root.find('.na_qb_tabs [data-p=quotes]').trigger('click'));
    $root.on('click', '.na_vc_all', async function () {
        const counts = voiceSources(m);
        const voice = m.voice || {};
        // only the missing ones
        const todo = [...counts].filter(([who, n]) => n >= 3 && !voice[who]).map(([who]) => who);
        if (!todo.length) return toastr.info(counts.size ? '새로 만들 지문이 없어요. 인물 카드의 "다시"로 하나씩 다시 만들 수 있어요.' : '대사가 3개 이상인 인물이 없어요.');
        await makeMany($(this), todo);
    });
    $root.on('change', '.na_qb_whoin', async function () { m.quotes[Number($(this).closest('.na_qb_row').data('i'))].who = this.value.trim() || '?'; await save(); });
    $root.on('click', '.na_qb_del', async function () { m.quotes.splice(Number($(this).closest('.na_qb_row').data('i')), 1); await save(); });
    $root.find('.na_qb_clear').on('click', async () => {
        if (!await confirm('전체 삭제', `모은 대사 ${m.quotes.length}개를 모두 지울까요? 되돌릴 수 없어요. (아카이브 본문은 그대로예요)`, '지우기', { danger: true })) return;
        m.quotes = []; m.quoteMined = [];
        await save();
        toastr.success('대사 은행을 비웠어요');
    });
    $root.find('.na_qb_find').on('click', async () => {
        const have = new Set(m.quotes.map(q => q.text));
        const found = archiveQuotes(m).filter(q => !have.has(q.text) && !isExcluded(m, q.who));
        if (!found.length) return toastr.info('새로 모을 대사가 없어요.');
        m.quotes.push(...found.map(q => ({ ...q, on: false })));
        await save();
        toastr.success(`${found.length}개 모았어요. 말한 사람은 짐작이라 틀릴 수 있어요. 고치거나 "AI로 모으기"를 써 보세요.`);
    });
    // lines the model returned → verified candidates (must appear verbatim in one of the sections it read)
    const readPicks = (out, secs) => {
        const bodies = secs.map(x => quoteKey(m.text.slice(x.start, x.end)));
        const picks = [], made = [];
        for (const line of out.split('\n')) {
            const mt = line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').match(/^\[?([^|\]]{1,40}?)\]?\s*\|\s*(.+)$/);
            if (!mt) continue;
            const who = mt[1].trim(), text = mt[2].trim().replace(/^["“”'‘’]+|["“”'‘’]+$/g, '').trim();
            const k = quoteKey(text);
            if (!who || k.length < 4) continue;
            const at = bodies.findIndex(b => b.includes(k));
            if (at < 0) { made.push(text); continue; } // not in what it read: made up or changed
            picks.push({ who, text, src: secs[at].title });
        }
        return { picks, made };
    };
    // excluded characters: their lines are removed and never gathered or injected
    const exclude = async name => {
        name = String(name).trim();
        if (!name || name === '?') return;
        m.quoteExclude = [...new Set([...(m.quoteExclude || []), name])];
        const before = m.quotes.length;
        m.quotes = m.quotes.filter(q => !isExcluded(m, q.who));
        if (m.voice) for (const who of Object.keys(m.voice)) if (isExcluded(m, who)) delete m.voice[who];
        await save();
        toastr.success(`${name}: 제외 인물로 정했어요${before - m.quotes.length ? ` · 대사 ${before - m.quotes.length}개 지움` : ''}`);
    };
    // mobile keyboards often send no "Enter" key (IME composing / keyCode 229), so take the button, Enter and change
    const addExcluded = async () => {
        const $in = $root.find('.na_qb_excl_in');
        const v = String($in.val() || '').trim();
        if (!v) return;
        $in.val('');
        for (const n of v.split(/[,，]/)) await exclude(n);
    };
    $root.find('.na_qb_excl_add').on('click', addExcluded);
    // "+ 추가" pill → the name field (and its 추가 button for keyboards without Enter)
    const exclEdit = on => { $root.find('.na_qb_excl_in, .na_qb_excl_add').prop('hidden', !on); $root.find('.na_qb_excl_plus').prop('hidden', on); };
    $root.find('.na_qb_excl_plus').on('click', () => { exclEdit(true); $root.find('.na_qb_excl_in').trigger('focus'); });
    $root.find('.na_qb_excl_in').on('blur', function () { setTimeout(() => { if (!String(this.value || '').trim() && !$root.find('.na_qb_excl_add').is(':focus')) exclEdit(false); }, 150); });

    $root.find('.na_qb_excl_in').on('keydown', function (e) {
        if ((e.key === 'Enter' || e.keyCode === 13) && !e.isComposing) { e.preventDefault(); addExcluded(); }
    }).on('change', addExcluded);
    $root.on('click', '.na_qb_unex', async function () {
        const n = String($(this).data('n'));
        m.quoteExclude = (m.quoteExclude || []).filter(x => x !== n);
        await save();
    });
    $root.on('click', '.na_qb_gexcl', async function () {
        const who = String($(this).closest('.na_qb_gbtns').data('who'));
        if (!await confirm('인물 빼기', `${esc(who)}의 대사를 모두 지우고, 앞으로 모으거나 주입하지 않을까요? (위 "뺄 인물"에서 되돌릴 수 있어요)`, '빼기', { danger: true })) return;
        await exclude(who);
    });
    $root.on('click', '.na_qb_gdel', async function () {
        const who = String($(this).closest('.na_qb_gbtns').data('who'));
        const n = m.quotes.filter(q => q.who === who).length;
        if (!await confirm('대사 지우기', `${who === '?' ? '말한 사람 모름' : esc(who)} 대사 ${n}개를 모두 지울까요? 되돌릴 수 없어요.`, '지우기', { danger: true })) return;
        m.quotes = m.quotes.filter(q => q.who !== who);
        await save();
    });

    // AI gather: chosen sections a few at a time (a whole archive in one go makes models stop early)
    m.quoteMined = Array.isArray(m.quoteMined) ? m.quoteMined : [];
    const picker = mountSectionPicker($root.find('.na_qb_pickhost'), {
        m, title: 'AI가 읽을 섹션', goLabel: '모으기 시작', doneLabel: '모음',
        doneKeys: () => new Set(m.quoteMined),
        onGo: async (parts, step, stepDone) => {
            let added = 0, fixed = 0, made = 0, found = 0;
            try {
                for (const [i, part] of parts.entries()) {
                    await step(part, i);
                    const ex = Array.isArray(m.quoteExclude) ? m.quoteExclude : [];
                    const out = await askAI(`${ex.length ? `[SKIP THESE SPEAKERS]\n${ex.join(', ')}\n\n` : ''}[ARCHIVE SECTIONS]\n${picker.text(part)}`, { system: AI_SYS_QUOTES, maxTokens: 6000 });
                    const r = readPicks(out, part);
                    made += r.made.length; found += r.picks.length;
                    // candidates only: nothing gets ticked; lines already here just get the AI's speaker
                    for (const p of r.picks.filter(x => !isExcluded(m, x.who))) {
                        const q = m.quotes.find(x => quoteKey(x.text) === quoteKey(p.text));
                        if (q) { if (q.who !== p.who) { q.who = p.who; fixed++; } }
                        else { m.quotes.push({ ...p, on: false }); added++; }
                    }
                    m.quoteMined = [...new Set([...m.quoteMined, ...part.map(sectionKey)])];
                    await save();
                    stepDone();
                }
            } finally {
                if (found || made) toastr.success(`후보 ${found}개 · 새로 ${added}개${fixed ? ` · 말한 사람 ${fixed}개 고침` : ''}${made ? ` · 아카이브에 없는 ${made}개는 뺐어요` : ''}. 틀린 건 빼고 "말투 지문" 탭에서 지문을 만들어 보세요.`);
            }
        },
    });
    $root.find('.na_qb_ai').on('click', function () { const open = picker.toggle(); $(this).toggleClass('active', open); $root.toggleClass('na_qb3_picking', open); });
    $root.on('click', '.na_qb3_make', () => $root.find('.na_qb_ai').trigger('click'));
    $root.on('click', '.na_qb3_find', () => $root.find('.na_qb_find').trigger('click'));
    await c.callGenericPopup($root, c.POPUP_TYPE.TEXT, '', { wide: true, large: false, allowVerticalScrolling: true, leftAlign: true, okButton: '닫기' });
}
