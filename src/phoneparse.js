// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// 캐릭터 휴대폰: cleaning what a model sends back (text cut short, times in one shape, numbers read loosely).
// No other imports, so the pure sync modules and the tests can use it alone.
// text from a model's answer: an object or list where text belongs is no text (never "[object Object]")
export const str = (v, n) => (v !== null && typeof v === 'object' ? '' : String(v ?? '')).replace(/[ \t]+/g, ' ').trim().slice(0, n);
export const line = (v, n) => str(v, n).replace(/\s*\n\s*/g, ' ');
export const pad = x => String(x).padStart(2, '0');
// a date written with its month's name or 월: "1월 20일 15:00", "Jan 20", "January 20, 2027", "20. Januar" (the clock after it, if any)
const MONS = { jan: 1, feb: 2, mar: 3, mär: 3, apr: 4, may: 5, mai: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, dez: 12 };
// the whole word must be a month's name or the start of one ("Mar", "March", "März"; not "Mara", "Marco")
const FULL = ['january', 'february', 'march', 'märz', 'april', 'may', 'mai', 'june', 'juni', 'july', 'juli', 'august', 'september', 'sept', 'october', 'oktober', 'november', 'december', 'dezember'];
const month = w => { const s = String(w || '').toLowerCase(); return s.length >= 3 && FULL.some(f => f.startsWith(s)) ? MONS[s.slice(0, 3)] || 0 : 0; };
const named = v => {
    const s = String(v || ''), ko = s.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/), en = s.match(/\b([a-zä]{3,9})\.?\s+(\d{1,2})(?![\d:])/i), de = s.match(/(?<!\d)(\d{1,2})\.?\s+([a-zä]{3,9})\b/i);
    const [mo, d] = ko ? [Number(ko[1]), Number(ko[2])] : en && month(en[1]) ? [month(en[1]), Number(en[2])] : de && month(de[2]) ? [month(de[2]), Number(de[1])] : [0, 0];
    if (!(mo >= 1 && mo <= 12 && d >= 1 && d <= 31)) return '';
    const hm = s.match(/(\d{1,2}):(\d{2})/), ok = hm && Number(hm[1]) < 24 && Number(hm[2]) < 60;
    return `${pad(mo)}-${pad(d)}${ok ? ` ${pad(hm[1])}:${hm[2]}` : ''}`;
};
// an answer cut off before its JSON ends (the model ran out of room): a bracket still open, or a string, at the end
export const cutShort = out => {
    const t = String(out || '').replace(/```(?:json)?/gi, ''), a = t.indexOf('{');
    if (a < 0) return false;
    let d = 0, str = false, esc = false;
    for (const ch of t.slice(a)) {
        if (str) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') str = false; continue; }
        if (ch === '"') str = true; else if (ch === '{' || ch === '[') d++; else if (ch === '}' || ch === ']') d = Math.max(0, d - 1);
    }
    return str || d > 0;
};
// the order a chat's status lines write a date in when both numbers could be the month ("03.11."): month first unless
// the user said day first (상태창 날짜 순서, kept per chat). Only for dates written with "." or "/": "MM-DD" with dashes is
// always month first (the phone's own and the model's answers)
let orderOf = () => '', held = null;
export const dateOrderSource = f => { orderOf = f; };
export const dayFirstChat = () => { try { return (held ?? orderOf()) === 'dm'; } catch { return false; } };
// one 폰 만들기 or 반영 reads every date by the order it started with (the setting changed meanwhile counts from the next)
// (runs can overlap, an app filled while another is: each keeps its place in a list and leaves only itself, so a run
// ending first never puts back an order another run set; with none running, the chat's own setting)
const runs = [];
export function withDateOrderSync(order, fn) { const me = { order }; runs.push(me); held = order; try { return fn(); } finally { const i = runs.indexOf(me); if (i >= 0) runs.splice(i, 1); held = runs.length ? runs[runs.length - 1].order : null; } }
export async function withDateOrder(order, fn) { const me = { order }; runs.push(me); held = order; try { return await fn(); } finally { const i = runs.indexOf(me); if (i >= 0) runs.splice(i, 1); held = runs.length ? runs[runs.length - 1].order : null; } }
// what "evidence" may quote in a request: everything but the blocks the code makes for the model (OWNER'S CLOCK and its
// time choices, the app's records, dates, rates, names). A block it doesn't make stays: the story's own, and a part of the
// story that only looks like one ("[BREAKING NEWS]", "[A text from Mina]" in a message)
// (by their whole names, each ending its header or followed by " —": "[DATE NIGHT]", "[DIARY ENTRY]", "[BANK ALERT]",
// "[DAYS LATER]" are the story's)
const CODE_BLOCKS = /^\[(?:OWNER'S CLOCK|PHONE NOW|MONEY NOW|INVESTMENTS NOW|LIFE NOW|WEATHER NOW|EXISTING (?:ACCOUNTS|PUBLIC PRICES|QUOTES|ARCHIVE|SCHEDULES)|EVALUATION DATE|FX PAIRS|SAVED RATES|CURRENCY|ACCOUNT CURRENCIES|PUBLIC SECURITIES|WEALTH|FINANCIAL SCALE|BANK|REBUILD(?: ACCOUNTS)?|MONEY ALREADY MOVED|ORDERED|DAYS|STORY DAYS|DATE|LIVES IN|COUNTRY|OWNER COUNTRY|PHONE COUNTRY|STORY YEAR|NAMES|ONLY THESE|[A-Z ]+ SO FAR|EVENTS ON THE PHONE|DELIVERY SHOPS|SHOPS|NEARBY|PUT ON THE PHONE NOW|SCENES WITH|DEVICE|BODY ON THE PHONE NOW|DIARY|PEOPLE AROUND)(?=\]|\s+—)/;
// (a part of a message that starts like one, "[BANK]\n…" with the chat's messages after it, "[#13] Mina: …", is the
// story's: no block the code makes holds a chat message or an archive section)
const IN_STORY = /\n(?:\[#\d+[^\]\n]*\]|## )/;
export const storyText = input => String(input || '').split(/\n\n(?=\[[A-Z][A-Z'’ ]+[^\]\n]*\]\n)/).filter(b => !CODE_BLOCKS.test(b) || IN_STORY.test(b)).join('\n\n');
// a request built by the app (sideRequest) knows its story part exactly: the archive, the chat, the world, the lorebook and the
// owner's profile as they went in, a "[BANK]" paragraph closing the last message too. Evidence goes by that; any other text
// by storyText
const STORY_OF = new Map();
export const rememberStory = (input, story) => { STORY_OF.delete(input); STORY_OF.set(input, story); while (STORY_OF.size > 24) STORY_OF.delete(STORY_OF.keys().next().value); return input; };
export const storyPart = input => STORY_OF.get(input) ?? storyText(input);
export const swapDate = (a, b, sep) => Number(b) <= 12 && (Number(a) > 12 || sep !== '-' && Number(a) <= 31 && dayFirstChat());
export const when = v => {
    // "10-25 21:00", or with the year in front ("2026-10-25 21:00", "2026/10/25T21:00") or after ("25.10.2026 21:00", "10/25/2026 9:00")
    const mt = String(v || '').match(/(?:^|\D)(?:\d{4}[-/.])?(\d{1,2})[-/.](\d{1,2})(?:[-/.]\s?\d{4})?(?:\.?,?[ T]+(\d{1,2}):(\d{2}))?/);
    // the day first where the month can't come first ("26.10.", "26/10/2026"), unless a year led ("2026-10-26")
    // and when the chat writes day first (its 상태창 날짜 순서), any date of two numbers with dots or slashes
    if (mt && !/^\d{4}/.test(mt[0].replace(/^\D/, '')) && swapDate(mt[1], mt[2], (/\d{1,2}([-/.])\d/.exec(mt[0]) || [])[1])) [mt[1], mt[2]] = [mt[2], mt[1]];
    if (!mt || !(Number(mt[1]) >= 1 && Number(mt[1]) <= 12) || !(Number(mt[2]) >= 1 && Number(mt[2]) <= 31)) return named(String(v || '').replace(/(\d)(?:st|nd|rd|th)\b/gi, '$1'));
    // a clock that can't be ("25:99") is dropped, the day stays
    const ok = mt[3] && Number(mt[3]) < 24 && Number(mt[4]) < 60;
    return `${pad(mt[1])}-${pad(mt[2])}${ok ? ` ${pad(mt[3])}:${mt[4]}` : ''}`;
};
// ---- 한국어 시각: only these shapes, nothing else.
//   "16시" · "16시 15분" · "16시 15분 30초" · "4시 반", with 오전 · 오후 · 새벽 · 아침 · 낮 · 저녁 · 밤 (or AM · PM) before or
//   after it, and in Korean words: "오후 세시" · "세 시 반" · "열두 시 십오 분".
// koClocks finds them in a text; a field is a clock only when it holds one and nothing more than a label, a weekday, a zone
// and marks (fieldRest): "3시 넘어서", "3시쯤", "3시 15분 전" are no clock because of what else is there, never by a list of
// words
const KO_SP = String.raw`[ \t ]`;
const KO_HOURS = ['한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두'];
const KO_HOUR = String.raw`\d{1,2}|열한|열두|다섯|여섯|일곱|여덟|아홉|열|한|두|세|네`;
const KO_DIGITS = '일이삼사오육칠팔구';
const KO_MIN = String.raw`\d{1,2}|[이삼사오]?십[${KO_DIGITS}]?|[${KO_DIGITS}]`;
const koHour = w => /^\d+$/.test(w) ? Number(w) : KO_HOURS.indexOf(w) + 1;
const koMin = w => { if (/^\d+$/.test(w)) return Number(w); const d = c => KO_DIGITS.indexOf(c) + 1, [t, o] = w.includes('십') ? w.split('십') : [null, w]; return (t === null ? 0 : t ? d(t) * 10 : 10) + (o ? d(o) : 0); };
const KO_MER = String.raw`(?:오전|오후|새벽|아침|낮|저녁|밤|[aApP]\.?[mM]\.?)`;
const KO_CLOCK_SRC = String.raw`(?<![\p{L}\p{N}.:])(?:(${KO_MER})${KO_SP}*)?(${KO_HOUR})${KO_SP}*시(?:${KO_SP}*(?:(${KO_MIN})${KO_SP}*분(?:${KO_SP}*\d{1,2}${KO_SP}*초)?|(반)))?(?:${KO_SP}*(${KO_MER}))?(?![\p{L}\p{N}])`;
const KO_CLOCK_ALL = new RegExp(KO_CLOCK_SRC, 'gu'), KO_CLOCK_ONE = new RegExp(KO_CLOCK_SRC, 'u');
// every Korean clock in a text, in order, with where it is: { index, text, h, m }
export function koClocks(text) {
    const out = [];
    for (const hit of String(text || '').matchAll(KO_CLOCK_ALL)) { const c = koClock(hit); if (c) out.push({ index: hit.index, text: hit[0], ...c }); }
    return out;
}
// a reading's hour and minute, or null (an hour no clock has, or one no twelve-hour clock has with 오전 · 오후 and the like)
export const koClock = hit => hit ? merClock(hit[1] || hit[5] || '', !!(hit[1] && hit[5]), koHour(hit[2]), hit[4] ? 30 : hit[3] ? koMin(hit[3]) : 0) : null;
// 오전 · 오후 and the like, the same for every clock, Korean or colon ("밤 1시" and "밤 1:00" are both 01:00): 오후 · 저녁 · PM
// add twelve, 낮 up to 6 too, 밤 from 6 (밤 · 저녁 12 is midnight), 오전 · 새벽 · 아침 · AM keep the hour (12 is midnight)
function merClock(mer, both, h0, m) {
    if (both || !(m >= 0 && m <= 59)) return null;
    let h = h0;
    if (mer) {
        // (0시: 오전 · 새벽 · 밤 0시 is midnight, 오후 · 낮 0시 noon)
        if (h0 === 0) return /^(?:오전|새벽|밤|[aA])/.test(mer) ? { h: 0, m } : /^(?:오후|낮|[pP])/.test(mer) ? { h: 12, m } : null;
        if (!(h0 >= 1 && h0 <= 12)) return null;
        if (/^(?:오후|[pP])/.test(mer)) h = h0 % 12 + 12;
        else if (/^저녁/.test(mer)) h = h0 === 12 ? 0 : h0 + 12;
        else if (/^낮/.test(mer)) h = h0 === 12 ? 12 : h0 <= 6 ? h0 + 12 : h0;
        else if (/^밤/.test(mer)) h = h0 === 12 ? 0 : h0 >= 6 ? h0 + 12 : h0;
        else h = h0 % 12;
    } else if (!(h0 >= 0 && h0 <= 23)) return null;
    return { h, m };
}
// a colon clock, "19:30", "19:30:15", "오후 7:30", "7:30 PM", or "7pm", with the same words on either side
const COLON_TOKEN = new RegExp(String.raw`(?<![\p{L}\p{N}.:+\-])(?:(${KO_MER})${KO_SP}*)?(?:(\d{1,2})${KO_SP}*:${KO_SP}*(\d{2})(?::(\d{2}))?|(\d{1,2})(?=${KO_SP}*[aApP]\.?[mM]))(?:${KO_SP}*(${KO_MER}))?(?![\p{L}\p{N}:])`, 'gu');
// what a time field may show around its date and clock: a label ("시간:", "Time:"), a weekday ("(목)", "목요일", "Thu"), a
// zone ("KST", "UTC+9") and marks ("⏰", "|", "·"). Whatever is left is a word, and the field no clock
const FIELD_LABEL = /(?:현재[ \t ]*)?(?:시간|시각|일시|날짜|time|date)[ \t ]*[:：]/giu;
const FIELD_WEEKDAY = /[(（][ \t ]*[월화수목금토일](?:요일)?[ \t ]*[)）]|(?<!\p{L})[월화수목금토일]요일(?!\p{L})|(?<![A-Za-z])(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tues?|wed|thur?s?|fri|sat|sun)\.?(?![A-Za-z])/giu;
const FIELD_ZONE = /(?<![A-Za-z])(?:(?:UTC|GMT)(?:[ \t ]*[+-][ \t ]*\d{1,2}(?::?\d{2})?)?|KST|JST|HKT|SGT|CST|EST|EDT|CDT|MST|MDT|PST|PDT|AKST|AKDT|HST|BST|IST|CET|CEST|EET|EEST|WET|WEST|MSK|AEST|AEDT|ACST|AWST|NZST|NZDT|ICT|WIB|PHT)(?![A-Za-z])/gu;
// (and what a status window shows beside them: today, a day count, the weather: "오늘", "Day 3", "D+3", "D-3", "3일째", "☁️ 12°C",
// "맑음")
// a field that names the weather: an emoji, a temperature, a sky word (Korean "비" and "눈" only as words of their own)
export const WEATHER = /[☀🌤⛅🌥☁🌦🌧⛈🌩🌨❄☃🌫🌪☔💨🌬🌞]|(?:영하\s*)?[-−]?\d+(?:[.,]\d+)?\s*(?:°\s*[CF]?|℃|℉|도(?![가-힣]))|맑|흐림|흐린|흐려|구름|눈발|눈보라|폭설|함박눈|소나기|장대비|폭우|장마|이슬비|가랑비|보슬비|진눈깨비|안개|천둥|번개|뇌우|강풍|돌풍|바람(?:이|\s)*(?:세|강|많|쌩)|폭염|한파|무더|쌀쌀|습(?:도|함|한)|(?<![가-힣])(?:비|눈)(?:(?![가-힣])|(?=[가이옴와]))|\b(?:sunny|cloudy|overcast|rain\w*|snow\w*|fog\w*|mist\w*|clear|storm\w*|thunder\w*|drizzl\w*|hail|windy|humid|sonnig|regen|schnee|bewölkt|nebel|gewitter|pluie|neige|nuageux|soleil|lluvia|nieve|nublado)\b|晴|雨|雪|曇|霧|多云|阴/iu;
const FIELD_TODAY = /(?<!\p{L})(?:오늘|today)(?!\p{L})/giu;
const FIELD_DAYS = /(?<![A-Za-z])(?:day[ \t\u00a0]*|D[ \t\u00a0]*[+-][ \t\u00a0]*)\d{1,4}(?!\p{N})|(?<![\p{L}\p{N}])\d{1,4}[ \t\u00a0]*일[ \t\u00a0]*(?:째|차)(?!\p{L})/giu;
const FIELD_TEMP = /(?:영하[ \t\u00a0]*)?[-−]?\d+(?:[.,]\d+)?[ \t\u00a0]*(?:°[ \t\u00a0]*[CF]?|℃|℉|도(?!\p{L}))/giu;
// (a sky word as a word of its own, with a particle: "맑음", "비가", "구름 많음", "partly cloudy"; never part of another word,
// "Mister", "구름다리")
const WEATHER_PHRASE = /(?<!\p{L})(?:구름[ \t\u00a0]*(?:많음|조금|낌)|(?:비|눈)[가이]?[ \t\u00a0]*(?:옴|내림|그침)|(?:partly|mostly|light|heavy|scattered)[ \t\u00a0]+(?:cloudy|clouds|rain|snow|showers))(?!\p{L})/giu;
const WEATHER_WORD = /^(?:맑음|맑은|맑고|맑아|맑|흐림|흐린|흐리고|흐려|흐리|구름|눈발|눈보라|폭설|함박눈|소나기|장대비|폭우|장마|이슬비|가랑비|보슬비|진눈깨비|안개|천둥|번개|뇌우|강풍|돌풍|바람|폭염|한파|무더위|쌀쌀|쌀쌀함|습함|습도|비|눈|황사|우박|태풍|sunny|cloudy|overcast|rain|rainy|raining|snow|snowy|snowing|fog|foggy|mist|misty|clear|storm|stormy|thunder|thunderstorms?|drizzle|hail|windy|humid|showers?|sonnig|regen|schnee|bewölkt|nebel|gewitter|pluie|neige|nuageux|soleil|lluvia|nieve|nublado|晴|雨|雪|曇|霧|多云|阴)(?:이|가|은|는|도|와|과|옴|임)?$/iu;
const fieldRest = t => String(t || '').replace(FIELD_LABEL, ' ').replace(FIELD_WEEKDAY, ' ').replace(FIELD_ZONE, ' ').replace(FIELD_TODAY, ' ').replace(FIELD_DAYS, ' ').replace(FIELD_TEMP, ' ')
    .replace(WEATHER_PHRASE, ' ').split(/[^\p{L}\p{N}]+/u).filter(w => w && !WEATHER_WORD.test(w)).join(' ');
// a field that is one Korean clock and nothing else (fieldRest): "HH:MM", or ''
export const koClockText = text => { const c = fieldClock(text); return c && c.ko && !c.date ? `${pad(c.h)}:${pad(c.m)}` : ''; };
// every clock in a text, colon or Korean, in order: { index, text, h, m, ko } (a zone, "UTC+09:00", is none; "2026-11-07T19:30"
// is its date and its clock)
const zoneless = text => String(text || '').replace(FIELD_ZONE, z => ' '.repeat(z.length)).replace(/(\d)T(?=\d{1,2}:\d{2})/g, '$1 ');
export function clockTokens(text) {
    const s = zoneless(text), out = [];
    for (const hit of s.matchAll(COLON_TOKEN)) {
        if (hit[4] !== undefined && Number(hit[4]) > 59) continue;
        const c = merClock(hit[1] || hit[6] || '', !!(hit[1] && hit[6]), Number(hit[2] ?? hit[5]), Number(hit[3] ?? 0));
        if (c) out.push({ index: hit.index, text: hit[0], ...c, ko: false });
    }
    for (const c of koClocks(s)) out.push({ ...c, ko: true });
    return out.sort((a, b) => a.index - b.index);
}
// "HH:MM", and the ways a model or a status line may write a clock: "7:00 PM", "오후 7:00", "7pm", "19시", "19시 30분",
// "11월 7일 오후 3시" (its date beside it)
export const hhmm = v => {
    const s = String(v || ''), c = fieldClock(s);
    if (c) return `${pad(c.h)}:${pad(c.m)}`;
    // (a Korean clock with anything else in its field, "3시 넘어서", "3시 15분 전", or one no clock has, "오후 16시", is no time
    // at all: never its first numbers read the old way; a colon clock in a model's answer is as before, "15:00 이후")
    if (KO_CLOCK_ONE.test(s)) return '';
    const t = clockTokens(s).find(x => !x.ko);
    return t ? `${pad(t.h)}:${pad(t.m)}` : '';
};
// Dated clock spans for reflection hints: never borrow a bare hour from another line or sentence.
// Keep the exact span for the model; normalize only the separate date and clock captures.
const MONTH_WORD = [...new Set(FULL.flatMap(w => Array.from({ length: w.length - 2 }, (_, i) => w.slice(0, i + 3))))].sort((a, b) => b.length - a.length).join('|');
const CLOCK_DATE = String.raw`(?:\d{4}[-/.])?\d{1,2}[-/.]\d{1,2}(?:[-/.][ \t\u00a0]?\d{4})?|(?:\d{4}년[ \t\u00a0]*)?\d{1,2}[ \t\u00a0]*월[ \t\u00a0]*\d{1,2}[ \t\u00a0]*일|(?:${MONTH_WORD})\.?[ \t\u00a0]+\d{1,2}(?:st|nd|rd|th)?(?:,?[ \t\u00a0]+\d{4})?|\d{1,2}(?:st|nd|rd|th)?\.?[ \t\u00a0]+(?:${MONTH_WORD})\.?(?:,?[ \t\u00a0]+\d{4})?`;
// Meridiem belongs to this clock on either side, never to another sentence or line.
const CLOCK_MERIDIEM = String.raw`(?:[ap](?:\.m\b\.?|m\b)|(?:오전|오후|새벽|아침|낮|저녁|밤)(?!\p{L}))`;
const DATED_CLOCK = new RegExp(String.raw`(?<![\p{L}\p{N}])(${CLOCK_DATE})\.?[,]?(?:[ \t\u00a0]+|T)((?:${CLOCK_MERIDIEM}[ \t\u00a0]*)?\d{1,2}[ \t\u00a0]*:[ \t\u00a0]*\d{2}(?::\d{2})?(?:[ \t\u00a0]*${CLOCK_MERIDIEM})?)(?![\p{L}\p{N}:])`, 'giu');
const HAS_MERIDIEM = new RegExp(CLOCK_MERIDIEM, 'iu');
const realDay = (md, year) => { const [mo, d] = md.split('-').map(Number), y = Number(year) || 2000; return mo >= 1 && mo <= 12 && d >= 1 && d <= new Date(Date.UTC(y, mo, 0)).getUTCDate(); };
export function datedClocks(text, { positions = false } = {}) {
    const out = [];
    for (const hit of String(text || '').matchAll(DATED_CLOCK)) {
        // Reflection hints must not turn an invalid twelve-hour clock into a plausible time.
        const hour = Number(/(\d{1,2})[ \t]*:/.exec(hit[2])?.[1]);
        if (HAS_MERIDIEM.test(hit[2]) && !(hour >= 1 && hour <= 12)) continue;
        const day = when(hit[1]).slice(0, 5), clock = hhmm(hit[2]);
        // a day no calendar has (02-30, 04-31, 02-29 of a year that isn't a leap year) is no clock reading
        if (day && !realDay(day, yearIn(hit[1]))) continue;
        if (day && clock) out.push({ sourceTime: hit[0], local: `${day} ${clock}`, ...(positions ? { position: hit.index } : {}) });
    }
    // and a date with a Korean clock after it ("11월 5일 16시 15분", "2026년 11월 5일 오후 4시 15분", "11월 5일(목) 16시 15분",
    // "11월 5일,16시 15분"), or a colon clock after a weekday in brackets ("11월 5일(목) 16:15") the reading above can't see
    const s = String(text || ''), taken = new Set(out.map(x => s.indexOf(x.sourceTime)));
    for (const hit of s.matchAll(DATE_HEAD)) {
        if (taken.has(hit.index)) continue;
        const rest = s.slice(hit.index + hit[0].length), day = when(hit[1]).slice(0, 5);
        if (!day || !realDay(day, yearIn(hit[1]))) continue;
        // (only right after the date: the clock and what may follow it fit in 60 characters)
        const ko = koClocks(rest.slice(0, 60))[0];
        let clock = '', span = '';
        if (ko && ko.index === 0) { clock = `${pad(ko.h)}:${pad(ko.m)}`; span = ko.text; }
        else if (hit[2]) { const c = COLON_HEAD.exec(rest); if (c) { const hour = Number(/(\d{1,2})[ \t]*:/.exec(c[1])[1]); if (!(HAS_MERIDIEM.test(c[1]) && !(hour >= 1 && hour <= 12))) { clock = hhmm(c[1]); span = c[1]; } } }
        if (clock) out.push({ sourceTime: hit[0] + span, local: `${day} ${clock}`, ...(positions ? { position: hit.index } : {}) });
    }
    return positions ? out.sort((a, b) => a.position - b.position) : out;
}
// a field that is a clock: one clock (a colon one, or a Korean one) and maybe its date, with nothing else but what fieldRest
// lets be: { clock, date, h, m, ko } (the clock and the date as the field writes them, the date with its weekday), or null.
// One reader for a status line's part, a <tracker>'s first field, an HTML time field and a model's time
const FIELD_DATE = new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${CLOCK_DATE})(?![\p{L}\p{N}])`, 'giu');
export function fieldClock(text) {
    const s = String(text || '');
    if (s.length > 200) return null;
    const hits = clockTokens(s);
    if (hits.length !== 1) return null;
    const { index, text: clock, h, m, ko } = hits[0], t = zoneless(s), rest = `${t.slice(0, index)} ${t.slice(index + clock.length)}`.replace(FIELD_TEMP, ' '), dates = rest.match(FIELD_DATE) || [];
    if (dates.length > 1 || fieldRest(dates.length ? rest.replace(dates[0], ' ') : rest)) return null;
    return { clock: s.slice(index, index + clock.length).trim(), date: dates.length ? [dates[0], ...(rest.match(FIELD_WEEKDAY) || [])].map(x => x.trim()).join(' ') : '', h, m, ko };
}
const DATE_HEAD = new RegExp(String.raw`(?<![\p{L}\p{N}])(${CLOCK_DATE})\.?(?:,?[ \t\u00a0]*([(（][^)）\n]{1,4}[)）]|[월화수목금토일]요일(?!\p{L})|(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tues?|wed|thur?s?|fri|sat|sun)\.?(?![A-Za-z])))?[ \t\u00a0]*[,，]?[ \t\u00a0]*`, 'giu');
const COLON_HEAD = new RegExp(String.raw`^((?:${CLOCK_MERIDIEM}[ \t\u00a0]*)?\d{1,2}[ \t\u00a0]*:[ \t\u00a0]*\d{2}(?::\d{2})?(?:[ \t\u00a0]*${CLOCK_MERIDIEM})?)(?![\p{L}\p{N}:])`, 'iu');
// Time-only HTML hints are read before the normal text cleaner removes the element names.
// This is an inert tokenizer, not a DOM: no scripts, styles, URL fetching, or HTML execution.
// Keep these boundaries aligned with cleanMessage in extract.js: time itself is a block there.
const HTML_INLINE = /^(?:b|i|u|s|em|strong|span|a|small|big|sub|sup|mark|font|code|kbd|del|ins|q|abbr|ruby|rt|rp)$/;
const HTML_REMOVED = /^(?:think|thinking|thought|reasoning|scene_plan)$/;
const HTML_VOID = /^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/;
const HTML_RAW = /^(?:script|style|textarea|title|xmp|iframe|noembed|noframes|plaintext)$/;
const HTML_HIDDEN = /^(?:think|thinking|thought|reasoning|analysis|scene_plan|template|blockquote|q|pre|code)$/;
const HTML_DURATION = /(?:^|[\s:_-])(?:duration|elapsed|countdown|timer)(?=$|[\s:_-])/i;
const CLOCK_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', colon: ':', Tab: '\t', NewLine: '\n', ensp: '\u2002', emsp: '\u2003', thinsp: '\u2009' };
const clockHtmlText = text => text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (all, key) => {
    if (key[0] !== '#') return CLOCK_ENTITIES[key] ?? all;
    const n = /^#x/i.test(key) ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : all;
});
// Adjacent dated spans must use only the entities the existing cleaner actually decodes.
const clockVisibleText = text => text.replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/g, (_, key) => key === 'nbsp' ? ' ' : key === '#39' ? "'" : CLOCK_ENTITIES[key]);
// a time field that is a clock alone, colon or Korean, with what fieldRest lets be beside it ("⏰ 19:30", "19:30 KST", "시간:
// 19:30", "오후 4시 15분"), never its date (a dated field is a stamp)
const fieldOnly = (text, ko) => { const c = fieldClock(text); return c && !c.date && c.ko === ko ? `${pad(c.h)}:${pad(c.m)}` : ''; };
const htmlClockOnly = text => fieldOnly(text, false);
const htmlKoOnly = text => fieldOnly(text, true);
const HIDDEN_STYLE = /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*(?:hidden|collapse))\s*(?:!important\s*)?(?:;|$)/i;
// Code spans may use any equal-length backtick runs, even across one paragraph's line breaks.
// Index the next same-sized run first, so unmatched backticks do not repeatedly scan the whole text.
// One barrier per omitted line keeps offsets without creating a tokenizer chunk for every hidden character.
const clockMask = text => text.replace(/[^\n]+/g, line => '\0' + ' '.repeat(line.length - 1));
const htmlClockCode = (text, preserve = false) => text.split(/(\0|\r?\n[ \t]*\r?\n)/).map(part => {
    const runs = [...part.matchAll(/`+/g)], next = new Map(), pieces = [];
    for (let i = runs.length - 1; i >= 0; i--) {
        runs[i].next = next.get(runs[i][0].length);
        next.set(runs[i][0].length, i);
    }
    let from = 0;
    for (let i = 0; i < runs.length; i++) {
        const run = runs[i], end = runs[run.next];
        let slash = run.index;
        while (slash > 0 && part[slash - 1] === '\\') slash--;
        if ((run.index - slash) % 2 || !end) continue;
        const omitted = part.slice(run.index, end.index + end[0].length);
        pieces.push(part.slice(from, run.index), preserve === 'offsets' ? clockMask(omitted) : preserve ? omitted.replace(/[^\n]/g, ' ') : '\0');
        from = end.index + end[0].length;
        i = run.next;
    }
    pieces.push(part.slice(from));
    return pieces.join('');
}).join('');
// Markdown quotes and sample code are not current-clock evidence. Keep a barrier at each omission.
const htmlClockMarkup = (raw, preserve = false) => {
    let fence = '';
    const visible = String(raw || '').split('\n').map(line => {
        const edge = /^[ \t]*(`{3,}|~{3,})([^\n]*)$/.exec(line), omitted = preserve === 'offsets' ? clockMask(line) : preserve ? ' '.repeat(line.length) : '\0';
        if (fence) {
            if (edge && edge[1][0] === fence[0] && edge[1].length >= fence.length && !edge[2].trim()) fence = '';
            return omitted;
        }
        if (/^[ \t]*>/.test(line)) return omitted;
        if (edge && (edge[1][0] !== '`' || !edge[2].includes('`'))) { fence = edge[1]; return omitted; }
        return line;
    }).join('\n');
    return htmlClockCode(visible, preserve);
};
export function htmlClocks(raw, { positions = false } = {}) {
    return readHtmlClocks(htmlClockMarkup(raw, positions ? 'offsets' : false), false, null, positions);
}
// the HTML time fields that show a date with their clock ("<span class="time">11.05 16:15</span>", "11월 5일 16시 15분",
// a clock right after its date on the screen): { sourceTime, local } (the story's own text is never read for these)
export function htmlDatedClocks(raw, { positions = false } = {}) {
    const stamps = [];
    readHtmlClocks(htmlClockMarkup(raw, 'offsets'), false, null, true, stamps);
    // (one stamp once: a time field inside another gives it twice, the inner one first, from further on; two equal fields
    // side by side stay two)
    const out = stamps.filter((x, i) => { const y = stamps[i + 1]; return !(y && y.local === x.local && y.sourceTime === x.sourceTime && y.position < x.position); });
    return positions ? out : out.map(({ position, ...x }) => x);
}
// Context fields retain their written meaning. They are not current-clock candidates or conversions.
// (a field longer than 60 characters is never one: a big block around the message is not read through)
// (nor one across a line break, a hidden part or a block between its date and its clock: those keep them apart, "\0")
const htmlTimeField = text => { const s = text.replace(/\s+/g, ' ').trim(); return s.length <= 60 && !s.includes('\0') && !!fieldClock(s); };
const htmlFieldLabel = (name, attrs) => {
    // Original names only: never style, title, event handlers, URLs, or entire HTML.
    const cls = String(attrs.class || '').trim().replace(/\s+/g, ' '), id = String(attrs.id || '').trim().replace(/\s+/g, ' ');
    return [cls && cls.slice(0, 96), id && `#${id.slice(0, 64)}`].filter(Boolean).join(' ') || '';
};
export function htmlTimeFields(raw) {
    const excluded = [], source = String(raw || '');
    // Preserve hidden/inert ancestry before separating fenced sources.
    readHtmlClocks(htmlClockMarkup(source, true), true, excluded);
    let at = 0;
    const pieces = [];
    for (const [start, end] of excluded.sort((a, b) => a[0] - b[0])) {
        if (end <= at) continue;
        // (a left-out part, a comment, a quote, code or a hidden part, keeps the text on either side apart: never one field across it;
        // an empty one, or one of spaces only, keeps nothing apart, nor a part its style hides: no reader sees it, as for a dated
        // stamp)
        const part = source.slice(Math.max(at, start), end), empty = !/[^\s\u00a0]/.test(clockHtmlText(part.replace(/<[^>]*>/g, '')))
            || /^<[a-z][^>]*?(?:\shidden(?=[\s=/>])|\sstyle\s*=\s*(["'])(?:(?!\1).)*(?:display\s*:\s*none|visibility\s*:\s*(?:hidden|collapse)))/i.test(part);
        pieces.push(source.slice(at, Math.max(at, start)), part.replace(/[^\n]/g, ' ').replace(/ /, empty ? ' ' : '\0'));
        at = end;
    }
    pieces.push(source.slice(at));
    const input = pieces.join(''), groups = [], outside = [];
    let fence = '', body = [], language = '', number = 0;
    for (const line of input.split('\n')) {
        const edge = /^[ \t]*(`{3,}|~{3,})([^\n]*)$/.exec(line);
        if (fence) {
            if (edge && edge[1][0] === fence[0] && edge[1].length >= fence.length && !edge[2].trim()) {
                if (/^(?:html?|xhtml)?$/i.test(language)) {
                    const fields = readHtmlClocks(body.join('\n'), true);
                    if (fields.length) groups.push({ scope: 'fenced', block: ++number, fields });
                }
                fence = ''; body = [];
            } else body.push(line);
            outside.push('\0');
        } else if (edge && (edge[1][0] !== '`' || !edge[2].includes('`'))) {
            fence = edge[1]; language = edge[2].trim(); outside.push('\0');
        } else outside.push(line);
    }
    // A closed fence proves a separate embedded source, not what the displayed time means.
    const fields = readHtmlClocks(htmlClockMarkup(outside.join('\n')), true);
    if (fields.length) groups.unshift({ scope: groups.length ? 'outside' : 'html', fields });
    return groups;
}
export function htmlTimeContext(raw) {
    return htmlTimeFields(raw).filter(group => group.scope === 'fenced').map(group =>
        `[첨부파일 (메시지 내부의 HTML)]\n${group.fields.map(x => `${x.label}: ${x.sourceTime.replace(/\s+/g, ' ')}`).join('\n')}`
    ).join('\n');
}
// (the one date and clock a time field shows, with what else it shows around them: "⏰ 11.05 16:15", "11월 5일 16:15 (목)",
// "16:15 KST"; two in one field are neither)
// (never one a field tells a time before or past by: "11월 5일 16시 15분 전")
// (what it shows around them is a label, a weekday, a zone or a mark, "(목)", "KST", "Thu", "⏰": never a word more, "11월 5일
// 16시 15분 전", a story's line in a field named "timeline")
const fieldDated = t => {
    const hits = t.length <= 60 ? datedClocks(t) : [];
    if (hits.length !== 1) return null;
    const at = t.indexOf(hits[0].sourceTime), end = at + hits[0].sourceTime.length;
    return fieldRest(`${t.slice(0, at)} ${t.slice(end)}`) ? null : hits[0];
};
const wholeDated = node => { if (!node.marked || node.hiddenStyle) return null; const d = fieldDated(clockHtmlText(node.seen).replace(/\s+/g, ' ').trim()); return d ? { sourceTime: d.sourceTime, local: d.local } : null; };
// (a <time> whose datetime is a date and a clock, showing that clock alone: "<time datetime="2026-11-05T16:15">4:15 PM</time>" is
// 11-05 16:15; one showing another clock is none)
const datetimeStamp = node => {
    if (!node.marked || node.hiddenStyle) return null;
    const at = when(node.dt);
    if (!/^\d{2}-\d{2} \d{2}:\d{2}$/.test(at) || !realDay(at.slice(0, 5), yearIn(node.dt))) return null;
    const shown = clockHtmlText(node.seen).replace(/\s+/g, ' ').trim(), c = fieldClock(shown);
    return c && !c.date && `${pad(c.h)}:${pad(c.m)}` === at.slice(6) ? { sourceTime: shown, local: at } : null;
};
function readHtmlClocks(input, fields = false, excluded = null, positions = false, stamps = null) {
    const root = { name: '', text: '', seen: '', hints: [], blocked: false, removed: false }, stack = [root];
    // visible: the text since the last block, as before; shown: the same without what its style hides (a date for a clock)
    let visible = '', shown = '';
    const append = (text, expose = true) => {
        const node = stack[stack.length - 1];
        node.text += text;
        // (what a reader sees: a part hidden by its style is left out, for the Korean readings)
        if (!node.hiddenStyle) node.seen += text;
        // (nor, for a date by a clock, what a quote, code or a timer shows: "<q>11월 5일</q> <span class="time">16:15</span>")
        if (expose && !node.removed) { visible += text; if (!node.hiddenStyle && !stack.some(x => x.blocked && !(x.inDate && !x.ownBlock))) shown += text; }
    };
    const finish = (complete, end = input.length) => {
        const node = stack.pop(), parent = stack[stack.length - 1];
        if (node.blocked || !complete) {
            // (a <time> whose datetime is a date: what it shows, a date and a clock, is still its stamp)
            if (stamps && node.dateOnly && complete) { const w = wholeDated(node) || datetimeStamp(node); if (w) stamps.push({ ...w, ...(positions ? { position: node.start } : {}) }); }
            if (excluded) excluded.push([node.start, end]);
            // (inside a <time> whose datetime is a date, a part with no reason of its own to be left out is what it shows)
            if (node.inDate && !node.ownBlock && complete) { parent.text += node.text; parent.seen += node.hiddenStyle ? '' : node.seen; return; }
            // (a part shown but not read, a quote, code or a timer, keeps the text on either side apart, as for a colon clock;
            // an empty one, or one of spaces only, keeps nothing apart: "11월 5일 <code></code>16:15" is still one stamp, inside
            // a time field too)
            const inner = node.text.replace(/\0/g, ''), empty = !node.removed && !/[^\s\u00a0]/.test(clockHtmlText(inner)), sep = empty ? inner : '\0';
            parent.text += sep;
            if (!node.hiddenStyle) {
                parent.seen += sep;
                // (a <time> whose datetime is a date shows that date: a clock right after it is dated by it)
                if (complete && !node.removed) shown += node.dateOnly ? node.seen : sep;
            }
            // (a <time> that shows a date runs on into what follows it, as a span does)
            if (!complete || !node.removed && !HTML_INLINE.test(node.name) && !(node.dateOnly && complete)) visible = shown = '';
            return;
        }
        const seenTime = clockHtmlText(node.seen).trim();
        const sourceTime = clockHtmlText(node.text).trim(), korean = node.marked && !node.hiddenStyle && !htmlClockOnly(sourceTime) ? htmlKoOnly(seenTime) : '';
        const clock = node.marked ? htmlClockOnly(sourceTime) || korean : '';
        // (a hidden Korean clock gives no hint, and one inside a hidden part reaches no parent)
        if (node.hiddenStyle && !fields) node.hints = node.hints.filter(x => !/시/.test(x.sourceTime));
        if (fields) {
            // Keep the smallest complete field; a parent can add an AM/PM marker or a date.
            if (htmlTimeField(sourceTime) && (!node.hints.length || node.hints.length === 1)) {
                parent.hints.push(node.hints[0]?.sourceTime === sourceTime ? node.hints[0] : { sourceTime, label: node.label || node.originalName });
            } else parent.hints.push(...node.hints);
            parent.text += node.text; parent.seen += node.hiddenStyle ? '' : node.seen;
            return;
        }
        const datedText = sourceTime.replace(/\s+/g, ' ');
        const dated = node.marked && node.hints.length && !!fieldDated(datedText);
        // the stamps ending the last line (a stamp fits in 60 characters: its last 80, cut at a space)
        const endStamps = t => { const l0 = t.slice(t.lastIndexOf('\n') + 1), l = l0.length > 80 ? l0.slice(l0.indexOf(' ', l0.length - 80) + 1) : l0; return datedClocks(l).filter(x => t.endsWith(x.sourceTime)); };
        const own = sourceTime.replace(/\u00a0/g, ' ');
        // Only the dated span ending at this exact occurrence can own it. An earlier equal clock cannot.
        // (a shown clock goes by what a reader sees: a date its style hides is none, and hidden letters between a date and it
        // keep nothing apart; a hidden clock by all there is, so a date beside it still owns it and it gives no hint)
        const tail = clock ? clockVisibleText(node.hiddenStyle ? visible : shown).trimEnd() : '';
        const hits = clock && tail.endsWith(own) ? endStamps(tail) : [], adjacent = hits.length > 0;
        const near = adjacent && !node.hiddenStyle ? hits.pop() : null;
        // a time field that is a date and a clock ("11.05 16:15", "11월 5일 16시 15분"), or a clock right after its date on
        // the screen ("<span>11월 5일 </span><span class="time">16:15</span>"): a dated stamp (the story's text alone never is one)
        const whole = !clock ? wholeDated(node) : null, at = positions ? { position: node.start } : {};
        // Prefer the complete labelled element to a nested duplicate ("PM <span>8:30</span>").
        // One dated stamp also owns its children; a timeline with separate date/time siblings does not.
        if (whole && stamps) stamps.push({ ...whole, ...at });
        if (clock) { if (near) stamps?.push({ sourceTime: near.sourceTime.replace(/\s+/g, ' '), local: near.local, ...at }); else if (!adjacent || !node.hiddenStyle) parent.hints.push({ sourceTime: korean ? seenTime : sourceTime, clock, ...at }); }
        else if (!dated && !whole) for (const hint of node.hints) parent.hints.push(hint);
        parent.text += node.text; parent.seen += node.hiddenStyle ? '' : node.seen;
        if (!HTML_INLINE.test(node.name)) visible = shown = '';
    };
    let pos = 0;
    while (pos < input.length) {
        const start = input.indexOf('<', pos);
        if (start < 0) { append(input.slice(pos)); break; }
        append(input.slice(pos, start));
        if (input.startsWith('<!--', start)) {
            const end = input.indexOf('-->', start + 4);
            pos = end < 0 ? input.length : end + 3;
            if (excluded) excluded.push([start, pos]);
            continue;
        }
        if (input.startsWith('<![CDATA[', start)) {
            const end = input.indexOf(']]>', start + 9);
            append('\0'); pos = end < 0 ? input.length : end + 3;
            if (excluded) excluded.push([start, pos]);
            continue;
        }
        const head = /^<(\/?)([a-z][\w:-]*)(?=[\s/>])/i.exec(input.slice(start));
        if (!head && !/^<[!?]/.test(input.slice(start, start + 2))) { append('<'); pos = start + 1; continue; }
        // A quoted > is an attribute value, never the end of its tag.
        let end = start + (head?.[0].length || 2), quote = '';
        for (; end < input.length; end++) {
            const ch = input[end];
            if (quote) { if (ch === quote) quote = ''; }
            else if (ch === '"' || ch === "'") quote = ch;
            else if (ch === '>') break;
        }
        if (end === input.length) break;
        pos = end + 1;
        if (!head) { append('\0'); continue; }
        const name = head[2].toLowerCase();
        if (head[1]) {
            let at = stack.length - 1;
            while (at > 0 && stack[at].name !== name) at--;
            if (!at) {
                // A message can start with the tail of reasoning, whose opening tag was not retained.
                if (/^(?:think|thinking|thought|reasoning|analysis)$/.test(name)) { root.hints = []; root.text = ''; stack.splice(1); visible = shown = ''; if (stamps) stamps.length = 0; if (excluded) excluded.push([0, pos]); }
                continue;
            }
            while (stack.length - 1 > at) finish(false, pos);
            finish(true, pos);
            continue;
        }
        const attrs = {};
        for (const hit of input.slice(start + head[0].length, end).matchAll(/([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
            const key = hit[1].toLowerCase();
            if (!(key in attrs)) attrs[key] = clockHtmlText(hit[2] ?? hit[3] ?? hit[4] ?? '');
        }
        if (HTML_RAW.test(name)) {
            // Raw text can contain apparent tags and quotes, so do not tokenize its contents.
            const close = new RegExp(`</${name}\\s*>`, 'gi'); close.lastIndex = pos;
            const hit = name === 'plaintext' ? null : close.exec(input);
            append('\0', false);
            if (!stack[stack.length - 1].removed && !/^(?:script|style)$/.test(name)) visible = shown = '';
            pos = hit ? close.lastIndex : input.length;
            if (excluded) excluded.push([start, pos]);
            continue;
        }
        if (HTML_VOID.test(name)) {
            append(!fields && (name === 'br' || name === 'hr') ? '\n' : '\0', false);
            if (!stack[stack.length - 1].removed) visible = shown = '';
            continue;
        }
        const labels = `${name} ${attrs.class || ''} ${attrs.id || ''}`;
        const node = { name, start, originalName: head[2], label: htmlFieldLabel(head[2], attrs) || stack[stack.length - 1].label || '', text: '', seen: '', hints: [], marked: /time/i.test(labels),
            hiddenStyle: !!stack[stack.length - 1].hiddenStyle || HIDDEN_STYLE.test(attrs.style || '') || attrs.hidden !== undefined,
            removed: stack[stack.length - 1].removed || HTML_REMOVED.test(name),
            ownBlock: HTML_HIDDEN.test(name)
                // (aria-hidden is for screen readers: the screen shows it)
                || attrs.hidden !== undefined
                || fields && /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*(?:hidden|collapse))\s*(?:!important\s*)?(?:;|$)/i.test(attrs.style || '')
                || !fields && HTML_DURATION.test(labels.replace(/([a-z\d])([A-Z])/g, '$1 $2')),
            // Dated values and ISO durations belong to other readers, not bare-clock hints.
            datetime: !fields && attrs.datetime !== undefined && !htmlClockOnly(attrs.datetime), dt: attrs.datetime };
        node.blocked = !!stack[stack.length - 1].blocked || node.ownBlock || node.datetime;
        node.inDate = !node.ownBlock && !node.datetime && !!(stack[stack.length - 1].dateOnly || stack[stack.length - 1].inDate);
        node.dateOnly = node.datetime && !node.ownBlock && !stack[stack.length - 1].blocked && !node.hiddenStyle;
        if (!node.removed && !HTML_INLINE.test(name)) visible = shown = '';
        stack.push(node);
        if (/\/\s*$/.test(input.slice(start, end))) finish(true, pos);
    }
    // An unclosed element is not enough evidence; do not leak its otherwise valid descendants.
    while (stack.length > 1) finish(false);
    return root.hints;
}
export const ko = v => line(v, 400);
// who a gift went to: true is just "a gift"; false, "no", "none" and the like are no gift (never a person called "false")
export const giftOf = v => (v === true ? '선물' : /^(false|true|no|none|null|nein|keine?|아니(요)?|없음|-)?$/i.test(line(v, 40)) ? '' : line(v, 40));
export const arr = v => (Array.isArray(v) ? v.filter(x => x !== null && x !== undefined) : []);
export const pick = (v, list, dflt) => (list.includes(v) ? v : dflt);
// an event tag, kept only when given: items from the same story event share it (links between apps)
export const evOf = v => line(v, 40).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
// a bare number (a model counting its items) is no tag
export const withEv = (x, raw) => { const ev = evOf(raw?.ev); return ev && !/^\d+$/.test(ev) ? { ...x, ev } : x; };
// story days ("MM-DD") carry no year: how many days from a to b, the short way round New Year (12-31 → 01-01 is 1, not
// -364). Compare and sort story days with this, never as text
// (02-29 half a day from 02-28 and 03-01: a leap day of its own)
const dnum = s => { const mt = /^(\d{2})-(\d{2})/.exec(String(s || '')); return !mt ? NaN : mt[1] === '02' && mt[2] === '29' ? Date.UTC(2001, 2, 1) / 864e5 - 0.5 : Date.UTC(2001, mt[1] - 1, Number(mt[2])) / 864e5; };
export const gapDays = (a, b) => { let g = dnum(b) - dnum(a); if (!Number.isFinite(g)) return 0; if (g < -180) g += 365; if (g > 180) g -= 365; return Math.sign(g) * Math.ceil(Math.abs(g)); };
// a record's time ("MM-DD HH:MM") as minutes from the story's now, for sorting in story order across New Year. Records
// are mostly behind now: up to a month ahead stays ahead (an order due, a booking), the rest of the year is behind
export const storyMin = (t, now) => {
    // (whole days on a 366-day round, 02-29 between 02-28 and 03-01: a year without it keeps its order)
    const day366 = v => { const mt = /^(\d{2})-(\d{2})/.exec(String(v || '')); return mt ? Date.UTC(2000, mt[1] - 1, Number(mt[2])) / 864e5 : NaN; };
    const s = String(t || ''), d = day366(s), n = day366(String(now || ''));
    if (!Number.isFinite(d)) return -1e9;
    let g = Number.isFinite(n) ? d - n : d;
    if (Number.isFinite(n)) { if (g > 31) g -= 366; else if (g < -335) g += 366; }
    const hm = /(\d{2}):(\d{2})/.exec(s.slice(5));
    return g * 1440 + (hm ? hm[1] * 60 + Number(hm[2]) : 0);
};
// a sort comparator in story order (oldest first): byStory(p.now) or byStory(p.now, x => x.opened); flip a, b for newest
export const byStory = (now, get = x => x?.time) => (a, b) => storyMin(get(a), now) - storyMin(get(b), now) || String(get(a) ?? '').localeCompare(String(get(b) ?? ''));
// the story's year: only where it stands in a date ("2026-11-07", "2026.11.07", "2026년 11월", "Nov 7, 2026",
// "7. November 2026", "31.03.2024"), the last one written. A bare number is never a year: 2050원 is money, "2019년에 헤어졌다" is the past,
// a fantasy calendar's 1247 is its own
const MON = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|januar|februar|märz|maerz|mai|juni|juli|okt|dez';
const DATED = new RegExp(`(?<!\\d)((?:19|20)\\d{2})[-./](?:0?[1-9]|1[0-2])[-./](?:0?[1-9]|[12]\\d|3[01])(?!\\d)|(?<!\\d)((?:19|20)\\d{2})년\\s*(?:0?[1-9]|1[0-2])월|\\b(?:${MON})[a-zä]*\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+((?:19|20)\\d{2})(?!\\d)|(?<!\\d)\\d{1,2}\\.?\\s+(?:${MON})[a-zä]*\\.?,?\\s+((?:19|20)\\d{2})(?!\\d)|(?<!\\d)(?:(?:0?[1-9]|1[0-2])[-./](?:0?[1-9]|[12]\\d|3[01])|(?:0?[1-9]|[12]\\d|3[01])[-./](?:0?[1-9]|1[0-2]))[-./]\\s?((?:19|20)\\d{2})(?!\\d)`, 'gi');
export const yearIn = text => { let y = ''; for (const mt of String(text || '').matchAll(DATED)) y = mt[1] || mt[2] || mt[3] || mt[4] || mt[5]; return y; };
// a model's JSON with a slip mended: a bracket closed with the wrong kind ("profile": { … ]), a comma before a closer,
// closers missing at the end. Strings are left as they are
export function mendJson(t) {
    let out = '', inStr = false, esc = false;
    const stack = [];
    for (const ch of String(t)) {
        if (inStr) { out += ch; if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
        if (ch === '"') { inStr = true; out += ch; continue; }
        if (ch === '{' || ch === '[') { stack.push(ch === '{' ? '}' : ']'); out += ch; continue; }
        if (ch === '}' || ch === ']') {
            if (!stack.length) continue;
            out = out.replace(/,\s*$/, '');
            out += stack.pop();
            continue;
        }
        out += ch;
    }
    if (inStr) out += '"';
    out = out.replace(/,\s*$/, '');
    while (stack.length) out += stack.pop();
    return out;
}
// the JSON in a model's answer; one that doesn't parse is mended once
// a Korean line that only says its original again ("케이크 흐트러지지 않게…" under the same words): no second line.
// Every translation field (ko, kt, pko, noteKo, optionKo…) is dropped when it matches any other text on the same record
// (spaces, marks and emoji aside), or when the words it translates are Korean already; the rest stay. Every model answer goes through it (parseJson), and the phone runs it again before it is drawn, for phones saved before
const KO_KEY = /^(ko|kt|pko|[a-z][A-Za-z]*Ko)$/, bare = v => String(v).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
// the words a translation is of, when the record says for sure: noteKo is note's, kt the title's, ko the one text the record has
const MAIN = ['text', 'caption', 'item', 'label', 'name', 'who', 'title'];
const origOf = (o, k) => { if (k === 'kt') return o.title; if (k !== 'ko' && k !== 'pko' && k.endsWith('Ko')) return o[k.slice(0, -2)]; if (k !== 'ko') return ''; const has = MAIN.filter(x => typeof o[x] === 'string' && o[x]); return has.length === 1 ? o[has[0]] : ''; };
// written in Korean already: most of its letters are Hangul
const korean = v => { const t = String(v || '').replace(/[^\p{L}]/gu, ''); return t.length > 0 && (t.match(/\p{Script=Hangul}/gu) || []).length / t.length > 0.5; };
export function tidyKo(o, seen = new Set()) {
    if (!o || typeof o !== 'object' || seen.has(o)) return;
    seen.add(o);
    if (Array.isArray(o)) { for (const x of o) tidyKo(x, seen); return; }
    const own = Object.entries(o).filter(([k, v]) => typeof v === 'string' && v && !KO_KEY.test(k)).map(([, v]) => bare(v)).filter(Boolean);
    for (const [k, v] of Object.entries(o)) {
        if (KO_KEY.test(k) && typeof v === 'string') { if (v && (own.includes(bare(v)) || korean(origOf(o, k)))) o[k] = ''; }
        else if (v && typeof v === 'object') tidyKo(v, seen);
    }
}
// a long list a fill asked for, with a slip the mending can't undo (any kind: "app", 14 for "app": 14, a stray word, a
// broken string): read piece by piece, and only the piece with the slip is left out (one app of one day, not the whole
// screen time). whole: a record in a list with any slip in its own fields goes whole (a voice memo is its text: none
// with half of it). An order, a shop or a day keeps its other fields: each app's own check drops one missing what it
// needs. Not for a reflection, whose answer is all or nothing
export function salvageJson(t, { whole = false } = {}) {
    const s = String(t);
    let i = 0, lost = 0;
    const half = new WeakSet();
    const ws = () => { while (i < s.length && /\s/.test(s[i])) i++; };
    const fail = () => { throw new SyntaxError(`salvage at ${i}`); };
    // past a broken piece: to the next comma or closer of the list it is in
    const skip = from => {
        let d = 0, str = false, esc = false;
        for (i = from; i < s.length; i++) {
            const ch = s[i];
            if (str) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"' && closes(i)) str = false; continue; }
            if (ch === '"') str = true;
            else if (ch === '{' || ch === '[') d++;
            else if (ch === '}' || ch === ']') { if (!d) return; d--; }
            else if (ch === ',' && !d) return;
        }
    };
    // a quote ends a string only when what follows can come after one (a comma, a colon, a closer): "said "no" twice"
    // keeps its inner quotes; a line break written as it is stays in it
    const closes = j => { let k = j + 1; while (k < s.length && /\s/.test(s[k])) k++; return k >= s.length || /[,:}\]]/.test(s[k]); };
    const string = () => {
        if (s[i] !== '"') fail();
        let j = i + 1;
        for (; j < s.length; j++) { if (s[j] === '\\') { j++; continue; } if (s[j] === '"' && closes(j)) break; }
        if (j >= s.length) fail();
        const v = JSON.parse(`"${s.slice(i + 1, j).replace(/(^|[^\\])"/g, '$1\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t')}"`);
        i = j + 1;
        return v;
    };
    // how many of its pieces broke (one cut off at the end, or closed with the wrong bracket, too)
    const list = (piece, close) => {
        let bad = 0;
        i++;
        for (;;) {
            ws();
            if (i >= s.length) return bad + 1;
            if (s[i] === close) { i++; return bad; }
            if (s[i] === '}' || s[i] === ']') { i++; lost++; return bad + 1; }
            const from = i;
            try { piece(); } catch { bad++; lost++; skip(from); }
            if (s[i] === ',') i++;
        }
    };
    // a value is whole only when what follows can come after it; a number cut in two ("price": 12,000 or 1 20) is broken,
    // not 12 or 1. Nothing is kept from a broken piece
    // (in a list, [58, 124] is two numbers: only three digits starting with 0, [12,000], are a number cut in two there)
    const done = (v, inList = false) => {
        ws();
        if (i < s.length && !/[,}\]]/.test(s[i])) fail();
        if (typeof v === 'number' && (inList ? /^,\s*0\d{2}(?!\d)\s*[,}\]]/ : /^,\s*\d{3}(?!\d)\s*[,}\]]/).test(s.slice(i, i + 20))) fail();
        return v;
    };
    const value = () => {
        ws();
        const ch = s[i];
        if (ch === '{') { const o = {}; if (list(() => { const k = string(); ws(); if (s[i] !== ':') fail(); i++; o[k] = done(value()); }, '}')) half.add(o); return o; }
        if (ch === '[') { const a = []; list(() => { const v = done(value(), true); if (whole && half.has(v)) { lost++; return; } a.push(v); }, ']'); return a; }
        if (ch === '"') return string();
        const lit = /^(?:true|false|null|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(s.slice(i, i + 40));
        if (!lit) fail();
        i += lit[0].length;
        return JSON.parse(lit[0]);
    };
    const out = value();
    if (!out || typeof out !== 'object') fail();
    if (lost) console.warn(`[narrative-archive] ${lost} broken piece(s) left out of the answer`);
    return out;
}
export const parseJson = (s, { salvage = false } = {}) => { let o; try { o = JSON.parse(s); } catch { try { o = JSON.parse(mendJson(s)); } catch (err) { if (!salvage) throw err; o = salvageJson(s, { whole: salvage === 'whole' }); } } tidyKo(o); return o; };
export const jsonOf = (out, opt) => { const t = String(out || '').replace(/```(?:json)?/gi, ''), a = t.indexOf('{'), b = t.lastIndexOf('}'); try { return a >= 0 && b > a ? parseJson(t.slice(a, b + 1), opt) : null; } catch { return null; } };
// a number from a model's answer: "12,50", "€9.90", "1,200"; text with no digit in it ("lots", "free") is none, never 0
export const num = v => {
    if (v === null || v === undefined || typeof v === 'object' || typeof v === 'boolean') return null;
    if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
    // the first number written ("4.7/5" is 4.7, "25–35" is 25), never two run together
    // (a minus written before the currency sign or a space, "-₩12,000", "- € 12,50", is still the number's; a dash before
    // letters, "BTC-USD 65,000", is no minus)
    const mt = String(v).replace(/[−–](?=\s*(?:[^\p{L}\d\s.,−–-]{1,3}\s*)?\d)/gu, '-').replace(/-\s*(?:[^\p{L}\d\s.,-]{1,3}\s*)?(?=\d)/u, '-').match(/-?\d[\d.,]*/);
    if (!mt) return null;
    let t = mt[0].replace(/[.,]+$/, '');
    // "1.200,50" and "1,200.50": the last mark is the decimal one; "12,50" is 12.5; "1,200" and "1.200.000" are thousands
    if (t.includes('.') && t.includes(',')) { const d = Math.max(t.lastIndexOf('.'), t.lastIndexOf(',')); t = t.slice(0, d).replace(/[.,]/g, '') + '.' + t.slice(d + 1); }
    else if (t.includes(',')) t = /,\d{1,2}$/.test(t) && (t.match(/,/g) || []).length === 1 ? t.replace(',', '.') : t.replace(/,/g, '');
    else if ((t.match(/\./g) || []).length > 1) t = t.replace(/\./g, '');
    // one dot with exactly three digits after it is thousands too ("1.200" euros is 1200, "12.50" is 12.5; "0.125" stays)
    else if (/^-?[1-9]\d{0,2}\.\d{3}$/.test(t)) t = t.replace('.', '');
    const n = Number(t);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
};
export const last4 = v => String(v ?? '').replace(/\D/g, '').slice(-4);
