// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// Story calendar: dates from section headings.

import { gotoSection } from './ask.js';
import { annivsOf, datedRows, findAnnivs } from './anniv.js';
import { withSpinner } from './ai.js';
import { ctx, getMeta, globalSettings, saveGlobal, saveMeta } from './core.js';
import { WARN_SVG } from './fade.js';
import { headingPlaces } from './people.js';
import { RANGE_HEAD, parseSections, sectionKey } from './sections.js';
import { confirm, esc, escRe } from './util.js';
import { ICO_A, svgA } from './theme.js';

// Reads the date in each numbered heading ("(Mekhir 18, night, Ombos)", "(Phaophi 18 – Hathyr 4)", "(the next day)")
// and lays the sections out on a time line, per log (Y1, Y2…). No AI.

export const CAL_DEFAULT = [
    'Thoth, Phaophi/Paophi, Hathyr/Athyr, Choiak/Khoiak/Koiak, Tybi/Tobi, Mekhir/Mechir/Meshir, Phamenoth/Paremhat, Pharmouthi/Paremoude, Pachons/Pashons, Payni/Paoni, Epiphi/Epip/Epep, Mesore',
    'January/Jan, February/Feb, March/Mar, April/Apr, May, June/Jun, July/Jul, August/Aug, September/Sep/Sept, October/Oct, November/Nov, December/Dec',
    '1월, 2월, 3월, 4월, 5월, 6월, 7월, 8월, 9월, 10월, 11월, 12월',
].join('\n');

export function calendars() {
    const src = String(globalSettings().calendars || CAL_DEFAULT);
    return src.split('\n').map(l => l.split(',').map(x => x.split('/').map(a => a.trim()).filter(Boolean)).filter(x => x.length)).filter(c => c.length >= 2);
}

export const TIME_WORDS = [
    [/before dawn|pre-?dawn/i, '동트기 전'], [/\bdawn\b|daybreak/i, '새벽'], [/\bmorning\b/i, '아침'], [/\bnoon\b|midday/i, '낮'],
    [/afternoon/i, '오후'], [/\bdusk\b|sunset/i, '해질녘'], [/\bevening\b/i, '저녁'], [/midnight/i, '자정'], [/\bnight\b/i, '밤'],
];
export const NUM_WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, several: 3, some: 0 };
export const UNIT_KO = { day: '일', week: '주', month: '개월', year: '년' };

