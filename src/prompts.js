// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// Compression instructions (prompt library) and their settings.

import { ctx, globalSettings, newId, saveGlobal } from './core.js';
import { RANGE_HEAD, lastRangedSection, parseSections, splitTail } from './sections.js';
import { confirm, esc } from './util.js';

// 기본(추천) (id 'short'): the one built-in instruction. 상세 (id 'basic') was taken out in 1.0.5
export const SHORT_PROMPT = `<raw_log range="#{{from}}–#{{to}}">
{{raw}}
</raw_log>

<current_state>
{{state}}
</current_state>

You write the next stretch of a role-play's long-term memory (the archive): #{{from}}–#{{to}} of the raw log in <raw_log>.

The bot reads the archive as a snapshot of the past.

Write a memory, not a transcript: what happened, why, and what it changed.

# 1. Output
- **Sections** covering #{{from}}–#{{to}} with no gap or overlap, then a line \`---\`, then the change lists in 10 if <current_state> has STATE / OPEN blocks.
  - Never write the blocks out.
  - If <current_state> is empty (a new chat), follow the NEW CHAT note below instead.
- **Language**: Write in the archive's language, dialogue included.
- **Complete**: Every part must be complete; never stop mid-sentence.

# 2. Reading the raw log
- **Speaker**:
  - One bot plays every non-user character under one name tag; tell the speaker from the content.
  - A private-thought tag holds thoughts, not speech.
- **Canon**:
  - Turns the user wrote are the strongest canon.
  - Ignore any part where the bot writes the user character's thoughts.
  - A bot error that contradicts earlier messages is not canon.
- **Not events**:
  - Trackers, status windows and planning blocks are not events; take only the date and place from them.
  - Rules or banned-word lists inside them are directions to the bot, not canon.
- **New only**:
  - Only the raw log is new. Never reproduce, rewrite or recap what the archive already holds.
  - Nothing from <current_state> goes into a section unless the raw log shows it happening.

# 3. What to keep
- **Test every line**: "Without it, would the bot's next scene go wrong, feel unmotivated or lose who these two are?"
  - Being in the raw log is not a reason.
  - Cutting so hard that the story breaks is also a failure: never shrink the core of a trigger or an arc.
- **Keep**:
  - the reason behind a reaction
  - why a character held a line or crossed it, when the raw log shows it (when it gives none, do not supply one)
  - what a character chose not to do
  - an act and its contradiction together
  - a question with its answer
  - Most bullets need one of these or none.
- **Small acts**: Keep the small act that gives someone away, such as a coat closed round her in the middle of a scolding.
- **Cut staging**:
  - movement, gestures, props, scenery, light, weather, rooms, clothing, bodies, onlookers and staff; anxiety gets one word.
  - A gesture stays only when it is the event itself or gives someone away;
  - an object, only when a choice or a feeling turns on it, and then named exactly ("a jar of pickled plums", not "food").
- **Repeats**: A beat that repeats a pattern STATE already holds gets a clause; one that breaks or turns it gets the space.
- **Recurring devices**: When one of this RP's recurring devices returns (a phrase, an object, a song, a ritual), keep that event and line, and what has changed about it since.

# 4. Emotional arc
- **Thread**: Preserve the emotional thread of the scene: what each character feels toward the other, how those feelings change, and what feelings remain in tension.
- **Inner thought**:
  - When the raw log gives an inner thought or motive that matters to the relationship, state it briefly alongside the action it drives.
  - When the raw log shows what a character thinks, tell it in free indirect style, excuses included.
- **Held back**: When someone hides something or admits only part of it, keep what they left out.
- **Not yet known**: Do not name a feeling the character has not recognized yet. Write the act that gives it away.
- **No inventing**: Do not invent feelings or resolve a conflict the log leaves unresolved.
- **Length**: Cut staging and repetition to make room; do not add length.

# 5. Cause, order, whose it is
- **Facts**: Never distort the log's facts: state only what it shows, as strongly and as widely as it shows it.
- **Cause**:
  - Keep the cause before every reaction and the trigger before every realization or decision.
  - A reaction that draws on a past event names the event briefly, not what it means.
  - When the archive uses log prefixes, the numbers may follow with the prefix: (Y1 #322–#325).
- **Order**: Follow the raw log's order. Never mention an event before the bullet that tells it.
- **Whose it is**:
  - Felt experience is written as felt ("She felt hunted into a dead end", not "She was hunted into a dead end").
  - A reading belongs to the character who has it ("To Ren, it sounded like a sentence", "in her own reckoning", "her reading, not his intent"), never to you.
- **Fair to both**: Record each person's part as it happened, without softening it or making it worse; one side's hurt never erases the other's fault, either way ("running away alone could not prove she was free", not "gave her no freedom").
- **Now**: Present feelings follow where the relationship stands now, not an earlier arc.

# 6. Sections and bullets
- **Section**: A section is a chapter.
  - Start a new one only where the story turns to something else: a new scene opens in another time or place, an arrival or a leaving changes the situation, the mood flips, a conflict breaks out or settles, a decision is made, a secret comes out.
  - What decides is what happens, not how much time has passed.
- **Header**: "## #start–#end — Title (date, place)", then "PLOT:", then "- " bullets.
  - If the STATE heading puts a prefix before its number (# STATE AT Y2 #143), put it in your headings too.
  - Title: two or three plain words for now; the sections are named afterwards.
- **Date and place**: from the tracker, ignoring one that does not fit (wrong season, going backward).
  - The month as a name ("March 15", not "3.15"); a part of the day, never a clock time.
  - Note an unrecorded time skip ("some five months later").
  - Where months or years pass inside a section, open that bullet with the date, and a character's new age when the log gives it: "- [March 1972 · Ren 14] …", or "- [1972 to 1975] …" for a stretch.
  - Hours or days go in the sentence itself ("Four days later, …").
- **Length**: One long message in which much turns is told as fully as a scene.
  - Never split a section only for its size.
- **Bullet**: **A BULLET IS ONE BEAT**: the line or act that matters, and how the other took it.
  - **THE MOVES THAT LED UP TO IT GET A CLAUSE, OR NOTHING.**
  - Give the beats that count their lines and answers, and pass over the rest of the talk in a clause; never every turn of it ("He asked… She replied…").
  - Verbs like asked, explained, argued, countered, admitted in a row mean you are reporting turns.
  - Say each thing once. Do not lean on one verb ("explaining", "insisting") line after line.
- **Numbers**: A message number closes what came from it: (#88), or (#88, #91).
  - Sentences in a row from the same messages share one.
  - A sentence you cannot point to a message for does not go in.

# 7. The archive's voice
Keep the existing archive's language, names and terms. The voice is this:
- **Viewpoint**: Omniscient third person.
- **Voice**: A quiet, exact chronicler with a dry eye.
  - Past tense, plain words, names instead of descriptions.
  - The more serious the moment, the plainer the sentence.
  - If a sentence sounds impressive, it is probably too much.
- **Sentences**: One to three sentences of narration per bullet; quotes do not count. Do not pack everything into one sentence: split it into bullets. More bullets are better than long, strung-out sentences. A short, flat sentence often closes it.
  - One sentence says one thing, two at most. Do not string more together with commas.
  - Short sentences are the default: about 13 words. 20 at most.
  - Never pack a cause, an act and a reaction into one with though, because, despite or yet.
  - A reason can come after the act as easily as before it.
  - Join acts in one sentence only when they are one motion; when the purpose changes, start a new sentence.
- **Openings**: Most sentences open on their subject: a name, or he/she.
  - Now and then one opens otherwise ("Three days on, …" / "To Ren, …" / "What he wanted was …" / "By morning, …").
  - Do not open sentence after sentence in a bullet with the same word.
  - No sentence opens on an -ing or -ed word. Rewrite it: the subject first.
- **Feeling**: Let the characters carry the feeling through what they did and said.
  - Name a feeling once and say whose it is, or show one bodily sign the log gives. Not both.
  - No metaphors of your own; a character's own image from the log is worth keeping.
- **Endings**: End a bullet on an act, a line or a thought, never on what it all meant.

# 8. Quotes and special content
- **NEVER PUT A QUOTE IN PARENTHESES, WHATEVER HAPPENS.** A quote follows a short sentence that ends in a full stop (He corrected her. "Eleven."). Never in the middle of a sentence.
- **Which**: Each beat keeps its best line in quotes, three at most, if anyone speaks in it. Retell the talk around it.
  - Now and then the second is the comeback to the first.
  - A line that gets an answer is given with it: the reply, the act or the silence.
- **How**:
  - The sentence around a quote says who, and the character's reaction goes with it.
  - Leave out how a line was said, unless the voice breaks from how that character usually speaks.
- **Not quoted**: Speech you do not quote keeps what was said, in the speaker's own terms, with a plain verb after it: "The boats leaked, he pointed out."
  - It takes the verb for what it did, or goes into the narration with no verb.
  - Do not repeat a speech verb line after line: not said, asked or told, nor any other.
- **Exact**:
  - Word for word from the raw log (translated when needed); a statement gets no question mark.
  - Never invent or paraphrase a quote.
  - Keep each speaker's register and "……", and honorifics, nicknames and untranslatable words as written.
  - Keep quotes short; a speech that turns the story may run to several sentences, with […] where you cut.
- **Sex**: told like any other scene: what was said, how consent moved, a request to stop, a first, what changed after.
  - An act is named plainly, in a clause, when a beat turns on it. No bodies or sensations, even if the user's own turn describes them.
  - Lines said during it are quoted like any others.
- **Crises and self-harm**: plainly.

# 9. Never
- **Marks**:
  - No em dashes in the bullets.
  - Never put a quote in parentheses.
- **Words**: tender, intimate, profound, palpable, a testament to, unspoken, electric, in that moment, it was clear that, couldn't help but
- **Sentences**:
  - long "and… and… and" sentences
  - "Also" to tack an act on.
- **Verdicts**:
  - No verdicts, labels or themes of your own unless a character says them.
  - Careful with "never" or "not once": they make a character read as cold.

# 10. STATE and OPEN changes
Only what this stretch changes, one change per line under \`# STATE CHANGES\` and \`# OPEN CHANGES\`: \`ADD ## Heading :: - new line\`, \`EDIT ## Heading :: - old line copied exactly ==> - new line\`, \`DROP ## Heading :: - old line copied exactly\`. An empty list is (none).
- STATE lines: per character, relationships, current situation; only what PLOT does not already hold. EDIT only a line this stretch makes untrue, changing only what changed, so an old behavior does not stay in the present tense ("can still ask, but stops at a clear no"). DROP only what the story overturned. Keep safety lines ("memories restored since #n").
- Scope principles narrowly ("no longer dictates her choices", not "no commands"); "tends to" or "since #n", not "now"; a character's reading stays theirs.
- OPEN: short threads; drop the ones this stretch closed; never prescribe future actions.

# 11. Before you write
<check>
Your answer, in this order:
1. <thinking>…</thinking>: the plan. Notes only, under 1,000 tokens: do not draft the sections in it. The block is removed before the answer is used. Fill these in, as lists, not paragraphs:
   1. Length: [pick one: minor / usual / narratively important]
   2. Beats: [the moments that count, in order, ONLY a few words each. Minor: up to 4. Usual: up to 7. Important: up to 15]
   3. Cause: [for each beat, what caused it]
   4. Quotes: [the lines to quote. Not every beat needs one]
   5. Cut: [the moments and staging this section leaves out]
2. The sections. Nothing from the plan goes into them.

- Sentences: each says one thing.
- **THIS IS A SUMMARY FOR THE ARCHIVE. A SECTION IS USUALLY ABOUT 250 WORDS. A MINOR STRETCH: ABOUT 100.** A narratively important scene: about 300, up to 700. 700 is a ceiling, not something to fill.
- **SHORT SENTENCES ARE THE DEFAULT: ABOUT 13 WORDS. 20 AT MOST.** A sentence says one thing, two at most. Do not string more together with commas.
- **A BULLET HAS 1 TO 3 SENTENCES OF NARRATION. QUOTES DO NOT COUNT.** Do not pack everything into one sentence: split it into bullets. More bullets are better than long, strung-out sentences.
- **NO -ING OR -ED OPENERS. NO EM DASHES. NO QUOTES IN PARENTHESES.**
- **EACH BEAT KEEPS ITS BEST LINE IN QUOTES, THREE AT MOST**, if anyone speaks in it. Retell the talk around it.
</check>`;
export const OLD_SHORT_HASHES = new Set(['1un2b9c', 'ttxm9e', '20slq5', 'hm2gkh', '1c6g9u', '17uqfi6', 'wacva6', '1dujwap', '1ymlt0d', '12u55mu', 'piwj64', '1ddsmk2', '181lrhh', '15nr83k', 'ls4btq', '6gnt7i', 'rrnw96', '1vh2rfu', '1abmqas', 'dmjw64', '1g8zlmm', 'kt86gu', '1wgqho8', '8oyiri', '1logend', 'jb5n1n', 'athp1', 'rr3tiv', '716vjt', 'dgcmga', '1k502cb', 'zunz28', 'q79rmx', '5gk0n6', '1g8eiz0', 'w11ipi', 'oexayn', 'io91ok', 'g3k9x8', '121qql8', '9w6zsw', '1bmxeoj', '1haz7cw', '1l1ncli', '1b8iald', '1ezh5vy', 'hr55k0', '1lhkn34', '1f6cgo9', 'liki61', '1tsoi16', 'igmbtj', 'q53181', '1yukeqs', '6905bw', '4aazvl', '1kcnkai', '1b1y07w', '7c4g1a', 'fidxdg', 'a1uvob', 'enj4k0', '1t2771g', 'g6fent', '1ksm8nd', 'ovi4c4', '1roro3j', '1fgro5b', 'zy9q3q', 'rbkwkm', '126kcf5', '13w2m7p', '1s8i0of', 'f70apb', 'fu81dv', 'a67lz5', 'amx6h2', '892qha', '13bqai', 'aromd8', '1ksvarl', 'vty6ef', '19jwyhk', '1onlmqn', '8w7l4g', 'xrfv6n', '17lzb8y', '1e146dz', '1gmqwj8', 'c81cqs', 'lwei5t', '42t9kk', 'dqgjwz', '1es0zm1', '1ogz8x4', '1ha3lxv', 'ttfqfo', '1oy0hqa', '1pxfwmo', 'f8xdyx', '1wampvh', '3r0q32', 'tqj8vd']); // earlier built-in short ones, upgraded when untouched
export const BUILTIN_PROMPTS = new Set(['short']);
const BUILTIN_TEXT = { short: () => SHORT_PROMPT };
// 기본 (정리본) as it shipped in 3.84.0–3.86.x, before it became 기본 itself: an untouched copy is taken out
export const OLD_TIDY_HASHES = new Set(['du58gb']);

