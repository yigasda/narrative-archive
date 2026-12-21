// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// 중요도로 정하기 (docs/mockups/ext-grade A): the draft model grades every numbered section, the window shows the grades
// with the version each section ends up as under the token target, and 적용 writes them as hand-picked versions.

import { askDraft, drLabel, draftReady, draftSettings, stripThink } from './ai.js';
import { ctx, getMeta, saveMeta } from './core.js';
import { fadeForce, fadePlan, fadeUse, fillFade, layerHash, layersOf, oldGist } from './fade.js';
import { AI_SYS_GRADE, GRADES, GRADE_INPUT_MAX, fitGrades, gradeName, parseGrades } from './grade.js';
import { applyInjection } from './inject.js';
import { sectionPanel, syncPanel } from './panel.js';
import { RANGE_HEAD, cachedTokens, filterMuted, parseSections, pinnedSet, sectionKey } from './sections.js';
import { confirm, esc, fmt } from './util.js';

// m.grades: { [section key]: { g: 'A'|'B'|'C', why, set: the version 적용 gave it } }. A section whose hand-picked version
// differs from `set` was changed by the user afterwards: it is left alone from then on.
export const gradesOf = m => (m.grades && typeof m.grades === 'object' ? m.grades : {});
const STEP = 1000;

// numbered sections that go in (muted ones are out), oldest first, with what each version weighs
export async function gradeRows(m) {
    const text = filterMuted(m, m.text);
    const whole = new Map(parseSections(m.text).map(x => [sectionKey(x), x]));
    const pinned = pinnedSet(m), force = fadeForce(m), G = gradesOf(m), L = layersOf(m), plan = fadePlan(m);
    const rows = [], stack = [];
    let numbered = 0;
    for (const s of parseSections(text)) {
        while (stack.length && stack[stack.length - 1].level >= s.level) stack.pop();
        if (s.group) { stack.push(s); continue; }
        if (!RANGE_HEAD.test(s.title)) continue;
        const k = sectionKey(s), chunk = text.slice(s.start, s.end), head = chunk.match(/^[^\n]*/)[0];
        const lay = L[k], ws = whole.get(k);
        const fresh = !!lay && !!ws && !(lay.h && lay.h !== layerHash(m.text, ws));
        const has = { short: fresh && !!String(lay.short || '').trim(), line: fresh && !!String(lay.line || '').trim() };
        const long = await cachedTokens(chunk);
        // a version not made yet is counted at the size the versions prompt asks for
        const tok = { long, short: has.short ? await cachedTokens(`${head}\n${lay.short}`) : Math.round(long * 0.8), line: has.line ? await cachedTokens(`${head}\n${lay.line}`) : Math.round(long * 0.4) };
        numbered += long;
        const pin = pinned.has(k) || stack.some(g => pinned.has(sectionKey(g)));
        const g = G[k], hand = !!force[k] && force[k] !== g?.set;
        const p = plan.get(k);
        rows.push({ s, k, chunk, head, tok, has, old: fresh && oldGist(lay), fixed: pin ? 'long' : hand ? force[k] : '', held: pin ? '고정' : hand ? '직접' : '', grade: pin || hand ? '' : g?.g || '', why: g?.why || '', set: g?.set || '', now: p && ws ? fadeUse(m, m.text, ws, p.want) : 'long' });
    }
    return { rows, base: Math.max(0, await cachedTokens(text) - numbered), text };
}