// a date written in numbers, in a heading's "(…)": "3.15", "3/15", "3.15–3.17", "3.15–17", "2026-03-15". Month first, as
// Korean writes it; a first number over 12 can only be a day, so "23.11." reads as 23 November. Times ("21:30"), decimals
// inside longer numbers and impossible dates are not dates. → { m: 1–12, d, m2, d2, label } or null
export function numericDate(text) {
    const s = String(text || '');
    const ok = (m, d) => m >= 1 && m <= 12 && d >= 1 && d <= 31;
    const iso = s.match(/(?<![\d.:/])(\d{4})-(\d{1,2})-(\d{1,2})(?![\d:])/);
    if (iso && ok(+iso[2], +iso[3])) return { m: +iso[2], d: +iso[3], m2: +iso[2], d2: +iso[3], label: iso[0] };
    const mt = s.match(/(?<![\d.:/#])(\d{1,2})[./](\d{1,2})\.?(?:\s*[–—~-]\s*(?:(\d{1,2})[./])?(\d{1,2})\.?)?(?![\d:%]|[./]\d)/);
    if (!mt) return null;
    let [a, b] = [+mt[1], +mt[2]], [a2, b2] = [mt[3] ? +mt[3] : null, mt[4] ? +mt[4] : null];
    // day first when the first number can't be a month
    const flip = a > 12 && b <= 12;
    if (flip) { [a, b] = [b, a]; if (a2 !== null) [a2, b2] = [b2, a2]; }
    const m2 = a2 ?? a, d2 = a2 !== null ? b2 : b2 ?? b;
    if (!ok(a, b) || !ok(m2, d2)) return null;
    return { m: a, d: b, m2, d2, label: mt[0].trim() };
}

// the year written in a heading's "(…)": "October 1975", "1975년 10월", "1975-10-03" → 1975, or 0. A message number
// ("#1203") or a time ("21:30") is not a year
export const yearIn = text => Number((String(text || '').match(/(?<![\d#:.])(\d{4})(?![\d:])/) || [])[1]) || 0;

// date bits from one heading
export function headingDate(title, cals = calendars()) {
    const paren = (title.match(/\(([^()]*)\)\s*(?:\[[^\]]*\])?\s*$/) || [, ''])[1];
    const text = paren || title;
    let date = null;
    for (const [ci, months] of cals.entries()) {
        const alt = months.map((names, mi) => names.map(n => [n, mi])).flat().sort((a, b) => b[0].length - a[0].length);
        const pat = alt.map(([n]) => escRe(n)).join('|');
        const korean = /월$/.test(months[0][0]);
        const re = korean
            ? new RegExp(`(${pat})\\s*(\\d{1,2})(?!\\d)일?(?:\\s*[–—~-]\\s*(?:(${pat})\\s*)?(\\d{1,2})(?!\\d)일?)?`)
            // a day is one or two digits: "October 1975" is a month and a year, not October 19
            : new RegExp(`\\b(${pat})\\s+(\\d{1,2})(?!\\d)(?:\\s*[–—~-]\\s*(?:(${pat})\\s+)?(\\d{1,2})(?!\\d))?`, 'i');
        const mt = text.match(re);
        if (!mt) continue;
        const idx = n => alt.find(([a]) => a.toLowerCase() === String(n).toLowerCase())?.[1];
        const m1 = idx(mt[1]), d1 = Number(mt[2]);
        const m2 = mt[3] ? idx(mt[3]) : m1, d2 = mt[4] ? Number(mt[4]) : d1;
        date = { cal: ci, m: m1, d: d1, m2, d2, label: mt[0].replace(/\s+/g, ' ') };
        break;
    }
    if (!date) {
        // written in numbers: on the calendar of January…December (or 1월…12월)
        const n = numericDate(text);
        const ci = n ? cals.findIndex(c => c.length === 12 && c[0].some(x => /^jan/i.test(x) || x === '1월')) : -1;
        if (n && ci >= 0) date = { cal: ci, m: n.m - 1, d: n.d, m2: n.m2 - 1, d2: n.d2, label: n.label };
    }
    if (!date) {
        // a month alone: "(month of Tybi)"
        for (const [ci, months] of cals.entries()) {
            // the month written first: "October 1980 to June 1994" is October
            let mi = -1, at = Infinity;
            months.forEach((names, k) => names.forEach(n => { const p = text.search(new RegExp(`(?<![\\p{L}\\p{N}])${escRe(n)}(?![\\p{L}\\p{N}])`, 'iu')); if (p >= 0 && p < at) { at = p; mi = k; } }));
            if (mi >= 0) { date = { cal: ci, m: mi, d: 0, m2: mi, d2: 0, label: months[mi][0] }; break; }
        }
    }
    // time and "later" words only from the parenthesis, never from the title itself ("The night ridge")
    const time = paren ? (TIME_WORDS.find(([re]) => re.test(paren)) || [])[1] || '' : '';
    let rel = '', gap = null;
    const later = paren.match(/\b(a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|several|some|\d+)\s+(day|week|month|year)s?\s+(?:later|on)\b/i);
    if (later) {
        const n = NUM_WORDS[later[1].toLowerCase()] ?? Number(later[1]);
        gap = { n, unit: later[2].toLowerCase() };
        rel = n === 1 ? { day: '하루', week: '일주일', month: '한 달', year: '1년' }[gap.unit] + ' 뒤' : `${n || '얼마'}${UNIT_KO[gap.unit]} 뒤`;
    } else if (/\b(the )?same (day|night)\b|later that day|that (night|evening)/i.test(paren)) rel = '같은 날';
    else if (/\b(the )?next (day|morning)\b|following day/i.test(paren)) rel = '다음 날';
    else if (/next (two|three|few) days/i.test(paren)) rel = '며칠에 걸쳐';
    return { date, time, rel, gap, yr: yearIn(paren) };
}

export function storyTimeline(m) {
    const cals = calendars();
    const secs = parseSections(m.text).filter(s => !s.group && RANGE_HEAD.test(s.title));
    const logs = new Map();
    for (const s of secs) {
        const prefix = (s.title.match(RANGE_HEAD)[1] || '').trim() || '—';
        if (!logs.has(prefix)) logs.set(prefix, []);
        logs.get(prefix).push({ s, ...headingDate(s.title, cals) });
    }
    const out = [];
    for (const [prefix, rows] of logs) {
        // year: the count from the first section (1, 2, …); known: the year as written, carried on from the last heading that wrote one
        let year = 1, known = 0, prev = null, warnings = 0;
        for (const r of rows) {
            const wrote = r.yr || 0;
            if (wrote && known && wrote !== known) year += wrote - known;
            if (wrote) known = wrote;
            r.year = year; r.note = ''; r.warn = '';
            if (r.date) {
                if (prev && r.date.cal === prev.cal && !wrote) { // a written year is taken as it is: nothing to work out
                    const pm = prev.m2, pd = prev.d2;
                    if (r.date.m < pm) { year++; if (known) known++; r.year = year; r.note = '해가 바뀐 걸로 봤어요'; }
                    else if (r.date.m === pm && r.date.d && pd && r.date.d < pd) {
                        if (r.gap?.unit === 'year') { year++; if (known) known++; r.year = year; }
                        else { r.warn = `날짜가 거꾸로예요 (${prev.label} 다음에 ${r.date.label})`; warnings++; }
                    }
                }
                // months skipped since the previous dated section
                if (prev && r.date.cal === prev.cal && !r.warn) {
                    const months = cals[r.date.cal].length;
                    const diff = (r.year - (prev.year || r.year)) * months + (r.date.m - prev.m2);
                    if (diff >= 2) r.skip = diff >= months * 2 ? `${Math.floor(diff / months)}년` : `${diff}개월`;
                }
                prev = { ...r.date, year: r.year };
            }
            r.yr = known;
            if (r.gap && !r.skip) r.skip = r.rel;
        }
        out.push({ prefix, rows, warnings });
    }
    return out;
}

export async function openCalendar() {
    const c = ctx();
    const m = getMeta();
    let logSel = null;
    let adding = false;
    // (docs/mockups/ext-calendar) the date strip's pick ("cal:m:d:year") and whether the anniversary card is opened to all of them
    let daySel = null, avOpen = false;
    const $root = $(`
      <div class="na_popup na_v2 na_cal">
        <div class="na_v2_titlebar"><div class="na_v2_title"><b>이야기 달력</b><small class="na_cal_sum"></small></div><div class="na_v2_seg na_cal_logs"></div></div>
        <div class="na_cal_body"></div>
        <details class="na_v2_card na_v2_more na_cal_cfg">
          <summary><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg> 달 이름 바꾸기</summary>
          <small class="na_v2_note">한 줄에 달력 하나 · 달은 쉼표로, 다른 표기는 / (예: Mekhir/Mechir) · 비우면 기본값</small>
          <textarea class="text_pole na_cal_ta" rows="4" spellcheck="false"></textarea>
        </details>
      </div>`);
    const g = globalSettings();
    $root.find('.na_cal_ta').val(g.calendars || CAL_DEFAULT).on('change', function () {
        const v = this.value.trim();
        g.calendars = v && v !== CAL_DEFAULT ? v : '';
        saveGlobal(); draw();
    });
    const strip = t => t.replace(/\s*\([^()]*\)\s*(\[[^\]]*\])?\s*$/, '').replace(RANGE_HEAD, (all, p, a, dash, b, rest) => rest.replace(/^\s*[—–-]\s*/, '')) || t;
    const draw = () => {
        const tl = storyTimeline(m);
        const cals = calendars();
        if (!tl.length) { $root.find('.na_cal_body').html('<div class="na_empty">"## #시작–#끝 — 제목 (날짜…)" 형식의 섹션이 없어요.</div>'); return; }
        const l = tl.find(x => x.prefix === logSel) || tl[tl.length - 1];
        logSel = l.prefix;
        const name = p => p === '—' ? '로그' : p;
        $root.find('.na_cal_logs').html(tl.length > 1 ? tl.map(x => `<button type="button" data-p="${esc(x.prefix)}" class="${x === l ? 'on' : ''}">${esc(name(x.prefix))}</button>`).join('') : '');
        const dated = l.rows.filter(r => r.date).length;
        $root.find('.na_cal_sum').text(`${tl.length > 1 ? `${name(l.prefix)} · ` : ''}섹션 ${l.rows.length}개 · 날짜 ${dated}개`);
        // month groups: a dated row opens a new group when its month changes; undated rows stay in the current one
        const groups = [];
        for (const r of l.rows) {
            const key = r.date ? `${r.date.cal}:${r.date.m}:${r.year}` : null;
            const cur = groups[groups.length - 1];
            if (!cur || (key && key !== cur.key)) groups.push({ key, name: r.date ? cals[r.date.cal][r.date.m][0] : '날짜 없음', year: r.year, yr: r.yr, gap: r.skip || '', rows: [r] });
            else cur.rows.push(r);
            if (!cur && !key) groups[0].key = null;
        }
        const day = r => r.date?.d ? (r.date.m2 !== r.date.m ? `${r.date.d}–` : r.date.d2 && r.date.d2 !== r.date.d ? `${r.date.d}–${r.date.d2}` : `${r.date.d}`) : (r.date ? '·' : '?');
        const sub = r => r.date?.d && r.date.m2 !== r.date.m ? `~${cals[r.date.cal][r.date.m2][0]} ${r.date.d2 || ''}`.trim() : (r.time || (r.date ? '' : r.rel || ''));
        const place = r => headingPlaces(r.s.title, cals).join(' → ');
        // 기념일: the days found or added, each with its section; a badge on that section below
        const av = annivsOf(m), avBy = new Map(av.map(a => [a.key, a.name]));
        const drows = datedRows(m);
        const left = drows.length - Math.min(Number(m.annivScan) || 0, drows.length);
        const dateOf = r => `${cals[r.date.cal][r.date.m][0]} ${r.date.d}`;
        const avRows = av.map(a => ({ a, r: drows.find(x => sectionKey(x.s) === a.key) })).filter(x => x.r);
        // the day key of a dated row; the strip lists each day once with a dot per section
        const dkey = r => r.date?.d ? `${r.date.cal}:${r.date.m}:${r.date.d}:${r.year}` : null;
        const dayRows = new Map();
        for (const r of l.rows) { const k = dkey(r); if (!k) continue; if (!dayRows.has(k)) dayRows.set(k, []); dayRows.get(k).push(r); }
        if (daySel && !dayRows.has(daySel)) daySel = null;
        // the anniversary shown on top: the picked day's (or nothing), else the next one after the story's latest day
        const last = [...drows].pop();
        const ord = r => r.date.m * 40 + r.date.d;
        const ahead = x => (((ord(x.r) - ord(last)) % 520) + 520) % 520; // days into the coming year, today = 0
        const upcoming = last ? [...avRows].sort((x, y) => ahead(x) - ahead(y))[0] : avRows[0];
        const shown = daySel ? avRows.find(x => dkey(x.r) === daySel) : upcoming;
        // a picked day that is not an anniversary: the card stays, greyed, and names the next one after that day
        const picked = daySel ? dayRows.get(daySel)?.[0] : null;
        const after = picked && !shown && avRows.length ? [...avRows].sort((x, y) => (((ord(x.r) - ord(picked)) % 520) + 520) % 520 - ((((ord(y.r) - ord(picked)) % 520) + 520) % 520))[0] : null;
        const plain = !!daySel && !shown;
        const isToday = !!shown && !!last && shown.r.date.m === last.date.m && shown.r.date.d === last.date.d;
        const annivCard = `
          <div class="na_v2_card na_cal_anniv na_cal3_av${avOpen ? ' open' : ''}${plain && !avOpen ? ' plain' : ''}">
            <div class="na_cal3_avtop" role="button" tabindex="0"><span class="na_cal3_avic"><svg class="na_heart" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 20.5s-7.8-4.7-9.7-9.5C1 7.6 3.2 4.5 6.6 4.5c2.2 0 3.8 1.2 5.4 3.1 1.6-1.9 3.2-3.1 5.4-3.1 3.4 0 5.6 3.1 4.3 6.5-1.9 4.8-9.7 9.5-9.7 9.5z"/></svg></span>
              <span class="na_cal3_avtx"><b>${shown ? esc(shown.a.name) : plain ? '이날은 기념일이 아니에요' : '기념일'}</b><small>${plain ? (after ? `다음은 ${esc(after.a.name)} (${esc(dateOf(after.r))})` : '아직 기념일이 없어요') : shown ? `${esc(dateOf(shown.r))} · ${esc(strip(shown.r.s.title))}${isToday ? ' · 오늘이 그날이에요' : ''}` : drows.length ? '아직 없어요 · 그날이 돌아오면 홈에 알려 줘요' : '날짜가 있는 섹션이 필요해요'}</small></span>
              <span class="na_cal3_avmore">${avOpen ? '접기' : av.length ? `${av.length}개` : '찾기'}${svgA(ICO_A.right, 13, 2.4)}</span></div>
            ${avOpen ? `<div class="na_cal_av_head"><span class="na_spacer"></span>
              ${drows.length ? `<button type="button" class="na_v2_btn na_cal_av_find" title="AI 기능 모델이 섹션을 읽고 첫 만남 · 고백한 날 같은 날을 찾아요">${!m.annivScan ? '기념일 찾기' : left ? `새 섹션에서 찾기 (${left})` : '처음부터 다시 찾기'}</button>` : ''}
              <button type="button" class="na_cal_av_add" title="직접 추가" aria-label="직접 추가">+</button></div>
            ${adding ? `<div class="na_cal_av_new"><select class="text_pole na_cal_av_sec">${drows.map(r => `<option value="${esc(sectionKey(r.s))}">${esc(dateOf(r))} · ${esc(strip(r.s.title))}</option>`).join('')}</select><input type="text" class="text_pole na_cal_av_nm" placeholder="이름 (예: 첫 여행)"><button type="button" class="na_v2_btn primary na_cal_av_ok">추가</button></div>` : ''}
            ${avRows.map(({ a, r }) => `
              <div class="na_cal_av_row" data-k="${esc(a.key)}"><span class="na_cal_av_dot"><svg class="na_heart" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 20.5s-7.8-4.7-9.7-9.5C1 7.6 3.2 4.5 6.6 4.5c2.2 0 3.8 1.2 5.4 3.1 1.6-1.9 3.2-3.1 5.4-3.1 3.4 0 5.6 3.1 4.3 6.5-1.9 4.8-9.7 9.5-9.7 9.5z"/></svg></span><input type="text" class="text_pole na_cal_av_name" value="${esc(a.name)}" aria-label="기념일 이름"><small>${esc(dateOf(r))} · ${esc(strip(r.s.title))}</small><button type="button" class="na_cal_av_x" title="빼기" aria-label="빼기">✕</button></div>`).join('')}` : ''}
          </div>`;
        let pm = null;
        const stripHtml = dayRows.size > 1 ? `<div class="na_cal3_strip">${[...dayRows].map(([k, rs]) => {
            const r = rs[0], mHead = r.date.m !== pm; pm = r.date.m;
            return `${mHead ? `<span class="na_cal3_sm">${esc(cals[r.date.cal][r.date.m][0])}</span>` : ''}<button type="button" class="na_cal3_day${k === daySel ? ' on' : ''}" data-k="${esc(k)}"><small>${esc(r.time || '·')}</small><b>${r.date.d}</b><i>${'<u></u>'.repeat(Math.min(3, rs.length))}</i></button>`;
          }).join('')}</div>` : '';
        $root.find('.na_cal_body').html(`
          ${annivCard}
          ${stripHtml}
          ${dated ? '' : '<div class="na_v2_card na_v2_note">제목에서 날짜를 못 찾았어요 · 아래 "달 이름 바꾸기"에 달력을 적어 주세요</div>'}
          ${l.warnings ? `<div class="na_xr_warn slim">${WARN_SVG}<div class="na_cal_warntxt">날짜가 거꾸로 가는 곳 ${l.warnings}개</div><button type="button" class="na_linkbtn na_cal_jump">보기</button></div>` : ''}
          ${groups.map(gr => `
            ${gr.gap ? `<div class="na_cal_gap2"><span>${esc(/개월$|^\d+년$/.test(gr.gap) ? `${gr.gap} 지남` : gr.gap)}</span></div>` : ''}
            <div class="na_cal_month"><b>${esc(gr.name)}</b><small>섹션 ${gr.rows.length}${gr.yr ? ` · ${gr.yr}년` : gr.year > 1 ? ` · ${gr.year}년째` : ''}</small></div>
            <div class="na_v2_card na_v2_list">${gr.rows.map(r => `
              <button type="button" class="na_cal_item ${r.warn ? 'warn' : ''}${daySel && dkey(r) === daySel ? ' na_cal3_hl' : ''}" data-start="${r.s.start}">
                <span class="na_cal_day"><b>${esc(day(r))}</b><small>${esc(sub(r))}</small></span>
                <span class="na_cal_txt"><span>${esc(strip(r.s.title))}${avBy.has(sectionKey(r.s)) ? ` <em class="na_cal_av_badge"><svg class="na_heart" width="11" height="11" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 20.5s-7.8-4.7-9.7-9.5C1 7.6 3.2 4.5 6.6 4.5c2.2 0 3.8 1.2 5.4 3.1 1.6-1.9 3.2-3.1 5.4-3.1 3.4 0 5.6 3.1 4.3 6.5-1.9 4.8-9.7 9.5-9.7 9.5z"/></svg> ${esc(avBy.get(sectionKey(r.s)))}</em>` : ''}</span><small>${esc(r.warn || [(r.s.title.match(/^(?:\S{1,12}\s)?#\d+\s*[–—~-]\s*#?\d+/) || [''])[0], place(r), r.note].filter(Boolean).join(' · '))}</small></span>
              </button>`).join('')}
            </div>`).join('')}`);
    };
    $root.on('click', '.na_cal3_day', function () {
        const k = String(this.dataset.k);
        daySel = daySel === k ? null : k; avOpen = false; draw();
        if (daySel) $root.find('.na_cal3_hl')[0]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
    $root.on('click', '.na_cal3_avtop', () => { avOpen = !avOpen; draw(); });
    $root.on('keydown', '.na_cal3_avtop', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); avOpen = !avOpen; draw(); } });
    $root.on('click', '.na_cal_logs button', function () { logSel = String($(this).data('p')); draw(); });
    $root.on('click', '.na_cal_jump', () => $root.find('.na_cal_item.warn')[0]?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    $root.on('click', '.na_cal_av_find', async function () {
        const again = !!m.annivScan && !(datedRows(m).length - (Number(m.annivScan) || 0));
        if (again && annivsOf(m).length && !await confirm('기념일 다시 찾기', '지금 목록을 지우고 처음부터 다시 찾을까요? 직접 넣은 것도 지워져요.', '다시 찾기', { danger: true })) return;
        const found = await withSpinner($(this), '찾는 중…', () => findAnnivs({ again, onProgress: (i, n) => { if (n > 40) $(this).html(`<i class="fa-solid fa-spinner fa-spin"></i> 찾는 중… ${i}/${n}`); } }));
        if (found) toastr.info(found.length ? found.map(a => a.name).join(' · ') : '새로 찾은 날이 없어요', `기념일 ${found.length}개`);
        draw();
    });
    $root.on('click', '.na_cal_av_add', () => { adding = !adding; draw(); if (adding) $root.find('.na_cal_av_nm').trigger('focus'); });
    $root.on('click', '.na_cal_av_ok', async () => {
        const key = String($root.find('.na_cal_av_sec').val() || ''), name = String($root.find('.na_cal_av_nm').val() || '').trim();
        if (!key || !name) return toastr.info('섹션과 이름을 넣어 주세요.');
        m.annivs = [...annivsOf(m).filter(a => a.key !== key), { key, name }];
        adding = false; await saveMeta(); draw();
    });
    $root.on('keydown', '.na_cal_av_nm', e => { if (e.key === 'Enter') $root.find('.na_cal_av_ok').trigger('click'); });
    $root.on('change', '.na_cal_av_name', async function () {
        const key = String($(this).closest('.na_cal_av_row').data('k')), name = this.value.trim();
        m.annivs = annivsOf(m).map(a => (a.key === key ? { ...a, name: name || a.name } : a));
        await saveMeta(); draw();
    });
    $root.on('click', '.na_cal_av_x', async function () {
        const key = String($(this).closest('.na_cal_av_row').data('k'));
        m.annivs = annivsOf(m).filter(a => a.key !== key);
        await saveMeta(); draw();
    });
    $root.on('click', '.na_cal_item', function () { const st = Number(this.dataset.start); $root.closest('dialog').find('.popup-button-ok').trigger('click'); gotoSection(st); });
    draw();
    await c.callGenericPopup($root, c.POPUP_TYPE.TEXT, '', { wide: true, large: false, allowVerticalScrolling: true, leftAlign: true, okButton: '닫기' });
}
