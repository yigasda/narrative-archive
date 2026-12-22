// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// 형식 검사: after a compression, the extension counts what the instruction asks for (bullets, words, em dashes,
// banned phrases, sentences opening on an -ing word, title shapes) section by section. The instruction still says all of it; this only catches what the model missed,
// and asks again for those sections alone, once.

import { askCompress, SECTION_GUARD, stripThink } from './ai.js';
import { globalSettings } from './core.js';
import { archiveLang, langBlock } from './prompts.js';
import { RANGE_HEAD, splitTail } from './sections.js';

export const MAX_BULLETS = 20; // only a runaway section counts as over (6 until 1.0.22, 18 until 1.0.36)
export const MAX_WORDS = 850; // the instruction says about 350, 500 up to 700 for an important scene: only a runaway section counts as over (275 until 1.0.22, 750 until 1.0.36)
const LENGTH_PROBLEM = /^about \d+ words /;
export const MAX_DASHES = 1;
export const MAX_ING = 0; // "No sentence opens on an -ing or -ed word": one is already a problem (1.0.133; it let one through until then)
// words that end in -ing or -ed and open a sentence without being a participle
const NOT_ING = new Set(['during', 'nothing', 'something', 'everything', 'anything', 'morning', 'evening', 'spring', 'according']);
const NOT_ED = new Set(['indeed', 'hundred', 'naked', 'wicked', 'sacred', 'alfred', 'ahmed', 'mohammed']);
// participles that do not end in -ed ("Sent to bed, he …", "Left alone, she …")
const ED_FORMS = new Set(['Sent', 'Kept', 'Left', 'Caught', 'Held', 'Told', 'Given', 'Taken', 'Seen', 'Shaken', 'Drawn', 'Struck', 'Stung', 'Torn', 'Worn', 'Lost', 'Bound', 'Thrown', 'Driven', 'Hidden', 'Frozen', 'Gone', 'Made', 'Brought', 'Led', 'Fed']);
// the opener is a participle when the sentence then comes round to its subject after a comma ("Startled, Ren fell", "Seeing
// the gate shut, he asked"). An -ing word that is the subject itself is not one ("Walking away alone felt like clean air")
const TO_SUBJECT = /,\s+(?:[A-Z][a-z]+|he|she|they|it|his|her|their)\b/;
// the sentences of a section that open on an -ing or -ed word; quoted lines are not counted (they stay as spoken)
export function ingOpeners(plain) {
    const out = [];
    for (const b of plain) {
        for (const x of b.replace(/^\s*\[[^\]]*\]\s*/, '').replace(/["“]([^"”]*)["”]/g, (_, q) => (/[.!?…]$/.test(q.trim()) ? 'Q.' : 'Q')).split(/(?<=[.!?])\s+(?=[A-Z])/)) {
            const t = x.trim(), w = (t.match(/^([A-Z][a-z]+)\b/) || [])[1];
            if (!w || !TO_SUBJECT.test(t)) continue;
            const ing = /ing$/.test(w) && w.length >= 6 && !NOT_ING.has(w.toLowerCase());
            const ed = (/ed$/.test(w) && w.length >= 5 && !NOT_ED.has(w.toLowerCase())) || ED_FORMS.has(w);
            if (ing || ed) out.push(t.split(/\s+/).slice(0, 2).join(' '));
        }
    }
    return out;
}
// a heading's title alone: "## Y2 #3–#9 — Bridge and debt (day 2, Varo)" → "Bridge and debt"
export const titleOf = head => String(head).replace(/^#+\s*/, '').replace(RANGE_HEAD, '$5').replace(/^\s*[—–-]\s*/, '').replace(/\s*\([^()]*\)\s*$/, '').trim();
const titleShape = t => (/^["“]/.test(t) ? '' : /\s(?:and|&)\s/i.test(t) ? 'and' : /^The\s/.test(t) ? 'the' : '');
const TITLE_PROBLEM = {
    the: 'the title starts with "The" right after another "The" title (rename only the title: another opening, at most five words)',
    and: 'the title joins two things with "and" (rename only the title: it names one thing, like a book title, at most five words)',
};
// titles that join two things, or start with "The" right after a title that does: Map(key → problem). English archives only
export function titleProblems(blocks) {
    const out = new Map();
    let prev = '';
    for (const b of blocks) {
        const sh = titleShape(titleOf(b.head));
        if (sh === 'and' || (sh === 'the' && prev === 'the')) out.set(b.key, TITLE_PROBLEM[sh]);
        prev = sh;
    }
    return out;
}
// from the instruction's NEVER list; only looked for when the archive is in English
const BANNED = ['tender', 'intimate', 'profound', 'palpable', 'a testament to', 'unspoken', 'electric', 'in that moment', 'it was clear that', "couldn't help but", 'their bond deepened', 'something shifted'];
const bannedRe = new RegExp(`\\b(${BANNED.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’]")).join('|')})\\b`, 'gi');

// the narrator speaking as itself: a slip of the model's pen left in the answer ("…off the linen—no, he told her …",
// "wait, my mistake!!"). The archive's narration is third person and flat, so three signs outside the quotes give it away
// whatever the words are: a first person, an exclamation mark, or talking to oneself. Never looked for inside a quote,
// where a character may well say any of it (1.0.127)
const NARRATOR_SIGNS = [
    /\b(?:I|I'm|I've|I'll|I'd|my|me|mine|myself|we|we're|our|ours|us|let's)\b/,
    /!/,
    /(?:[—–]|--)\s*no\b[,:]|\bno,\s+(?:wait|rather|actually|sorry)\b|\bor rather,|\bscratch that\b|\bcorrection:|\b(?:oops|whoops)\b|\bwait,|\bsorry,|\bmy mistake\b|\bI mean\b/i,
];
export const selfFixes = plain => plain.map(l => l.replace(/^\s*\[[^\]]*\]\s*/, '').replace(/["“][^"”]*["”]/g, ' ')).flatMap(l => l.split(/(?<=[.!?])\s+/))
    .filter(x => NARRATOR_SIGNS.some(re => re.test(x))).map(x => x.trim());

export const countCheckOn = () => true; // always on since 3.87.8: it only asks again when a section breaks a count

// the "## #a–#b — Title" blocks of an answer's body, with where each one sits
export function rangedBlocks(body) {
    const lines = String(body).split('\n');
    const out = [];
    let pos = 0, cur = null;
    for (const l of lines) {
        const head = /^##\s+(.*)$/.exec(l);
        const r = head && RANGE_HEAD.exec(head[1].trim());
        // a block ends at the next heading of any level, or at the "---" before the change lists
        if (head || /^#\s/.test(l) || /^-{3,}\s*$/.test(l)) { if (cur) { cur.end = pos; out.push(cur); } cur = r ? { start: pos, key: `${r[2]}-${r[4]}`, head: l } : null; }
        pos += l.length + 1;
    }
    if (cur) { cur.end = Math.min(pos, String(body).length); out.push(cur); }
    return out.map(b => ({ ...b, text: String(body).slice(b.start, b.end).replace(/\s+$/, '') }));
}

// what one section breaks: [] when nothing
// quotes: an English archive's quoted lines still in Korean (a user turn written in Korean, left as it was)
export function sectionProblems(text, { english = false, counts = true, maxWords = MAX_WORDS, quotes = true, openers = true } = {}) {
    const bullets = String(text).split('\n').filter(l => /^\s*[-*•]\s/.test(l));
    const plain = bullets.map(l => l.replace(/^\s*[-*•]\s/, '').replace(/\([^()]*#\d[^()]*\)/g, ' '));
    const words = plain.join(' ').split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
    const dashes = plain.join(' ').split('—').length - 1;
    const out = [];
    if (counts && bullets.length > MAX_BULLETS) out.push(`${bullets.length} bullets (at most ${MAX_BULLETS}: merge bullets that belong together)`);
    if (counts && words > maxWords) out.push(`about ${words} words (about ${maxWords} at most: cut staging, repeats and lower-priority detail)`);
    // a line of dialogue tucked into brackets after the sentence: ("A gift.")
    const boxed = bullets.join('\n').match(/\(\s*["“][^"”\n]*["”][.,]?\s*\)/g) || [];
    if (boxed.length) out.push(`${boxed.length} quote${boxed.length > 1 ? 's' : ''} in parentheses: ${boxed.slice(0, 6).join(' ')} (take each out of the brackets: a line of its own after the sentence)`);
    const slips = english ? selfFixes(plain) : [];
    if (slips.length) out.push(`${slips.length} sentence${slips.length > 1 ? 's' : ''} where the narrator speaks as itself: "${slips[0].slice(0, 140)}" (write only what happened, in plain third person; drop the aside and whatever was taken back)`);
    if (dashes > MAX_DASHES) out.push(`${dashes} em dashes in the bullets (at most ${MAX_DASHES}: rewrite the rest with a comma or a new sentence)`);
    if (english) {
        const hits = [...new Set((plain.join(' ').match(bannedRe) || []).map(w => w.toLowerCase()))];
        if (hits.length) out.push(`banned wording: ${hits.map(w => `"${w}"`).join(', ')} (say the same thing plainly without it)`);
        // a cry, a pet name or a few words kept in the speaker's own language are that character's voice and stay ("왁!!", "자기야, …");
        // only a line that runs on in Korean, more than three Korean words, is sent back to be translated (1.0.103)
        const raw = (bullets.join(' ').match(/["“][^"”]*[\uac00-\ud7af][^"”]*["”]/g) || []).filter(q => (q.match(/[\uac00-\ud7af]+/g) || []).length > 3);
        if (quotes && raw.length) out.push(`${raw.length} quote${raw.length > 1 ? 's' : ''} not in English: ${raw.slice(0, 3).join(' ')} (translate each into English, faithful to its meaning and the speaker's register)`);
        const ing = openers ? ingOpeners(plain) : [];
        if (ing.length > MAX_ING) out.push(`${ing.length} sentence${ing.length > 1 ? 's open' : ' opens'} on an -ing or -ed word: ${ing.map(x => `"${x}…"`).join(', ')} (rewrite each one subject first)`);
    }
    return out;
}

const FIX_SYS = `You fix sections of a role-play archive that break a few counted rules. Each section comes with what is wrong with it. Change only what the problem needs; keep everything else word for word.
- Too many bullets: merge bullets that belong together. Never drop a cause, a reason, a decision or a quote to get there; merge instead.
- Too many words: cut staging (movement, gestures, props, scenery), repeated content and lower-priority detail. Keep every cause before its reaction and every trigger before its decision. Quotes that stay stay exactly as written.
- A quote in parentheses: take it out of the brackets and give it its place in the bullet, as a line of its own after the sentence (He scolded her ("Leave it."). → He scolded her. "Leave it."). Never after a colon. The words of the quote stay exactly as written.
- Too many em dashes: rewrite the extra ones with a comma or a new sentence.
- A sentence where the narrator speaks as itself (it corrects itself midway, says "I" or "my", exclaims): it is a slip. Write only what happened, in plain third person, and drop the aside and whatever was taken back.
- Banned wording: say the same thing plainly, without it and without a new image.
- Sentences opening on an -ing or -ed word: put the subject first ("Catching the sauce, he bit half" → "He caught the sauce and bit half"). An -ed opener becomes what happened to the subject, in plain words, never the same word turned into a verb. The sentence must read as natural English, with every clause joined properly. Same acts, same order; no new verb for what someone said. Do not join it to the sentence before or after: the sentence count stays.
- A title problem: change only the title words between the dash and the bracket. The numbers, the date and the place stay.
- A quote not in the archive's language: translate it only when the section's problems name it, faithful to its meaning and the speaker's register; change nothing else around it. A cry, a pet name or a few words a character says in their own language stay as written, whatever else is being fixed.
- Keep every message number, such as (#88), after the sentence it closes. A sentence made from two keeps the numbers of both; two made from one each keep its number.
- Otherwise keep each heading line and "PLOT:" exactly as they are. Do not add facts, quotes, interpretation or a closing line about what it meant.
Output only the fixed sections, in the same order, each starting with its heading line. Nothing else.`;

// res: a compression's answer ({ text, … }). Returns it with the over-limit sections asked for again and swapped in
// where the new one breaks fewer rules. memo: a user's note wins over the counts, so with one only dashes and wording are checked
// force: asked for by hand (작업실's 고쳐 받기), so it runs with the switch off
export async function checkCounts(res, { m, memo = '', force = false, maxWords = MAX_WORDS } = {}) {
    if ((!force && !countCheckOn()) || !res?.text) return res;
    const [body, tail] = splitTail(res.text);
    const english = archiveLang(m?.text || body) === 'en';
    const opt = { english, counts: !String(memo || '').trim(), maxWords };
    const blocks = rangedBlocks(body);
    // a title problem counts against its section until the fixed heading no longer has one
    const titles = english ? titleProblems(blocks) : new Map();
    const prevThe = key => { const k = blocks.findIndex(x => x.key === key); return k > 0 && titleShape(titleOf(blocks[k - 1].head)) === 'the'; };
    const titleBad = (key, head) => { const sh = titleShape(titleOf(head)); return sh === 'and' || (sh === 'the' && prevThe(key)); };
    const probsOf = (text, key, head) => [...sectionProblems(text, opt), ...(titles.has(key) && titleBad(key, head) ? [titles.get(key)] : [])];
    const bad = blocks.map(b => ({ ...b, probs: probsOf(b.text, b.key, b.head) })).filter(b => b.probs.length);
    if (!bad.length) return { ...res, countFixed: 0, countLeft: 0 };
    const ask = bad.map(b => `[PROBLEMS: ${b.probs.join('; ')}]\n${b.text}`).join('\n\n');
    let fixed = [];
    try {
        const out = stripThink(await askCompress(`${ask}${langBlock(m?.text || body, { tail: false, src: '' })}`, { system: FIX_SYS, guard: SECTION_GUARD }));
        fixed = rangedBlocks(String(out || '').replace(/^```[a-z]*\n?|```\s*$/g, ''));
    } catch (e) {
        console.warn('[narrative-archive] count check', e);
        return { ...res, countFixed: 0, countLeft: bad.length, countError: String(e?.message || e) };
    }
    let text = body, gone = 0, left = 0;
    // swap from the end, so the earlier positions stay right
    for (const b of [...bad].reverse()) {
        const f = fixed.find(x => x.key === b.key);
        const nowProbs = f ? probsOf(f.text, b.key, f.head) : b.probs;
        // a fix that lost its bullets, or broke more than before, is not used
        // a section sent back for its length is swapped only when the new one is really shorter (1.0.56)
        const long = b.probs.some(p => LENGTH_PROBLEM.test(p)), words = t => t.split(/\s+/).length;
        const ok = f && /^\s*[-*•]\s/m.test(f.text) && nowProbs.length < b.probs.length && (!long || words(f.text) < words(b.text) * 0.9);
        if (ok) { text = `${text.slice(0, b.start)}${f.text}\n\n${text.slice(b.end).replace(/^\s+/, '')}`; gone++; }
        if ((ok ? nowProbs : b.probs).length) left++;
    }
    return { ...res, text: `${text.replace(/\n{3,}/g, '\n\n')}${tail}`, countFixed: gone, countLeft: left };
}