// one request: the archive (sections already taken down to their gist go in as the gist when it is too long) → grades onto rows
export async function askGrades(m, rows, text, { onlyNew = false } = {}) {
    // onlyNew (after a compression): sections graded before keep their grade; they are read as story only
    let arch = text, skip = rows.filter(r => r.fixed || (onlyNew && r.grade)).map(r => r.k);
    if (await cachedTokens(arch) > GRADE_INPUT_MAX) {
        const L = layersOf(m), small = new Set();
        let over = await cachedTokens(arch) - GRADE_INPUT_MAX;
        for (const r of rows) {
            if (over <= 0) break;
            if (r.fixed || r.set !== 'line' || !r.has.line) continue;
            small.add(r.k); over -= r.tok.long - r.tok.line;
        }
        if (small.size) {
            arch = ''; let at = 0;
            for (const r of rows) {
                if (!small.has(r.k)) continue;
                const i = text.indexOf(r.chunk, at); if (i < 0) continue;
                arch += `${text.slice(at, i)}${r.head}\n${String(L[r.k].line).trim()}\n\n`; at = i + r.chunk.length;
            }
            arch += text.slice(at);
            skip = [...skip, ...small];
        }
    }
    const skipSet = new Set(skip);
    const names = rows.filter(r => skipSet.has(r.k)).map(r => `- ${r.s.title.split(/\s+—\s+/)[0]}`);
    const out = stripThink(await askDraft(`ARCHIVE:\n${arch.trim()}${names.length ? `\n\nSKIP:\n${names.join('\n')}` : ''}`, { system: AI_SYS_GRADE, maxTokens: Math.max(16000, Number(draftSettings().max) || 0) }));
    const got = parseGrades(out);
    let n = 0;
    for (const r of rows) {
        if (skipSet.has(r.k)) continue;
        const g = got.get(gradeName(r.s.title));
        if (g) { r.grade = g.grade; r.why = g.why; n++; }
    }
    if (!n) throw new Error('답 형식이 달라요 (등급 없음)');
    return n;
}

// the grades as they stand are kept as soon as they come back (they were paid for), before 적용
async function keepGrades(m, rows) {
    const G = { ...gradesOf(m) };
    for (const r of rows) if (r.grade) G[r.k] = { ...(G[r.k] || {}), g: r.grade, why: r.why };
    m.grades = G;
    await saveMeta();
}

// the fit written as hand-picked versions; → keys whose wanted version is not made yet
async function applyGrades(m, rows, fit, target) {
    const force = { ...fadeForce(m) }, G = { ...gradesOf(m) }, need = [];
    for (const r of rows) {
        if (r.fixed || !r.grade) continue;
        const v = fit.want.get(r.k);
        force[r.k] = v; G[r.k] = { g: r.grade, why: r.why, set: v };
        if ((v === 'short' && !r.has.short) || (v === 'line' && (!r.has.line || !r.has.short || r.old))) need.push(r.k);
    }
    m.fadeForce = force; m.grades = G; m.gradeTarget = target;
    await saveMeta();
    await applyInjection();
    sectionPanel?.render(); syncPanel();
    return need;
}

// after a compression (m.gradeAuto, and grades were set once): the new sections are graded and the archive is fitted to the
// saved target again. One request; nothing is asked. A failure only says so: the new sections stay whole
let autoBusy = false;
export async function autoGrade() {
    const m = getMeta();
    if (autoBusy || !m.gradeAuto || !Number(m.gradeTarget) || !draftReady() || !Object.keys(gradesOf(m)).length) return;
    autoBusy = true;
    try {
        const { rows, base, text } = await gradeRows(m);
        const fresh = rows.filter(r => !r.fixed && !r.grade);
        if (!fresh.length) return;
        const before = new Map(rows.map(r => [r.k, r.fixed || r.set || 'long']));
        await askGrades(m, rows, text, { onlyNew: true });
        if (getMeta() !== m) return;
        const fit = fitGrades(rows, m.gradeTarget, base);
        const need = await applyGrades(m, rows, fit, Number(m.gradeTarget));
        const shrunk = rows.filter(r => !r.fixed && r.grade && before.get(r.k) !== fit.want.get(r.k) && fit.want.get(r.k) !== 'long').length;
        toastr.success(`새 섹션 ${fresh.filter(r => r.grade).length}개 등급${shrunk ? ` · ${shrunk}개 줄임` : ''} · ${fmt(fit.total)} 토큰${fit.fits ? '' : ` (최소 ${fmt(fit.floor)})`}`);
        if (need.length) toastr.info(`버전 없는 섹션 ${need.length}개 · 눌러서 만들기`, '', { timeOut: 20000, onclick: () => fillFade($('#na_fade_fill'), need) });
    } catch (e) { console.warn('[narrative-archive] auto grade', e); toastr.warning(String(e?.message || e), '새 섹션 등급 실패'); }
    finally { autoBusy = false; }
}