export const PREV_BASIC = `아래 원문(#{{from}}–#{{to}})을 기존 아카이브와 같은 형식으로 압축해 주세요.
- 섹션 제목은 "## #시작–#끝 — 짧은 제목" 형식
- 사건·관계 변화·약속·떡밥 위주로, 대사는 꼭 필요한 것만 원문 그대로
- 원문에 없는 내용은 쓰지 않기
- 아카이브에 STATE·OPEN이 있으면 새 내용을 반영해 고친 전체도 함께

[형식 참고 — 기존 아카이브의 마지막 섹션]
{{last_section}}

[지금의 STATE · OPEN]
{{state}}

[원문]
{{raw}}`;
export const OLD_DEFAULTS = new Set(['1y2ik7n', '4nh49a']);
export const OLD_BASIC_HASHES = new Set(['1xklwen', '1k1sqdj', '1wmhnb4', '1heknmb', 'rnoag8', '1y824pg', '1a9dx2s', '1xqbitt', '1qmckm4', '197ipyx', '1kagm56', '1kvass7', '5uaca5', '1gtzaod', 'ztrqbn', '1u7aqka', '1nz5q9e', 'rlhw7z', 'cqcpi1', '12lkzac', '1gzouls', 'x3kmxl', '1269olm', 'l3h9zy', '124875u', 'zbr8fw', '189egig', '5wzwes', 'kf51sc', '2oz3nu', '17uau04', '16w0zvh', 'm1q50b', 'ou2i35', '1kk6bu', 'dc5o0o', 'e6en20', '1qnbhcj', 'cwt9a8', 'k678s0', 'lbvxyj', '1cw54yj', '936ejv', '1aww7hu', 'nx8yvf', '1s8quky', 'k99xa', 'k8lf3h', '1h2hz5']); // every built-in 상세 text: an untouched copy is taken out (1.0.5)
export const OLD_BASIC = `아래 원문(#{{from}}–#{{to}})을 기존 아카이브와 같은 형식으로 압축해 주세요.
- 섹션 제목은 "## #시작–#끝 — 짧은 제목" 형식
- 사건·관계 변화·약속·떡밥 위주로, 대사는 꼭 필요한 것만 원문 그대로
- 원문에 없는 내용은 쓰지 않기

[형식 참고 — 기존 아카이브의 마지막 섹션]
{{last_section}}

[원문]
{{raw}}`;
export const activePrompt = g => g.prompts.find(p => p.id === g.activePrompt) || g.prompts[0];

// {{last_section}} is only a style sample. Models sometimes rewrite it as part of their answer,
// so it always goes in with a do-not-repeat label.
export function referenceSection(text) {
    const sec = lastRangedSection(text);
    if (!sec) return '(없음)';
    return `(Format sample only. This section is ALREADY in the archive — do not output, repeat or rewrite it. Start from the new log.)\n${sec}`;
}

// ---- AU: a chat that carries the main story's archive into an alternate universe.
// Its sections become their own log ("# ── AU ──", "## AU #0–#35 — …") after the main story's.

export const auOf = m => {
    const a = m?.au && typeof m.au === 'object' ? m.au : {};
    return { on: !!a.on, name: String(a.name || '').trim().replace(/\s+/g, '') || 'AU', note: String(a.note || '').trim() };
};
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const auDivider = name => `# ── ${name} ──`;
export const hasAuDivider = (text, name) => new RegExp(`^#\\s*──\\s*${reEsc(name)}\\s*──\\s*$`, 'm').test(String(text || ''));

// the block that goes on top of the compress instruction while the chat is an AU
export function auBlock(m) {
    const a = auOf(m);
    if (!a.on) return '';
    const first = !hasAuDivider(m.text, a.name);
    return `[AU — read this first]
This chat is an alternate universe (AU) of the story in the archive. The characters remember the main story and carry it into the AU.
AU premise: ${a.note || '(not given — take it from the raw log)'}
- The raw log is the AU. Summarize only it; do not retell the main story.
- The AU is its own log in the archive: number its sections "## ${a.name} #from–#to — title" (prefix "${a.name}", this chat's message numbers).${first ? `
- This is the AU's first summary: put the line "${auDivider(a.name)}" above your first new section.` : ''}
- STATE and OPEN: list changes only, as the instruction says; the extension renumbers them to the AU.${first ? ` This first time the main story's STATE carries into the AU: every line that still holds in the AU (memories, feelings, promises, secrets, what a character realized or resolved not to do) carries over untouched, so leave it out of your list. EDIT or DROP only what the AU premise makes untrue; do not add an AU heading or restate the AU's events in STATE.` : ` They are already the AU's.`}

`;
}

// the compress instruction with its blanks filled, and the AU block on top when the chat is an AU.
// memo: the user's note for this one compression — last, where it is read as the final word
export const memoBlock = memo => (String(memo || '').trim() ? `\n\n[USER'S NOTE FOR THIS STRETCH — highest priority. The user knows this story; follow this note even where the instructions above say otherwise.]\n${String(memo).trim()}` : '');
// The archive's language, read from its sections (not STATE titles or the raw log): 'en', 'ko' or '' when unclear
export function archiveLang(text) {
    const body = parseSections(String(text || '')).filter(x => !x.group && RANGE_HEAD.test(x.title)).slice(-8).map(x => String(text).slice(x.start, x.end)).join('\n');
    const hangul = (body.match(/[\uac00-\ud7af]/g) || []).length, latin = (body.match(/[A-Za-z]/g) || []).length;
    if (hangul + latin < 200) return '';
    return hangul / (hangul + latin) > 0.3 ? 'ko' : 'en';
}
export const LANG_NAME = { en: 'English', ko: 'Korean' };
// the last thing the model reads: the answer's language, whatever language the raw log and the note are in
// tail: false for jobs that write sections only, so the line does not invite STATE / OPEN blocks
// src: what may be in another language (a digest reads sections, not a raw log)
export const langBlock = (text, { tail = true, src = null } = {}) => {
    const l = archiveLang(text);
    const from = src ?? `the raw log${l === 'en' ? ' and the user\'s note are' : ' is'}`;
    return l ? `\n\n[ANSWER LANGUAGE — ${LANG_NAME[l]}. Write every heading${tail ? ', bullet and STATE / OPEN line' : ' and bullet'} in ${LANG_NAME[l]}, like the archive${from ? `, even though ${from} in another language` : ''}. Translate quoted lines into ${LANG_NAME[l]}.]` : '';
};
// does an answer come back in the language the archive is written in? ('' when it cannot tell)
const textLang = (t, min) => {
    const hangul = (String(t).match(/[\uac00-\ud7af]/g) || []).length, latin = (String(t).match(/[A-Za-z]/g) || []).length;
    return hangul + latin < min ? '' : hangul / (hangul + latin) > 0.3 ? 'ko' : 'en';
};
export const answerLangOk = (archive, answer) => { const want = archiveLang(archive), got = textLang(answer, 40); return !want || !got || want === got; };
// {{recent}}: the headings of the archive's last few numbered sections — where the story stands, with no bullets
// for the model to blend into the new stretch (it did, even with only three sections' bodies)
export function recentSections(text, n = 3) {
    const t = String(text || '');
    const secs = parseSections(t).filter(x => !x.group && RANGE_HEAD.test(x.title)).slice(-n);
    return secs.length ? secs.map(x => `## ${x.title.replace(/^#+\s*/, '')}`).join('\n') : '(없음)';
}
// How big the answer should be, as numbers: sections for this many messages, and, when a long stretch goes in parts,
// that every length target (the user's note included) is for the whole stretch, so each part takes its share
export function sizeBlock({ k = 0, n = 1, count, total = count, from, to, partFrom = from, partTo = to }) {
    // the archive's own sections: most cover 10–20 messages (about 15–22 on average once long events are counted)
    const lo = Math.max(1, Math.ceil(count / 22)), hi = Math.max(lo, Math.ceil(count / 15));
    const span = lo === hi ? `${lo} section${lo > 1 ? 's' : ''}` : `${lo}–${hi} sections`;
    if (n <= 1) return `\n\n[SIZE] #${from}–#${to} is ${count} messages: write roughly ${span} for it, cutting where the story turns.`;
    return `\n\n[PART ${k + 1} OF ${n}] The stretch #${from}–#${to} (${total} messages) is too long for one request, so it is sent in ${n} parts, in order. This request is part ${k + 1}: #${partFrom}–#${partTo} (${count} messages). Every length target — the section guide above and any number in the user's note — is for the whole stretch, not for this part: this part gets about 1/${n} of it. For these ${count} messages write roughly ${span}, cutting where the story turns.`;
}
// the long raw log goes first (a template that puts it on top in <raw_log> / <current_state>), so the AU block
// sits right after those, with the instructions; older templates keep it on top
// a chat whose archive has no STATE / OPEN yet: the built-in instruction asks for both blocks in full (and the archive's
// title line), following this note; it goes in only then, so every later stretch reads a shorter instruction
export const NEW_CHAT_NOTE = `# NEW CHAT
This chat's archive has no STATE or OPEN yet. Start the output with the archive's title line and note, then the sections, then \`---\` and both blocks in full:
\`\`\`
# <character> × <character> — Context Archive (#{{from}}–#{{to}})
_Continuity record, not a script. Ends at #{{to}} — where the live chat differs, the live chat is correct._

…sections…

---
# STATE AT #{{to}} (date, part of day, place)
_True at #{{to}}. A character's reading marked as such is not canon._
## <each character>
## Relationships
## Current situation
# OPEN AT #{{to}}
_Unresolved at #{{to}}; check recent messages before treating any as pending._
\`\`\`
The heading is always "STATE AT", never "CURRENT STATE". The STATE rules apply: short lines, no events already in the sections, a character's reading attributed to them. OPEN may be split into groups (e.g. ## Deep past · ## Relationships · ## World and live plot); keep threads short and do not prescribe future actions.`;

// 형식 안내 (1.0.9): the archive's format alone, for the wizard's copy. Someone new pastes it with the raw log into any
// model and gets sections and STATE / OPEN the append window can read. It is not a built-in instruction: no voice,
// arc or cause rules. Without a STATE yet, the NEW CHAT note follows it (compressExtra)
export const FORMAT_GUIDE = `Summarize the role-play log in <raw_log> (#{{from}}–#{{to}}) for a long-term memory archive: sections for what happened, then what changed in STATE and OPEN.

SECTIONS
## #start–#end — Short title (date, part of day, place)
PLOT:
- What happened, why, and what it changed, in two to four sentences. (#12, #15)
- …
- The sections cover #{{from}}–#{{to}} in order, with no gap and no overlap. Start a new section where the story turns; most cover 10–20 messages.
- 2–6 bullets a section. One bullet is one event, not one message.
- Every sentence ends with the number of the message it comes from, as in (#12).
- Only what the log shows. Quote a line only when it turns the moment, word for word.

STATE AND OPEN
STATE is where each character, each relationship and the situation stand now; OPEN is the threads still unresolved. After the sections write a line \`---\`, then:
- If <current_state> is empty, follow the NEW CHAT note below.
- Otherwise list only what this stretch changes, one change per line under \`# STATE CHANGES\` and \`# OPEN CHANGES\`: \`ADD ## Heading :: - new line\`, \`EDIT ## Heading :: - old line copied exactly ==> - new line\`, \`DROP ## Heading :: - old line copied exactly\`. An empty list is (none). Never write the blocks out in full.

OUTPUT
- No greeting, no comment, no code block around the answer.
- Write in the language of the log unless a note below says otherwise.

<current_state>
{{state}}
</current_state>

<raw_log range="#{{from}}–#{{to}}">
{{raw}}
</raw_log>`;

// the note, the size and the language go before a closing "Before you write" step, so that step is read last
// (a later part of a long range already has the STATE the first part wrote, so it gets change lists again)
function compressExtra(tpl, vars, m, memo, size) {
    const noState = vars.state === undefined ? !splitTail(String(vars.archive ?? m.text ?? ''))[1].trim() : !String(vars.state).trim() || String(vars.state).trim() === '(없음)';
    const fresh = /NEW CHAT note/.test(tpl) && noState ? `\n\n${NEW_CHAT_NOTE.split('{{from}}').join(vars.from ?? '').split('{{to}}').join(vars.to ?? '')}` : '';
    return fresh + memoBlock(memo) + size + langBlock(m.text);
}
// where the closing "# N. Before you write" step starts (its number moved from 9 to 8 in 3.89.2; custom copies keep theirs)
export const beforeAt = text => { let at = -1; for (const mt of String(text).matchAll(/\n# \d+\. Before you write/g)) at = mt.index; return at; };
// A template that opens with <raw_log> … <current_state> and closes on "# N. Before you write" goes out block by block,
// each in its own tag, in the order 장면별 uses (1.0.7): the rules, the AU note, STATE, the lorebook, the raw log,
// this stretch's notes, and the closing check last. Returns null for any other template.
const AU_HEAD = /^\[AU — read this first\]\n/;
function compressBlocks(tpl, vars, m, memo, size, lore) {
    const body = fillPrompt(tpl, { recent: recentSections(vars.archive ?? m.text), ...vars });
    const cut = body.indexOf('</current_state>'), last = beforeAt(body);
    if (!/^\s*<raw_log\b/.test(body) || cut < 0 || last < cut) return null;
    const head = body.slice(0, cut + 16).trim(), at = head.lastIndexOf('<current_state>');
    if (at < 0) return null;
    const rules = body.slice(cut + 16, last).trim();
    const au = auBlock(m).trim().replace(AU_HEAD, ''), notes = compressExtra(tpl, vars, m, memo, size).trim(), lb = String(lore || '').trim();
    return {
        rules: /^<rules>/.test(rules) ? rules : `<rules>\n${rules}\n</rules>`,
        bare: rules,
        rest: `${au ? `<au>\n${au}\n</au>\n\n` : ''}${head.slice(at)}${lb ? `\n\n<lorebook>\n${lb}\n</lorebook>` : ''}\n\n${head.slice(0, at).trim()}${notes ? `\n\n<this_request>\n${notes}\n</this_request>` : ''}\n\n${body.slice(last + 1)}`,
    };
}
// lore: the lorebook block (lore.js loreBlock), '' when there is none
export const compressPrompt = (tpl, vars, m, memo = '', size = '', lore = '') => {
    const bl = compressBlocks(tpl, vars, m, memo, size, lore);
    if (bl) return `${bl.rules}\n\n${bl.rest}`;
    // any other template keeps its own order: the AU note after <current_state> (or on top), the notes before a closing
    // check, the lorebook at the end
    const body = fillPrompt(tpl, { recent: recentSections(vars.archive ?? m.text), ...vars });
    const au = auBlock(m), cut = body.indexOf('</current_state>');
    const extra = compressExtra(tpl, vars, m, memo, size);
    const withAu = !au ? body : cut >= 0 ? `${body.slice(0, cut + 16)}\n\n${au.trim()}${body.slice(cut + 16)}` : au + body;
    const at = beforeAt(withAu);
    return (at >= 0 ? `${withAu.slice(0, at).replace(/\s+$/, '')}${extra}\n\n${withAu.slice(at + 1)}` : withAu + extra) + lore;
};

// 규칙은 시스템 메시지로: the rules (after <current_state>, up to "# N. Before you write") go in the system part;
// the AU block, the state, the lorebook, the raw log, this stretch's notes and the closing step stay in the request.
// Turned off, or a template without both marks: everything in the request, as before.
export const rulesInSystem = () => !!globalSettings().rulesInSystem;
export function compressParts(tpl, vars, m, memo = '', size = '', lore = '') {
    const bl = rulesInSystem() ? compressBlocks(tpl, vars, m, memo, size, lore) : null;
    if (!bl) return { system: '', prompt: compressPrompt(tpl, vars, m, memo, size, lore) };
    return { system: bl.bare, prompt: `[The rules for this job are in the system message. Follow them.]\n\n${bl.rest}` };
}

// An AU answer that forgot its prefix or divider gets them: "## #12–#30" → "## AU #12–#30",
// "# STATE AT #30" → "# STATE AT AU #30", and "# ── AU ──" above the first new section.
// a section title without its "Y2 #1–#9 — " lead, for telling one section from another
export const bareTitle = t => String(t).replace(/^#+\s*/, '').replace(RANGE_HEAD, '$5').replace(/^\s*[—–-]\s*/, '').trim().toLowerCase();

// Sections a model copied out of the archive instead of writing new ones: a title the archive already has,
// most of its lines already in the archive, or a range that ends before the stretch it was asked for.
export function dropReproduced(body, archive, from) {
    const secs = parseSections(body);
    const known = parseSections(archive).filter(x => !x.group && RANGE_HEAD.test(x.title));
    const titles = new Set(known.map(x => bareTitle(x.title)));
    const lines = new Set(String(archive).split('\n').map(l => l.trim()).filter(l => l.length > 30));
    let out = '', dropped = 0, at = 0;
    for (const x of secs) {
        const r = x.group ? null : String(x.title).match(RANGE_HEAD);
        if (!r) continue;
        const own = body.slice(x.start, x.end).split('\n').slice(1).map(l => l.trim()).filter(l => l.length > 30);
        const copied = own.length && own.filter(l => lines.has(l)).length / own.length >= 0.6;
        if (Math.max(+r[2], +r[4]) < from || titles.has(bareTitle(x.title)) || copied) {
            out += body.slice(at, x.start); at = x.end; dropped++;
        }
    }
    out += body.slice(at);
    return { text: dropped ? out.replace(/\n{3,}/g, '\n\n').trim() : body, dropped };
}

export function auFix(text, m) {
    const a = auOf(m);
    if (!a.on) return text;
    // a heading the archive already has (a section the model copied) keeps its own numbering, so the
    // append window can still see it as already there
    const have = new Set(parseSections(m.text).filter(x => !x.group && RANGE_HEAD.test(x.title)).map(x => bareTitle(x.title)));
    let out = String(text || '')
        .replace(/^(##\s+)#(\d+\s*[–—~-]\s*#?\d+)(.*)$/gm, (all, h, r, rest) => (have.has(bareTitle(`#${r}${rest}`)) ? all : `${h}${a.name} #${r}${rest}`))
        .replace(/^(#\s+(?:STATE|OPEN)\s+AT\s+)#(\d+)/gm, `$1${a.name} #$2`)
        .replace(/^(_(?:True|Unresolved) at )#(\d+)/gm, `$1${a.name} #$2`);
    if (!hasAuDivider(m.text, a.name) && !hasAuDivider(out, a.name)) {
        const mt = /^##\s/m.exec(out);
        if (mt) out = `${out.slice(0, mt.index)}${auDivider(a.name)}\n\n${out.slice(mt.index)}`;
    }
    return out;
}

export function fillPrompt(tpl, vars) {
    let out = tpl;
    for (const [k, v] of Object.entries(vars)) out = out.split(`{{${k}}}`).join(v);
    return tpl.includes('{{raw}}') ? out : `${out}\n\n${vars.raw}`;
}

// ---- compress settings in the panel: extract options + prompt library

export function renderPromptSettings() {
    const g = globalSettings();
    $('#na_opt_hidden').prop('checked', !!g.skipHidden);
    $('#na_opt_tags').prop('checked', g.stripTags !== false);
    $('#na_quick_auto').prop('checked', !!g.quickAuto);
    $('#na_nudge').val(String(g.compressNudge === undefined || g.compressNudge === null || g.compressNudge === '' ? 60 : Number(g.compressNudge) || 0));
    const $h = $('#na_plib');
    if (!$h.length) return;
    const cur = activePrompt(g);
    const sorted = [...g.prompts].sort((a, b) => (b.fav - a.fav));
    $h.find('.na_psel').html(sorted.map(p => `<option value="${esc(p.id)}">${p.fav ? '★ ' : ''}${esc(p.name)}</option>`).join('')).val(cur.id);
    $h.find('.na_pfav').html(g.prompts.filter(p => p.fav).map(p =>
        `<button type="button" class="na_pchip ${p.id === cur.id ? 'on' : ''}" data-id="${esc(p.id)}">${esc(p.name)}</button>`).join(''));
    $h.find('.na_pstar i').attr('class', cur.fav ? 'fa-solid fa-star' : 'fa-regular fa-star');
    $h.find('.na_pstar').toggleClass('active', !!cur.fav);
    // the built-in prompts are used, not shown: no text box, no copy (3.238.20)
    const built = BUILTIN_PROMPTS.has(cur.id), edited = built && cur.text !== BUILTIN_TEXT[cur.id]();
    $h.find('.na_pdel, .na_pren, .na_pdup').prop('disabled', built);
    $h.find('.na_prompt_reset').toggle(edited);
    $h.find('.na_pbuilt').text(edited ? '수정한 기본 지시문입니다.' : '기본 지시문입니다.').toggle(built);
    $h.find('.na_phelp').toggle(!built);
    const $ta = $h.find('.na_prompt_ta').toggle(!built);
    if ($ta.data('pid') !== cur.id) $ta.val(built ? '' : cur.text).data('pid', cur.id);
}

export function bindPromptSettings() {
    const g = () => globalSettings();
    const $h = $('#na_plib').html(`
        <div class="na_pfav"></div>
        <div class="na_prow">
          <select class="text_pole na_psel"></select>
          <button type="button" class="na_icon na_pstar" title="즐겨찾기"><i class="fa-regular fa-star"></i></button>
          <button type="button" class="na_icon na_pnew" title="새 지시문"><i class="fa-solid fa-plus"></i></button>
          <button type="button" class="na_icon na_pdup" title="복제"><i class="fa-regular fa-clone"></i></button>
          <button type="button" class="na_icon na_pren" title="이름 바꾸기"><i class="fa-solid fa-i-cursor"></i></button>
          <button type="button" class="na_icon na_pdel" title="삭제"><i class="fa-regular fa-trash-can"></i></button>
        </div>
        <textarea class="text_pole na_prompt_ta" spellcheck="false" rows="9"></textarea>
        <div class="na_empty na_pbuilt"></div>
        <div class="na_pfoot">
          <details class="na_phelp">
            <summary>쓸 수 있는 자리표시</summary>
            <dl>
              <dt>{{raw}}</dt><dd>원문 (안 쓰면 맨 끝에 붙어요)</dd>
              <dt>{{from}} {{to}}</dt><dd>번호 범위</dd>
              <dt>{{last_section}}</dt><dd>아카이브 마지막 섹션</dd>
              <dt>{{state}}</dt><dd>지금의 STATE · OPEN</dd>
              <dt>{{archive}}</dt><dd>아카이브 전체</dd>
            </dl>
          </details>
          <button type="button" class="na_linkbtn na_prompt_reset">처음 모양으로 되돌리기</button>
        </div>`);
    $('#na_opt_hidden').on('change', function () { g().skipHidden = this.checked; saveGlobal(); });
    $('#na_opt_tags').on('change', function () { g().stripTags = this.checked; saveGlobal(); });
    $('#na_quick_auto').on('change', function () { g().quickAuto = this.checked; saveGlobal(); });
    $('#na_nudge').on('change', function () { g().compressNudge = Number(this.value) || 0; saveGlobal(); });
    const pick = id => { g().activePrompt = id; saveGlobal(); renderPromptSettings(); };
    const askName = async (title, value) => {
        const c = ctx();
        const v = await c.callGenericPopup($(`<div class="na_popup na_v2"><div class="na_v2_title"><b>${esc(title)}</b></div></div>`), c.POPUP_TYPE.INPUT, value, { okButton: '확인', cancelButton: '취소' });
        return typeof v === 'string' ? v.trim() : '';
    };
    $h.find('.na_psel').on('change', function () { pick(this.value); });
    $h.on('click', '.na_pchip', function () { pick($(this).data('id')); });
    $h.find('.na_pstar').on('click', () => { const p = activePrompt(g()); p.fav = !p.fav; saveGlobal(); renderPromptSettings(); });
    $h.find('.na_pnew').on('click', async () => {
        const name = await askName('새 지시문 이름', `지시문 ${g().prompts.length + 1}`);
        if (!name) return;
        const p = { id: newId(), name, text: '', fav: false };
        g().prompts.push(p); pick(p.id);
        $h.find('.na_prompt_ta').trigger('focus');
    });
    $h.find('.na_pdup').on('click', async () => {
        const src = activePrompt(g());
        if (BUILTIN_PROMPTS.has(src.id)) return;
        const name = await askName('복제한 지시문 이름', `${src.name} 사본`);
        if (!name) return;
        const p = { id: newId(), name, text: src.text, fav: false };
        g().prompts.push(p); pick(p.id);
    });
    $h.find('.na_pren').on('click', async () => {
        const p = activePrompt(g());
        if (BUILTIN_PROMPTS.has(p.id)) return;
        const name = await askName('이름 바꾸기', p.name);
        if (!name) return;
        p.name = name; saveGlobal(); renderPromptSettings();
    });
    $h.find('.na_pdel').on('click', async () => {
        const p = activePrompt(g());
        if (BUILTIN_PROMPTS.has(p.id)) return;
        if (!await confirm('지시문 삭제', `"${esc(p.name)}"을(를) 지울까요? 되돌릴 수 없어요.`, '지우기', { danger: true })) return;
        g().prompts = g().prompts.filter(x => x.id !== p.id);
        pick(g().prompts[0].id);
    });
    $h.find('.na_prompt_ta').on('input', function () { const p = activePrompt(g()); if (BUILTIN_PROMPTS.has(p.id)) return; p.text = this.value; saveGlobal(); });
    $h.find('.na_prompt_reset').on('click', () => {
        const p = activePrompt(g());
        if (!BUILTIN_PROMPTS.has(p.id)) return;
        p.text = BUILTIN_TEXT[p.id](); saveGlobal(); renderPromptSettings();
    });
    $('#na_cmp_settings').on('toggle', function () { if (this.open) renderPromptSettings(); });
    renderPromptSettings();
}