export const gradeSummary = m => {
    const G = gradesOf(m), n = { A: 0, B: 0, C: 0 };
    const keys = new Set(parseSections(m.text).map(sectionKey));
    for (const [k, v] of Object.entries(G)) if (keys.has(k) && n[v?.g] !== undefined) n[v.g]++;
    return n.A + n.B + n.C ? `${Number(m.gradeTarget) ? `목표 ${fmt(m.gradeTarget)} · ` : ''}A ${n.A} · B ${n.B} · C ${n.C}` : '';
};

export async function openGrade() {
    const c = ctx();
    const m = getMeta();
    const { rows, base, text } = await gradeRows(m);
    if (!rows.length) return toastr.info('번호 섹션이 없습니다.');
    const send = async () => {
        if (!draftReady()) { toastr.info('⚙ 설정 → AI 모델 → 초안 모델을 먼저 정해 주세요.'); return false; }
        const todo = rows.filter(r => !r.fixed).length;
        if (!todo) { toastr.info('등급을 매길 섹션이 없습니다.'); return false; }
        if (!await confirm('중요도로 정하기', `초안 모델(${drLabel()})에 아카이브를 한 번 보냅니다. 약 ${fmt(Math.min(GRADE_INPUT_MAX, await cachedTokens(text)))} 토큰 · 섹션 ${todo}개`, '보내기')) return false;
        toastr.info('등급 매기는 중…', '', { timeOut: 0, extendedTimeOut: 0, tapToDismiss: false, className: 'toast toast-info na_gr_busy' });
        try { const n = await askGrades(m, rows, text); if (getMeta() === m) await keepGrades(m, rows); toastr.success(`섹션 ${n}개 등급 완료`); return true; }
        catch (e) { console.error('[narrative-archive] grade', e); toastr.error(String(e?.message || e), '초안 모델'); return false; }
        finally { $('.na_gr_busy').remove(); }
    };
    if (!rows.some(r => r.grade) && !await send()) return;

    const name = { long: '원문', short: '짧게', line: '요점' };
    const allLong = base + rows.reduce((a, r) => a + r.tok.long, 0);
    const nowTok = base + rows.reduce((a, r) => a + r.tok[r.now], 0);
    let target = Math.max(STEP, Number(m.gradeTarget) || Math.ceil(allLong / STEP) * STEP);
    let fit = null;
    const $root = $(`
      <div class="na_popup na_v2 na_fp na_fp3 na_gr">
        <div class="na_v2_title"><b>중요도로 정하기</b><small>섹션 ${rows.length}개 · 초안 모델이 매긴 등급</small></div>
        <div class="na_v2_card na_fp3_sum">
          <div class="na_gr_tg"><span><b>목표 토큰</b><small class="na_gr_was"></small></span>
            <span class="na_gr_step"><button type="button" class="na_fd_btn" data-d="-1" aria-label="줄이기">−</button><label class="na_cp_toval"><span class="na_cp_tonum"></span><input type="number" id="na_gr_target" inputmode="numeric" min="${STEP}" step="${STEP}"></label><button type="button" class="na_fd_btn" data-d="1" aria-label="늘리기">+</button></span></div>
          <div class="na_fp3_bar"></div><div class="na_fp3_leg"></div>
        </div>
        <div class="na_fp_group na_gr_head"><span>섹션</span><small>A 원문 고정 · B 짧게까지 · C 요점까지</small></div>
        <div class="na_v2_card na_fp3_card na_gr_list"></div>
        <div class="na_fp3_more"><button type="button" class="na_fp3_tool na_gr_again">등급 다시 매기기</button></div>
      </div>`);
    const sum = () => {
        fit = fitGrades(rows, target, base);
        const cnt = { long: 0, short: 0, line: 0 };
        rows.forEach(r => cnt[fit.want.get(r.k)]++);
        $root.find('.na_cp_tonum').text(fmt(target));
        $root.find('.na_gr_was').html(`<s>${fmt(nowTok)}</s> → ${fmt(fit.total)}${fit.fits ? '' : ` · 최소 ${fmt(fit.floor)}`}`).toggleClass('over', !fit.fits);
        $root.find('.na_fp3_bar').html(['long', 'short', 'line'].map(u => cnt[u] ? `<i class="u_${u}" style="flex:${cnt[u]}"></i>` : '').join(''));
        $root.find('.na_fp3_leg').html(['long', 'short', 'line'].map(u => `<span class="u_${u}"><i></i>${name[u]} ${cnt[u]}</span>`).join(''));
        $root.find('.na_fp3_row').each((i, el) => { const v = fit.want.get(String($(el).data('k'))); $(el).find('.na_gr_ver').attr('class', `na_gr_ver u_${v}`).text(name[v]); });
    };
    const list = () => {
        $root.find('.na_gr_list').html(rows.map(r => {
            const [num, ...rest] = r.s.title.split(' — ');
            const nm = rest.join(' — ').replace(/\s*\([^)]*\)\s*$/, '');
            const abc = r.fixed ? '' : `<span class="na_gr_abc">${GRADES.map(g => `<button type="button" data-g="${g}" class="${r.grade === g ? 'on' : ''}">${g}</button>`).join('')}</span>`;
            return `<div class="na_fp3_row" data-k="${esc(r.k)}"><span class="na_fp3_tt"><b>${esc(num)}${nm ? ` · ${esc(nm)}` : ''}</b><small title="${esc(r.why)}">${esc(r.held || r.why || (r.grade ? '' : '등급 없음'))}</small></span>${abc}<span class="na_gr_ver"></span></div>`;
        }).join(''));
        sum();
    };
    const setTarget = v => { target = Math.max(STEP, Math.round(Number(v) || 0)); $root.find('#na_gr_target').val(target); sum(); };
    $root.on('click', '.na_gr_step .na_fd_btn', function () { setTarget(this.dataset.d < 0 ? (Math.ceil(target / STEP) - 1) * STEP : (Math.floor(target / STEP) + 1) * STEP); });
    $root.on('input', '#na_gr_target', function () { $root.find('.na_cp_tonum').text(this.value ? fmt(this.value) : ' '); });
    $root.on('change', '#na_gr_target', function () { setTarget(this.value); });
    $root.on('click', '.na_gr_abc button', function () {
        const r = rows.find(x => x.k === String($(this).closest('.na_fp3_row').data('k')));
        if (!r) return;
        r.grade = this.dataset.g;
        $(this).addClass('on').siblings().removeClass('on');
        sum();
    });
    $root.on('click', '.na_gr_again', async function () { $(this).prop('disabled', true); try { if (await send()) list(); } finally { $(this).prop('disabled', false); } });
    $root.find('#na_gr_target').val(target);
    list();
    const res = await c.callGenericPopup($root, c.POPUP_TYPE.CONFIRM, '', { wide: true, large: false, allowVerticalScrolling: true, leftAlign: true, okButton: '적용', cancelButton: '닫기' });
    if (!res || getMeta() !== m) return;
    const need = await applyGrades(m, rows, fit, target);
    toastr.success(`적용 완료 · ${fmt(fit.total)} 토큰`);
    if (need.length && draftReady()) await fillFade($('#na_fade_fill'), need);
    else if (need.length) toastr.info(`버전 없는 섹션 ${need.length}개는 원문으로 들어갑니다.`);
}
