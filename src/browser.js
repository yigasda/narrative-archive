// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// The archive tab: section cards (list and timeline).

import { numericDate, yearIn } from './calendar.js';
import { commitText, getMeta, globalSettings, saveGlobal, saveMeta } from './core.js';
import { digestedKeys, openDigest } from './digest.js';
import { fillFade, layersOf, openLayers, setFadeForce } from './fade.js';
import { openMerge, openRetitle, openSectionFix } from './retitle.js';
import { applyInjection, lastBuild } from './inject.js';
import { openKeywords } from './keywords.js';
import { showArchiveView } from './panel.js';
import { mdInline } from './reader.js';
import { RANGE_HEAD, cachedTokens, checkHeadings, groupLabel, highlight, insertAfterText, keyAt, linkWaiting, linkedMap, moveSectionText, mutedSet, parseSections, pinnedSet, renameKeys, sectionKey, sectionLinks, setLinked, setMuted, setPinned, shortNum, trimEnd } from './sections.js';
import { srcButton } from './source.js';
import { ICO_A, darkUI, svgA } from './theme.js';
import { confirm, esc, escRe, fmt } from './util.js';

// a timeline card's three-line preview: prose, without "PLOT:" style labels and bullet marks
export const tlPreview = body => body.replace(/^#{1,2} [^\n]*\n?/, '').split('\n')
    .map(l => l.trim()).filter(l => l && !/^[A-Z][A-Z /&'’-]{1,30}:$/.test(l) && !/^-{3,}$/.test(l))
    .map(l => l.replace(/^[-*•]\s+/, '')).join(' ');

// 달마다 접기: the month and place in a section title's "(…)" — whole month words or their short forms only,
// capitalised as titles write them, so a place such as Marseille or Augsburg, or a lower-case "may", is not a month
const MONTH_RE = /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)\b\.?|(\d{1,2})월/;
const MONTH_N = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const TIME_WORD = /^(?:early |late )?(?:morning|noon|afternoon|evening|night|midnight|dawn|dusk|day|later)$/i;
const parenOf = t => (String(t).match(/\(([^()]*)\)\s*(?:\[[^\]]*\])?\s*$/) || [])[1] || '';
export const monthIn = t => { const p = parenOf(t), mt = p.match(MONTH_RE); return mt ? (mt[2] ? Number(mt[2]) : MONTH_N[mt[1].slice(0, 3).toLowerCase()]) : numericDate(p)?.m || 0; };
export const yearOf = t => yearIn(parenOf(t));
export const placeIn = t => { const last = parenOf(t).split('→')[0].split(',').map(x => x.trim()).filter(Boolean).pop() || ''; return /\d/.test(last) || TIME_WORD.test(last) || MONTH_RE.test(last) ? '' : last; };

export function mountSectionBrowser($host) {
    const g0 = globalSettings();
    const $root = $(`
      <div class="na_browser ${g0.archLayout === 'tl' ? 'na_tl' : ''}">
        <div class="na_br_top">
          <div class="na_search_wrap">
            <i class="fa-solid fa-magnifying-glass"></i>
            <svg class="na_tlb_mag" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
            <input type="search" class="text_pole na_search" placeholder="이름, 장소, 대사로 찾기">
            <button type="button" class="na_rp_open" title="아카이브 전체에서 찾아 바꾸기">찾아 바꾸기</button>
          </div>
          <div class="na_br_view" role="group" aria-label="보기">
            <button type="button" data-v="list" title="카드 목록" aria-label="카드 목록">${svgA(ICO_A.list, 16)}</button>
            <button type="button" data-v="tl" title="타임라인으로 보기" aria-label="타임라인">${svgA(ICO_A.tl, 16)}</button>
            <button type="button" data-v="sel" class="na_sel_toggle" title="여러 섹션 고르기" aria-label="여러 섹션 고르기">${svgA('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 12l3 3 5-6"/>', 16)}</button>
          </div>
          <button type="button" class="na_tlb_sq na_tlb_list" title="목록으로 보기" aria-label="목록으로 보기">${svgA(ICO_A.list, 18)}</button>
          <button type="button" class="na_tlb_sq na_tlb_raw" title="원문 편집" aria-label="원문 편집"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></button>
          <button type="button" class="na_tlb_sq na_sel_toggle" title="여러 섹션 고르기" aria-label="여러 섹션 고르기">${svgA('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 12l3 3 5-6"/>', 18)}</button>
          <button type="button" class="na_tlb_sq na_tlb_more" title="더 보기" aria-label="더 보기"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button>
        </div>
        <div class="na_tlb_menu">
          <button type="button" class="na_v2_pillbtn na_rp_open" title="아카이브 전체에서 찾아 바꾸기">찾아 바꾸기</button>
          <button type="button" class="na_v2_pillbtn na_retitle_open" title="초안 모델로 섹션 제목을 책 목차처럼 다시 지어요">제목 다시 짓기</button>
          <button type="button" class="na_v2_pillbtn na_merge_open" title="이어진 섹션을 초안 모델로 합쳐요">섹션 합치기</button>
          <button type="button" class="na_v2_pillbtn na_digest_open" title="이어진 섹션을 짧은 다이제스트 하나로 (원본은 그대로)">다이제스트</button>
          <span class="na_tlb_hc"></span>
        </div>
        <div class="na_arch_tools"></div>
        <div class="na_br_filters"></div>
        <div class="na_tl_legend" aria-hidden="true"><span><i class="st-long"></i>원문</span><span><i class="st-short"></i>짧게</span><span><i class="st-line"></i>요점</span><span><i class="st-key"></i>키워드 대기</span><span><i class="st-off"></i>꺼짐</span></div>
        <div class="na_search_info"></div>
        <div class="na_list"></div>
        <div class="na_selbar" hidden>
          <div class="na_selbar_top"><b class="na_sel_n"></b><button type="button" class="na_linkbtn na_sel_all">모두</button><button type="button" class="na_linkbtn na_sel_none">비우기</button><span class="na_spacer"></span><button type="button" class="na_linkbtn na_sel_close">닫기</button></div>
          <div class="na_selbar_acts">
            <select class="text_pole na_sel_ver" title="넣을 버전"><option value="">넣을 버전…</option><option value="long">원문으로</option><option value="short">짧게</option><option value="line">요점</option><option value="auto">자동</option></select>
            <button type="button" class="na_v2_pillbtn" data-act="fill">짧게·요점 만들기</button>
            <button type="button" class="na_v2_pillbtn" data-act="digest">다이제스트</button>
            <button type="button" class="na_v2_pillbtn" data-act="merge">합치기</button>
            <button type="button" class="na_v2_pillbtn" data-act="retitle">제목 다시 짓기</button>
            <button type="button" class="na_v2_pillbtn" data-act="mute">주입 끄기</button>
            <button type="button" class="na_v2_pillbtn" data-act="unmute">주입 켜기</button>
            <button type="button" class="na_v2_pillbtn" data-act="pin">고정</button>
            <button type="button" class="na_v2_pillbtn" data-act="unpin">고정 풀기</button>
            <button type="button" class="na_v2_pillbtn na_danger" data-act="delete">삭제</button>
          </div>
        </div>
      </div>`);
    $host.empty().append($root);
    // find & replace and the heading check sit as two pills under the search
    $root.find('.na_arch_tools').append($('#na_replace'), $('#na_hcheck'));
    // list ↔ timeline switch: a small icon at the end of the "섹션 카드 / 원문 편집" tabs (the list mockup has no room for it)
    const $view = $root.find('.na_br_view');
    $view.find('button').not('.na_sel_toggle').on('click', function () { setLayout(this.dataset.v === 'tl'); });
    const $seg = $host.closest('.na_tab_pane').find('.na_seg');
    if ($seg.length) $seg.append($view);
    // list mode: "찾아 바꾸기" sits inside the search field and opens its panel under it
    $root.on('click', '.na_rp_open', () => {
        const d = document.getElementById('na_replace');
        if (!d) return;
        d.open = !d.open;
        if (d.open) $('#na_rp_find').trigger('focus');
    });
    $root.on('click', '.na_retitle_open', () => openRetitle());
    $root.on('click', '.na_merge_open', () => openMerge());
    $root.on('click', '.na_digest_open', async () => { await openDigest(); render(true); });
    $root.on('click', '.na_hc_status', () => { const d = document.getElementById('na_hcheck'); if (d) d.open = !d.open; });
    const syncView = () => {
        const tl = $root.hasClass('na_tl');
        $view.find('button').not('.na_sel_toggle').each(function () { $(this).toggleClass('on', (this.dataset.v === 'tl') === tl); });
        $root.find('.na_search').attr('placeholder', tl ? '찾기' : '이름, 장소, 대사로 찾기');
        // the timeline has its own pencil button, so the "섹션 카드 / 원문 편집" tabs step aside
        $root.closest('.na_tab_pane').toggleClass('na_tl_on', tl);
    };
    syncView();
    const setLayout = tl => {
        $root.toggleClass('na_tl', tl).removeClass('na_tlb_open');
        const g = globalSettings(); g.archLayout = tl ? 'tl' : 'list'; saveGlobal();
        syncView();
        render();
    };
    $root.on('click', '.na_tlb_list', () => setLayout(false));
    $root.on('click', '.na_tlb_raw', () => showArchiveView('editor'));
    $root.on('click', '.na_tlb_more', function () { $root.toggleClass('na_tlb_open'); $(this).toggleClass('on', $root.hasClass('na_tlb_open')); });
    let filter = 'all';
    $root.on('click', '.na_br_filters button[data-f]', function () { filter = filter === this.dataset.f ? 'all' : this.dataset.f; render(); });
    const $list = $root.find('.na_list');
    const $search = $root.find('.na_search');
    const $info = $root.find('.na_search_info');
    // folded groups are kept per chat, so they stay folded after a reload
    const collapsedSet = () => new Set(Array.isArray(getMeta()?.collapsed) ? getMeta().collapsed : []);
    const setCollapsed = set => { const m = getMeta(); if (!m) return; m.collapsed = [...set]; saveMeta(); };
    const openCards = new Set();
    // 여러 섹션 고르기: cards get a box, a bar at the bottom acts on every picked section at once
    let selecting = false;
    const selected = new Set();
    const pickedSecs = () => parseSections(getMeta().text).filter(x => !x.group && selected.has(sectionKey(x)));
    const syncSel = () => {
        const n = pickedSecs().length;
        $root.find('.na_selbar').prop('hidden', !selecting);
        $root.find('.na_sel_n').text(n ? `${n}개 골랐어요` : '섹션을 눌러 고르세요');
        $root.find('.na_selbar_acts button, .na_sel_ver').prop('disabled', !n);
        $root.find('.na_sel_toggle').add($view.find('.na_sel_toggle')).toggleClass('na_sel_active', selecting);
    };
    const setSelecting = on => { selecting = on; selected.clear(); $root.toggleClass('na_selecting', on); render(true); syncSel(); };
    // holding a card down (about half a second, without moving) starts 고르기 with that card picked
    let holdTimer = null, holdAt = null, holdSwallow = false;
    const holdStart = (e, key) => {
        holdSwallow = false;
        if (selecting || (e.button ?? 0) > 0 || $(e.target).closest('.na_sw, button, input, a').length) return;
        holdAt = [e.clientX, e.clientY];
        clearTimeout(holdTimer);
        holdTimer = setTimeout(() => {
            holdTimer = null; holdSwallow = true;
            navigator.vibrate?.(15);
            selecting = true; selected.clear(); [].concat(key).forEach(k => selected.add(k));
            $root.addClass('na_selecting'); render(true); syncSel();
        }, 450);
    };
    const holdMove = e => { if (holdTimer && holdAt && Math.hypot(e.clientX - holdAt[0], e.clientY - holdAt[1]) > 10) { clearTimeout(holdTimer); holdTimer = null; } };
    const holdEnd = () => { clearTimeout(holdTimer); holdTimer = null; };
    // the list's toggle lives in the tab row (moved out of $root), the timeline's in its toolbar
    $root.on('click', '.na_sel_toggle', () => setSelecting(!selecting));
    $view.on('click', '.na_sel_toggle', () => setSelecting(!selecting));
    $root.on('click', '.na_sel_close', () => setSelecting(false));
    $root.on('click', '.na_sel_all', () => { parseSections(getMeta().text).forEach(x => { if (!x.group && x.title !== '(머리말)') selected.add(sectionKey(x)); }); render(true); syncSel(); });
    $root.on('click', '.na_sel_none', () => { selected.clear(); render(true); syncSel(); });
    $root.on('change', '.na_sel_ver', async function () {
        const v = this.value; this.value = '';
        const keys = pickedSecs().map(sectionKey);
        if (!v || !keys.length) return;
        await setFadeForce(keys, v);
        toastr.success(`${keys.length}개를 ${{ long: '원문으로', short: '짧게', line: '요점으로', auto: '자동으로' }[v]} 넣어요${v === 'short' || v === 'line' ? ' · 버전이 없는 섹션은 만들 때까지 원문이에요' : ''}`);
    });
    $root.on('click', '.na_selbar_acts button', async function () {
        const act = this.dataset.act, secs = pickedSecs(), keys = secs.map(sectionKey);
        if (!secs.length) return;
        const m = getMeta();
        if (act === 'fill') return fillFade($(this), keys);
        if (act === 'digest') { await openDigest(null, keys); return render(true); }
        if (act === 'merge') { await openMerge(null, keys); return render(true); }
        if (act === 'retitle') { await openRetitle(null, keys); return render(true); }
        if (act === 'mute' || act === 'unmute') {
            const set = mutedSet(m); keys.forEach(k => (act === 'mute' ? set.add(k) : set.delete(k))); m.muted = [...set];
        } else if (act === 'pin' || act === 'unpin') {
            const set = pinnedSet(m); keys.forEach(k => (act === 'pin' ? set.add(k) : set.delete(k))); m.pinned = [...set];
        } else if (act === 'delete') {
            if (!await confirm('섹션 삭제', `고른 섹션 ${secs.length}개를 지울까요?<br><small>${secs.slice(0, 6).map(x => esc(x.title)).join('<br>')}${secs.length > 6 ? `<br>… 외 ${secs.length - 6}개` : ''}</small><br>지우기 전 상태는 도구 탭 복구 지점에 남아요.`, '지우기', { danger: true })) return;
            let next = m.text;
            for (const x of [...secs].sort((a, b) => b.start - a.start)) {
                const before = next.slice(0, x.start), after = next.slice(x.end);
                // a "---" rule that closed the last one stays (it belongs before STATE)
                const rule = (next.slice(x.start, x.end).match(/\n-{3,}[ \t]*\s*$/) || [''])[0];
                next = after.trim() ? before + rule.replace(/^\n/, '') + after : trimEnd(before) + (before.trim() ? '\n' : '');
            }
            const drop = new Set(keys);
            m.muted = (m.muted || []).filter(k => !drop.has(k));
            m.pinned = (m.pinned || []).filter(k => !drop.has(k));
            const lm = { ...linkedMap(m) }; keys.forEach(k => delete lm[k]); m.linked = lm;
            if (m.layers) keys.forEach(k => delete m.layers[k]);
            selected.clear();
            await commitText(next, `섹션 ${secs.length}개 삭제 전`);
            toastr.success(`섹션 ${secs.length}개를 지웠어요`);
            render(true); return syncSel();
        }
        await saveMeta(); applyInjection(); render(true); syncSel();
        toastr.success(`${keys.length}개에 적용했어요`);
    });
    let pendingEdit = -1;
    let renderId = 0;

    const editSection = ($card, s) => {
        const m = getMeta();
        const original = m.text.slice(s.start, s.end);
        const $body = $card.find('.na_card_body').first().prop('hidden', false).empty();
        const $ta = $('<textarea class="text_pole na_sec_edit" spellcheck="false"></textarea>').val(trimEnd(original));
        const $btns = $(`<div class="na_card_actions">
            <span class="na_spacer"></span>
            <button type="button" class="na_btn na_small na_cancel">취소</button>
            <button type="button" class="na_btn na_small na_save na_primary"><i class="fa-solid fa-check"></i> 섹션 저장</button></div>`);
        $body.append($ta, $btns);
        $ta.trigger('focus');
        $ta.on('keydown', e => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); $btns.find('.na_save').trigger('click'); }
        });
        $btns.find('.na_cancel').on('click', () => render(true));
        $btns.find('.na_save').on('click', async () => {
            const cur = getMeta();
            if (cur.text.slice(s.start, s.end) !== original) {
                toastr.warning('아카이브가 그사이 바뀌어서 저장하지 않았어요. 다시 열어 주세요.');
                return;
            }
            const trail = original.match(/\s*$/)[0] || '\n\n';
            const edited = trimEnd($ta.val());
            const newTitle = (edited.match(/^#{1,2} (.*)$/m) || [])[1];
            const next = cur.text.slice(0, s.start) + edited + trail + cur.text.slice(s.end);
            // keep switches, pins and keyword links attached when the title is renamed
            const nk = newTitle && newTitle.trim() !== s.title ? keyAt(next, s.start) : null;
            if (nk) {
                renameKeys(cur, sectionKey(s), nk);
                if (openCards.has(sectionKey(s))) openCards.add(nk);
            }
            await commitText(next, `섹션 편집 전: ${s.title.slice(0, 40)}`);
            render(true);
            toastr.success('섹션 저장됨');
        });
    };

    let moving = false;
    const move = async (s0, dir) => {
        if (moving) return;
        const m = getMeta();
        // the card may be stale: look the section up again by key
        const s = parseSections(m.text).find(x => sectionKey(x) === sectionKey(s0));
        if (!s) return render();
        const r = moveSectionText(m.text, s, dir);
        if (!r) return toastr.info(dir < 0 ? '맨 위예요 (같은 묶음 안에서만 옮겨요)' : '맨 아래예요 (같은 묶음 안에서만 옮겨요)');
        moving = true;
        try { await commitText(r.text, `순서 이동 전: ${s.title.slice(0, 40)}`); } finally { moving = false; }
        render();
    };

    const remove = async s => {
        if (!await confirm('섹션 삭제', `<b>${esc(s.title)}</b><br>이 섹션을 지울까요? 지우기 전 상태는 도구 탭 복구 지점에 남아요.`, '지우기', { danger: true })) return;
        const cur = getMeta();
        if (!parseSections(cur.text).some(x => x.start === s.start && x.end === s.end && sectionKey(x) === sectionKey(s))) {
            toastr.warning('아카이브가 그사이 바뀌어서 지우지 않았어요. 다시 해 주세요.');
            return render();
        }
        const key = sectionKey(s);
        cur.muted = (cur.muted || []).filter(k => k !== key);
        cur.pinned = (cur.pinned || []).filter(k => k !== key);
        const lm = { ...linkedMap(cur) };
        if (lm[key]) { delete lm[key]; cur.linked = lm; }
        openCards.delete(key);
        const before = cur.text.slice(0, s.start), after = cur.text.slice(s.end);
        await commitText(after.trim() ? before + after : trimEnd(before) + (before.trim() ? '\n' : ''), `섹션 삭제 전: ${s.title.slice(0, 40)}`);
        render();
        toastr.success('섹션을 지웠어요');
    };

    const insertAfter = async s => {
        const m = getMeta();
        const r = insertAfterText(m.text, s);
        await commitText(r.text, '새 섹션 추가 전');
        pendingEdit = r.start; // set after commit so only this final render opens the editor
        render();
    };

    const sw = (on, title) => `<button type="button" class="na_sw ${on ? 'on' : ''}" title="${title}" aria-pressed="${on}"><span></span></button>`;
    const pinBtn = (on, what) => `<button type="button" class="na_icon na_icon_sm na_pin ${on ? 'on' : ''}" title="${on ? '고정 풀기' : `${what} 자동 축약에서도 늘 원문으로 고정`}">${svgA(ICO_A.pin, 16)}</button>`;

    // "→ #217–#236 · ← Y2 #424" chips under a card: sections it points at, and sections that point at it
    const refChips = (key, short = false) => {
        const lk = sectionLinks(getMeta());
        const chip = k => { const t = lk.byKey.get(k); if (!t) return ''; let r = (t.title.match(/^(?:\S{1,12}\s)?#\d+\s*[–—~-]\s*#?\d+/) || [t.title.slice(0, 24)])[0]; if (short) r = r.replace(/\s*[–—~-]\s*#?\d+$/, ''); return `<button type="button" class="na_ref_chip" data-start="${t.start}" title="${esc(t.title)}">${esc(r)}</button>`; };
        const o = (lk.out.get(key) || []).map(chip).join(''), i = (lk.in.get(key) || []).map(chip).join('');
        if (!o && !i) return '';
        return `<div class="na_card_refs">${o ? `<span class="na_ref_grp" title="이 섹션이 참조하는 섹션"><span class="na_ref_arr">→</span>${o}</span>` : ''}${i ? `<span class="na_ref_grp" title="이 섹션을 참조하는 섹션"><span class="na_ref_arr">←</span>${i}</span>` : ''}</div>`;
    };
    $list.on('click', '.na_ref_chip', function (e) { e.stopPropagation(); focus(Number(this.dataset.start)); });

    // a long run of cards (list view) is folded by the month in its titles; a title with no month joins the one
    // before. Only where the archive holds enough numbered cards (counted over the whole archive, so a short new part
    // folds like the long one before it) and the run holds 2+ months; the newest month starts open.
    const MONTH_MIN_CARDS = 12;
    function monthFolders(sections) {
        const enough = sections.filter(x => !x.group && RANGE_HEAD.test(x.title)).length >= MONTH_MIN_CARDS;
        const out = new Map(); // card index → folder
        let run = [];
        const flush = () => {
            const fs = [];
            let mo = 0, yr = 0;
            for (const i of run) {
                // a title that writes its year sets it; one that does not keeps the year before, unless the month runs backwards (a new year nobody wrote)
                // (a title with no month stays in the folder before it, whatever else it says)
                const own = monthIn(sections[i].title), n = own || mo;
                const y = own ? yearOf(sections[i].title) || (own < mo ? 0 : yr) : yr;
                const named = fs.length && own === mo && !yr && y; // the same month, now with its year: the folder takes it
                if (named) fs[fs.length - 1].yr = y;
                else if (!fs.length || (n && n !== mo) || y !== yr) fs.push({ mo: n, yr: y, idx: [] });
                if (n) { mo = n; yr = y; }
                fs[fs.length - 1].idx.push(i);
            }
            if (enough && fs.filter(f => f.mo).length >= 2) fs.forEach(f => { f.id = `mo:${sectionKey(sections[f.idx[0]])}`; f.place = placeIn(sections[f.idx[0]].title); f.keys = f.idx.map(i => sectionKey(sections[i])); f.idx.forEach(i => out.set(i, f)); });
            run = [];
        };
        // only numbered sections are folded; a heading, STATE, OPEN or any other unnumbered card ends the run and stays as it is
        sections.forEach((x, i) => { if (x.group || !RANGE_HEAD.test(x.title)) flush(); else run.push(i); });
        flush();
        return out;
    }
    const monthOpen = () => (getMeta()?.monthOpen && typeof getMeta().monthOpen === 'object' ? getMeta().monthOpen : {});

    // force: from the editor's own save/cancel. Anything else (a reply arriving, keyword links, the router)
    // waits while a section editor is open, so unsaved typing isn't thrown away.
    function render(force = false) {
        const m = getMeta();
        if (!m) return;
        if (force !== true && $list.find('.na_sec_edit').length) return;
        const myId = ++renderId;
        // each group's card box scrolls on its own; keep where it was across re-renders
        const keepScroll = new Map();
        $list.find('.na_group').each((_, el) => keepScroll.set(el.dataset.key, el.querySelector(':scope > .na_group_items')?.scrollTop || 0));
        const q = $search.val().trim();
        const sections = parseSections(m.text);
        const muted = mutedSet(m);
        const folders = !q && filter === 'all' && !$root.hasClass('na_tl') ? monthFolders(sections) : new Map();
        const lastFolder = [...folders.values()].pop();
        const pinned = pinnedSet(m);
        const links = linkedMap(m);
        const waiting = linkWaiting(m);
        const digested = digestedKeys(m);
        const cardCount = sections.filter(x => !x.group).length;
        let shown = 0, hits = 0, editTarget = null;
        // filter chips: off / keyword / pinned / shortened, counted over cards
        const stateOf = s => {
            const k = sectionKey(s);
            return { off: muted.has(k), key: !!links[k]?.length, pin: pinned.has(k), fade: !!lastBuild.faded?.get(k) };
        };
        const cnt = { off: 0, key: 0, pin: 0, fade: 0 };
        for (const x of sections) if (!x.group) { const st = stateOf(x); for (const f in cnt) if (st[f]) cnt[f]++; }
        const fname = { off: '꺼짐', key: '키워드', pin: '고정', fade: '짧게 들어감' };
        const tl = $root.hasClass('na_tl');
        // list mode: off / keyword / pinned always show (even at 0); "짧게 들어감" only when there is any
        const showF = f => cnt[f] || filter === f || (!tl && f !== 'fade');
        // the heading check reads as one line: at the end of the chips (list), or in the ⋯ menu (timeline)
        let hc = '';
        {
            const { issues, ranged } = checkHeadings(m.text);
            if (issues.length) hc = `<button type="button" class="na_hc_status bad" title="제목 검사 열기">제목 문제 ${issues.length}곳</button>`;
            else if (ranged) hc = `<button type="button" class="na_hc_status ok" title="번호 제목 ${ranged}개 모두 형식·순서가 맞아요">${svgA(ICO_A.check, 14, 2.4)}제목 문제 없음</button>`;
        }
        $root.find('.na_tlb_hc').html(tl ? hc : '');
        if (tl) hc = '';
        $root.find('.na_br_filters').html(`<button type="button" data-f="all" class="${filter === 'all' ? 'on' : ''}">전체 ${cardCount}</button>${Object.keys(cnt).filter(showF).map(f => `<button type="button" data-f="${f}" class="${filter === f ? 'on' : ''}">${fname[f]} ${cnt[f]}</button>`).join('')}${hc ? `<span class="na_spacer"></span>${hc}` : ''}`);
        const allGroups = [];
        const allJobs = [];
        $list.empty();
        const groupStack = [];
        $root.toggleClass('na_darkui', darkUI());
        const hasOpen = sections.some(x => !x.group && /^OPEN\b/.test(x.title));
        const monthHead = (f, newest) => {
            const $parent = groupStack.length ? groupStack[groupStack.length - 1].$items : $list;
            const isOpen = (monthOpen()[f.id] ?? newest) || f.idx.some(i => sections[i].start === pendingEdit);
            const off = f.keys.every(k => muted.has(k)), parentOff = groupStack.some(g => g.off);
            const ra = sections[f.idx[0]].title.match(RANGE_HEAD), rb = sections[f.idx[f.idx.length - 1]].title.match(RANGE_HEAD);
            const lead = ra && rb ? `#${Math.min(+ra[2], +ra[4])}–#${Math.max(+rb[2], +rb[4])} · ` : '';
            const $g = $(`
              <div class="na_month ${isOpen ? 'na_g_open' : ''} ${off ? 'na_off' : ''} ${parentOff ? 'na_off_parent' : ''}">
                <div class="na_month_head">
                  <div class="na_head_main">
                    <span class="na_month_t">${f.mo ? `${f.yr ? `${f.yr}년 ` : ''}${f.mo}월` : '날짜 없음'}${f.place ? ` · ${esc(f.place)}` : ''}</span>
                    <span class="na_group_meta"></span>
                  </div>
                  ${sw(!off, off ? '이 달 주입 켜기' : '이 달 통째로 주입에서 빼기')}
                </div>
                <div class="na_month_items" ${isOpen ? '' : 'hidden'}></div>
              </div>`);
            if (selecting) $g.find('> .na_month_head').prepend(`<input type="checkbox" class="na_sel_cb na_sel_gcb" tabindex="-1" aria-label="이 달 모두 고르기" ${f.keys.every(k => selected.has(k)) ? 'checked' : ''}>`);
            const $h = $g.find('> .na_month_head');
            // held down: 고르기 with the whole month picked
            $h.on('pointerdown', e => holdStart(e, f.keys)).on('pointermove', holdMove).on('pointerup pointercancel', holdEnd)
                .on('contextmenu', e => { if (holdTimer || holdSwallow) e.preventDefault(); });
            $h.on('click', e => {
                if (holdSwallow) { holdSwallow = false; return; }
                if (selecting) {
                    if ($(e.target).closest('.na_sw, .na_icon').length) return;
                    const all = f.keys.every(k => selected.has(k));
                    f.keys.forEach(k => (all ? selected.delete(k) : selected.add(k)));
                    render(true); return syncSel();
                }
                const mm = getMeta(); mm.monthOpen = { ...monthOpen(), [f.id]: !isOpen }; saveMeta(); render();
            });
            $h.find('.na_sw').on('click', async e => {
                e.stopPropagation();
                const mm = getMeta(), set = mutedSet(mm);
                f.keys.forEach(k => (off ? set.delete(k) : set.add(k)));
                mm.muted = [...set]; await saveMeta(); applyInjection(); render(true);
            });
            $g[0].dataset.key = f.id;
            $parent.append($g);
            const g = { level: 1.5, month: true, fid: f.id, lead, title: '', $items: $g.children('.na_month_items'), $el: $g, off: off || parentOff, tok: [] };
            groupStack.push(g);
            allGroups.push(g);
        };
        sections.forEach((s, idx) => {
            // on the timeline, "# OPEN AT …" sits inside the STATE group ("STATE · OPEN")
            const joinState = tl && !s.group && /^OPEN\b/.test(s.title) && groupStack.length && /^STATE\b/.test(groupStack[0].title);
            while (!joinState && groupStack.length && groupStack[groupStack.length - 1].level >= s.level) groupStack.pop();
            while (joinState && groupStack.length > 1) groupStack.pop();
            // a card leaves the month folder it isn't in; the first card of a month opens its folder
            if (!s.group) {
                const f = folders.get(idx), top = groupStack[groupStack.length - 1];
                if (top?.month && top.fid !== f?.id) groupStack.pop();
                if (f && groupStack[groupStack.length - 1]?.fid !== f.id) monthHead(f, f === lastFolder);
            }
            const $parent = groupStack.length ? groupStack[groupStack.length - 1].$items : $list;
            const parentOff = groupStack.some(g => g.off);
            const off = muted.has(sectionKey(s));
            const body = m.text.slice(s.start, s.end);
            let count = 0;
            if (q) {
                count = (body.match(new RegExp(escRe(q), 'gi')) || []).length;
                hits += count;
            }
            if (s.group) {
                const key = sectionKey(s);
                const isOpen = q || !collapsedSet().has(key);
                const isState = /^STATE\b/.test(s.title);
                const gTitle = tl && isState ? (hasOpen ? 'STATE · OPEN' : 'STATE') : groupLabel(s.title);
                const $g = $(tl ? `
                  <div class="na_group na_lv${s.level} ${isOpen ? 'na_g_open' : ''} ${off ? 'na_off' : ''} ${parentOff ? 'na_off_parent' : ''}">
                    <div class="na_group_head">
                      <div class="na_head_main">
                        <span class="na_group_title">${highlight(gTitle, q)}</span>
                        <span class="na_group_meta"></span>
                      </div>
                      <i class="fa-solid fa-chevron-${isOpen ? 'down' : 'right'} na_group_chev"></i>
                    </div>
                    <div class="na_card_body" hidden></div>
                    <div class="na_group_items" ${isOpen ? '' : 'hidden'}></div>
                  </div>` : `
                  <div class="na_group na_lv${s.level} ${isOpen ? 'na_g_open' : ''} ${off ? 'na_off' : ''} ${parentOff ? 'na_off_parent' : ''}">
                    <div class="na_group_head">
                      <span class="na_group_chev">${svgA(isOpen ? ICO_A.down : ICO_A.right, 14, 2.4)}</span>
                      <div class="na_head_main">
                        <span class="na_group_title">${highlight(groupLabel(s.title), q)}</span>
                        <span class="na_group_meta"></span>
                      </div>
                      <div class="na_head_ctrl">
                        ${s.note ? `<button type="button" class="na_icon na_icon_sm na_group_edit" title="머리글 편집">${svgA(ICO_A.pen, 14)}</button>` : ''}
                        ${isState ? '' : `<button type="button" class="na_icon na_icon_sm na_group_merge" title="이 묶음에서 섹션 합치기" aria-label="이 묶음에서 섹션 합치기">${svgA('M12 3v6M9 6l3 3 3-3M12 21v-6M9 18l3-3 3 3M5 12h14', 14)}</button><button type="button" class="na_icon na_icon_sm na_group_digest" title="이 묶음에서 다이제스트 만들기" aria-label="다이제스트">${svgA(ICO_A.compress, 14)}</button><button type="button" class="na_icon na_icon_sm na_group_retitle" title="이 묶음 제목 다시 짓기" aria-label="이 묶음 제목 다시 짓기">${svgA('M6 4v16M18 4v16M6 12h12', 14)}</button>`}
                        ${pinBtn(pinned.has(key), '이 묶음을')}
                        ${sw(!off, off ? '이 묶음 주입 켜기' : '이 묶음 통째로 주입에서 빼기')}
                      </div>
                    </div>
                    <div class="na_group_bar"><i></i></div>
                    ${s.note ? `<div class="na_group_note">${q ? highlight(s.note, q) : s.note.split('\n').map(mdInline).join('<br>')}</div>` : ''}
                    <div class="na_card_body" hidden></div>
                    <div class="na_group_items" ${isOpen ? '' : 'hidden'}></div>
                  </div>`);
                if (selecting) $g.find('> .na_group_head').prepend('<input type="checkbox" class="na_sel_cb na_sel_gcb" tabindex="-1" aria-label="이 묶음 모두 고르기">');
                $g.find('> .na_group_head').on('click', e => {
                    if (selecting) {
                        if ($(e.target).closest('.na_sw, .na_icon').length) return;
                        // every card under this heading, down to the next heading of the same level
                        const kids = [];
                        for (let j = idx + 1; j < sections.length && sections[j].level > s.level; j++) if (!sections[j].group) kids.push(sectionKey(sections[j]));
                        const all = kids.length && kids.every(k => selected.has(k));
                        kids.forEach(k => (all ? selected.delete(k) : selected.add(k)));
                        render(true); return syncSel();
                    }
                    if (q) return;
                    const set = collapsedSet();
                    set.has(key) ? set.delete(key) : set.add(key);
                    setCollapsed(set);
                    render();
                });
                $g.find('> .na_group_head .na_sw').on('click', e => { e.stopPropagation(); setMuted(key, !off); });
                $g.find('> .na_group_head .na_group_retitle').on('click', e => { e.stopPropagation(); openRetitle(s); });
                $g.find('> .na_group_head .na_group_merge').on('click', e => { e.stopPropagation(); openMerge(s); });
                $g.find('> .na_group_head .na_group_digest').on('click', async e => { e.stopPropagation(); await openDigest(s); render(true); });
                $g.find('> .na_group_head .na_pin').on('click', e => { e.stopPropagation(); setPinned(key, !pinned.has(key)); });
                $g.find('> .na_group_head .na_group_edit').on('click', e => {
                    e.stopPropagation();
                    $g.find('> .na_group_note').prop('hidden', true);
                    editSection($g, s);
                });
                $g[0].dataset.key = key;
                $parent.append($g);
                const g = { level: s.level, title: s.title, state: isState, $items: $g.children('.na_group_items'), $el: $g, off: off || parentOff, tok: [] };
                groupStack.push(g);
                allGroups.push(g);
                return;
            }
            if (q && !count) return;
            if (filter !== 'all' && !stateOf(s)[filter]) return;
            shown++;
            const isOpen = !!q || openCards.has(sectionKey(s));
            const key = sectionKey(s);
            const rm = s.title.match(RANGE_HEAD);
            const rangeTxt = rm ? (s.title.match(/^(?:\S{1,12}\s)?#\d+\s*[–—~-]\s*#?\d+/) || [''])[0] : '';
            const rest = rm ? rm[5].replace(/^\s*[—–-]\s*/, '') : s.title;
            const paren = (rest.match(/\(([^()]*)\)\s*(?:\[[^\]]*\])?\s*$/) || [])[1] || '';
            const name = rest.replace(/\s*\([^()]*\)\s*(\[[^\]]*\])?\s*$/, '').replace(/\s*\[WI:[^\]]*\]\s*$/, '').trim() || rest;
            const fade = lastBuild.faded?.get(key);
            const isWait = waiting.has(key), isPin = pinned.has(key), hasKeys = !!links[key]?.length;
            const dot = off || parentOff ? 'off' : isPin ? 'pin' : hasKeys && isWait ? 'key' : fade || 'long';
            const tags = [
                fade && !off ? `<span class="na_tag fade" title="자동 축약">${fade === 'line' ? '요점' : '짧게'}</span>` : '',
                hasKeys && !off ? `<span class="na_tag key" title="${isWait ? '키워드 대기' : '키워드 켜짐'}: ${esc(links[key].join(', '))}">키워드</span>` : '',
                isPin ? '<span class="na_tag pin">고정</span>' : '',
                digested.has(key) && !off ? '<span class="na_tag dig" role="button" title="다이제스트로 들어가요 · 눌러서 보기">다이제스트</span>' : '',
                count ? `<span class="na_tag hit">${count}건</span>` : '',
            ].join('');
            // list card: the section label ("PLOT:") on the first line is drawn as a small caption over the preview
            const lcLabel = tl ? '' : ((body.replace(/^#{1,2} [^\n]*\n?/, '').trim().split('\n')[0] || '').trim().match(/^([A-Z][A-Z /&'’-]{1,30}):$/) || [])[1] || '';
            const status = off || parentOff ? '꺼 둠' : digested.has(key) ? '다이제스트로 들어감' : isPin ? '고정' : hasKeys ? (isWait ? `키워드 대기 (${esc(links[key][0])})` : '키워드 켜짐') : fade === 'line' ? '요점' : fade === 'short' ? '짧게' : '원문';
            const $card = $(tl ? `
              <div class="na_card ${off ? 'na_off' : ''} ${parentOff ? 'na_off_parent' : ''} ${isWait && !off ? 'na_waiting' : ''}" data-start="${s.start}" ${rm ? `data-a="${Math.min(+rm[2], +rm[4])}" data-b="${Math.max(+rm[2], +rm[4])}" data-p="${esc(rm[1] || '')}"` : ''}>
                <div class="na_rail" aria-hidden="true">${rm ? `<span>#${rm[2]}</span><span>#${rm[4]}</span>` : ''}</div>
                <i class="na_dot st-${dot}" aria-hidden="true"></i>
                <div class="na_tlb_box">
                  <div class="na_card_head">
                    <div class="na_head_main">
                      <span class="na_card_title" title="${esc(s.title)}">${highlight(name, q)}</span>
                      <span class="na_tlb_meta"><span class="na_tok">${fmt(body.length)}자</span> · ${status}${count ? ` · ${count}건` : ''}</span>
                    </div>
                    ${sw(!off, off ? '주입 켜기' : '이 섹션만 주입에서 빼기 (본문은 그대로)')}
                  </div>
                  <div class="na_card_body" ${isOpen ? '' : 'hidden'}>
                    <div class="na_tlb_chips">
                      <span class="na_tlb_chip"><span class="na_tok">${fmt(body.length)}자</span></span>
                      ${fade && !off ? `<span class="na_tlb_chip fade">${fade === 'line' ? '요점으로' : '짧게'} 들어감</span>` : ''}
                      ${hasKeys && !off ? `<span class="na_tlb_chip key" title="${esc(links[key].join(', '))}">${isWait ? '키워드 대기' : '키워드 켜짐'}</span>` : ''}
                      ${isPin ? '<span class="na_tlb_chip pin">고정</span>' : ''}
                      ${paren ? `<span class="na_tlb_chip">${esc(paren)}</span>` : ''}
                      ${refChips(key, true)}
                    </div>
                    <div class="na_card_text na_tlb_text" title="눌러서 전체 보기">${highlight(tlPreview(body), q) || '<span class="na_dim">(비어 있음)</span>'}</div>
                    <div class="na_card_text na_tlb_full" hidden>${highlight(body.replace(/^#{1,2} [^\n]*\n?/, '').trim(), q)}</div>
                    <div class="na_tlb_tools">
                      <button type="button" class="na_edit"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>편집</button>
                      <button type="button" class="na_keys ${hasKeys ? 'active' : ''}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 7a4 4 0 1 1-3.9 5H3v4M7 12v3"/></svg>키워드</button>
                      ${RANGE_HEAD.test(s.title) ? `<button type="button" class="na_layers_btn ${layersOf(m)[key] ? 'active' : ''}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l9 5-9 5-9-5zM3 12l9 5 9-5"/></svg>버전</button>` : ''}
                      ${RANGE_HEAD.test(s.title) ? `<button type="button" class="na_fix_btn">${svgA(ICO_A.chat, 16)}고치기</button>` : ''}
                      <button type="button" class="na_tlb_more2"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>더 보기</button>
                    </div>
                    <div class="na_card_actions na_tlb_extra" hidden>
                      <button type="button" class="na_icon na_up" title="위로" aria-label="위로"><i class="fa-solid fa-arrow-up"></i></button>
                      <button type="button" class="na_icon na_down" title="아래로" aria-label="아래로"><i class="fa-solid fa-arrow-down"></i></button>
                      <button type="button" class="na_icon na_ins" title="아래에 새 섹션" aria-label="아래에 새 섹션"><i class="fa-solid fa-plus"></i></button>
                      
                      <button type="button" class="na_icon na_pin_t ${isPin ? 'active' : ''}" title="${isPin ? '고정 풀기' : '자동 축약에서도 늘 원문으로 고정'}" aria-label="고정"><i class="fa-solid fa-thumbtack"></i></button>
                      <button type="button" class="na_icon na_del na_danger" title="섹션 삭제" aria-label="섹션 삭제"><i class="fa-solid fa-trash-can"></i></button>
                      <span class="na_spacer"></span>
                      ${srcButton(m, s.title, 'icon')}
                    </div>
                  </div>
                </div>
              </div>` : `
              <div class="na_card ${rm ? '' : 'na_norange'} ${off ? 'na_off' : ''} ${parentOff ? 'na_off_parent' : ''} ${isWait && !off ? 'na_waiting' : ''}" data-start="${s.start}">
                <div class="na_rail" aria-hidden="true">${rm ? `<span>${esc(rm[1] ? `${rm[1]} ` : '')}#${rm[2]}</span><span>#${rm[4]}</span>` : ''}</div>
                <i class="na_dot st-${dot}" aria-hidden="true"></i>
                <div class="na_card_head">
                  <div class="na_head_main">
                    ${rm ? `<span class="na_card_range">${rangeTxt ? `<span class="na_cr_range">${esc(rangeTxt)}</span>` : ''}${paren ? `<span class="na_cr_paren">${esc(paren)}</span>` : ''}<span class="na_cr_tok"> · <span class="na_tokm"></span></span></span>` : ''}
                    <span class="na_card_title" title="${esc(s.title)}">${highlight(name, q)}</span>
                    ${rm ? '' : `<span class="na_card_sub">${groupStack.length ? (paren ? `${esc(paren)} · ` : '') : '머리말 · '}<span class="na_tokm"></span></span>`}
                  </div>
                  <span class="na_card_tags">${tags}</span>
                  <span class="na_tok"></span>
                  ${sw(!off, off ? '주입 켜기' : '이 섹션만 주입에서 빼기 (본문은 그대로)')}
                </div>
                <div class="na_card_body" ${isOpen ? '' : 'hidden'}>
                  <div class="na_card_text na_lc_prev" title="눌러서 전체 보기" ${q ? 'hidden' : ''}>${lcLabel ? `<span class="na_lbl">${esc(lcLabel)}</span>` : ''}<span class="na_lc_txt">${tlPreview(body) ? highlight(tlPreview(body), q) : '<span class="na_dim">(비어 있음)</span>'}</span></div>
                  <div class="na_card_text na_lc_full" ${q ? '' : 'hidden'}>${highlight(body.replace(/^#{1,2} [^\n]*\n?/, '').trim(), q) || '<span class="na_dim">(비어 있음)</span>'}</div>
                  ${refChips(key)}
                  <div class="na_card_actions">
                    <button type="button" class="na_icon na_up" title="위로" aria-label="위로">${svgA(ICO_A.up, 17)}</button>
                    <button type="button" class="na_icon na_down" title="아래로" aria-label="아래로">${svgA(ICO_A.dn, 17)}</button>
                    <button type="button" class="na_icon na_ins" title="아래에 새 섹션" aria-label="아래에 새 섹션">${svgA(ICO_A.plus, 17)}</button>
                    
                    <button type="button" class="na_icon na_keys ${hasKeys ? 'active' : ''}" title="키워드 연동" aria-label="키워드 연동">${svgA(ICO_A.key, 17)}</button>
                    ${RANGE_HEAD.test(s.title) ? `<button type="button" class="na_icon na_layers_btn ${layersOf(m)[key] ? 'active' : ''}" title="짧은 버전 · 요점 (자동 축약)" aria-label="짧은 버전">${svgA(ICO_A.layers, 17)}</button>` : ''}
                    <button type="button" class="na_icon na_edit" title="편집" aria-label="편집">${svgA(ICO_A.pen, 17)}</button>
                    ${RANGE_HEAD.test(s.title) ? `<button type="button" class="na_icon na_fix_btn" title="AI 기능 모델에게 고쳐 달라고 하기" aria-label="고쳐 달라고 하기">${svgA(ICO_A.chat, 17)}</button>` : ''}
                    <button type="button" class="na_icon na_del na_danger" title="섹션 삭제" aria-label="섹션 삭제">${svgA(ICO_A.trash, 17)}</button>
                    <span class="na_spacer"></span>
                    <button type="button" class="na_icon na_pin_t ${isPin ? 'active' : ''}" title="${isPin ? '고정 풀기' : '자동 축약에서도 늘 원문으로 고정'}" aria-label="고정">${svgA(ICO_A.pin, 17)}</button>
                    ${srcButton(m, s.title, 'icon')}
                  </div>
                </div>
              </div>`);
            if (selecting) {
                $card.addClass('na_selcard').toggleClass('na_sel_on', selected.has(key));
                $card.find('.na_card_head').first().prepend(`<input type="checkbox" class="na_sel_cb" tabindex="-1" ${selected.has(key) ? 'checked' : ''} aria-label="고르기">`);
            }
            $card.find('.na_card_head').first()
                .on('pointerdown', e => holdStart(e, key)).on('pointermove', holdMove).on('pointerup pointercancel', holdEnd)
                .on('contextmenu', e => { if (holdTimer || holdSwallow) e.preventDefault(); });
            $card.find('.na_card_head').on('click', e => {
                // the click that ends a hold that started 고르기 is not a pick
                if (holdSwallow) { holdSwallow = false; return; }
                if (selecting) {
                    if ($(e.target).closest('.na_sw').length) return;
                    selected.has(key) ? selected.delete(key) : selected.add(key);
                    $card.toggleClass('na_sel_on', selected.has(key)).find('.na_sel_cb').first().prop('checked', selected.has(key));
                    return syncSel();
                }
                const $b = $card.find('.na_card_body').first();
                $card.toggleClass('open', !!$b.prop('hidden'));
                const willOpen = $b.prop('hidden');
                $b.prop('hidden', !willOpen);
                willOpen ? openCards.add(sectionKey(s)) : openCards.delete(sectionKey(s));
            });
            $card.find('.na_card_head .na_sw').on('click', e => { e.stopPropagation(); setMuted(sectionKey(s), !off); });
            $card.find('.na_pin_t').on('click', () => setPinned(key, !pinned.has(key)));
            if (isOpen) $card.addClass('open');
            $card.find('.na_edit').on('click', e => { e.stopPropagation(); editSection($card, s); });
            $card.find('.na_tlb_more2').on('click', function () { const $x = $card.find('.na_tlb_extra'); $x.prop('hidden', !$x.prop('hidden')); $(this).toggleClass('active', !$x.prop('hidden')); });
            $card.find('.na_lc_prev, .na_lc_full').on('click', () => { if (getSelection()?.toString()) return; const $p = $card.find('.na_lc_prev'), $f = $card.find('.na_lc_full'); const full = $f.prop('hidden'); $f.prop('hidden', !full); $p.prop('hidden', full); });
            $card.find('.na_tlb_text, .na_tlb_full').on('click', () => { const $p = $card.find('.na_tlb_text'), $f = $card.find('.na_tlb_full'); const full = $f.prop('hidden'); $f.prop('hidden', !full); $p.prop('hidden', full); });
            $card.find('.na_up').on('click', () => move(s, -1));
            $card.find('.na_down').on('click', () => move(s, 1));
            $card.find('.na_ins').on('click', () => insertAfter(s));
            $card.find('.na_keys').on('click', async () => {
                const keys = await openKeywords(s, body, links[sectionKey(s)] || []);
                if (keys) await setLinked(sectionKey(s), keys);
            });
            $card.find('.na_layers_btn').on('click', () => openLayers(s));
            $card.find('.na_fix_btn').on('click', e => { e.stopPropagation(); openSectionFix(s); });
            $card.find('.na_tag.dig').on('click', async e => { e.stopPropagation(); await openDigest(); render(true); });
            $card.find('.na_del').on('click', () => remove(s));
            $parent.append($card);
            if (s.start === pendingEdit) editTarget = [$card, s];
            const job = cachedTokens(body).then(n => {
                if (myId !== renderId) return;
                $card.find('.na_tok').text(tl ? `${shortNum(n)} 토큰` : shortNum(n)).attr('title', tl ? `${fmt(body.length)}자` : `${fmt(n)} 토큰 · ${fmt(body.length)}자`);
                $card.find('.na_tokm').text(`${shortNum(n)} 토큰`);
                return n;
            });
            groupStack.forEach(g => g.tok.push(job));
            allJobs.push(job);
        });
        // group badges: card count, then card count · token sum
        allGroups.forEach(g => {
            const n = g.$el.find('.na_card').length;
            // timeline: "#0 – #590 · 섹션 24 · 9,340 토큰", STATE: "Y2 #604 기준 · 섹션 6 · …"
            let lead = g.lead || '';
            if (tl) {
                const rs = g.$el.find('.na_card[data-a]').toArray();
                const sm = g.state && g.title.match(/((?:\S{1,12}\s)?#\d+)/);
                if (sm) lead = `${sm[1]} 기준 · `;
                else if (rs.length) lead = `#${Math.min(...rs.map(e => +e.dataset.a))} – #${Math.max(...rs.map(e => +e.dataset.b))} · `;
            }
            const unit = g.month ? '개' : '';
            const $meta = g.$el.find('> .na_group_head .na_group_meta, > .na_month_head .na_group_meta').text(`${lead}섹션 ${n}${unit}`);
            if ((q || filter !== 'all') && !n && !(q && g.$el.find('> .na_group_head mark, > .na_group_note mark').length)) { g.$el.remove(); return; }
            Promise.all(g.tok).then(ns => {
                const sum = ns.reduce((x, y) => x + (y || 0), 0);
                if (myId === renderId) $meta.text(`${lead}섹션 ${n}${unit} · ${(tl && sum < 10000) || g.month ? fmt(sum) : shortNum(sum)} 토큰`);
                // list mode: a thin bar under the group head, its share of all tokens
                if (!tl) Promise.all(allJobs).then(all => {
                    const total = all.reduce((x, y) => x + (y || 0), 0);
                    if (myId !== renderId || !total) return;
                    const pct = Math.round(sum / total * 100);
                    g.$el.find('> .na_group_bar').attr('title', `전체 토큰의 ${pct}%`).children('i').css('width', `${pct}%`);
                });
            });
        });
        $info.html(q
            ? `"${esc(q)}" — 섹션 ${shown}개에서 ${hits}건`
            : filter !== 'all' ? `${fname[filter]} 섹션 ${shown}개` : '');
        if (!sections.length) $list.html('<div class="na_empty">아카이브가 비어 있어요.<br>원문 편집에 붙여넣거나 도구 탭에서 불러오세요.</div>');
        $list.find('.na_group').each((_, el) => {
            const box = el.querySelector(':scope > .na_group_items');
            if (box && keepScroll.has(el.dataset.key)) box.scrollTop = keepScroll.get(el.dataset.key);
        });
        if (editTarget) { pendingEdit = -1; editSection(...editTarget); editTarget[0][0].scrollIntoView({ block: 'center' }); }
    }

    function focus(start) {
        const s = parseSections(getMeta().text).find(x => x.start === start);
        if (!s) return;
        $search.val('');
        filter = 'all';
        openCards.add(sectionKey(s));
        // open the groups on the way so the card is visible; other folded groups stay folded
        const set = collapsedSet();
        const stack = [];
        for (const x of parseSections(getMeta().text)) {
            if (x.start > start) break;
            while (stack.length && stack[stack.length - 1].level >= x.level) stack.pop();
            if (x.group) stack.push(x);
        }
        if (stack.some(g => set.delete(sectionKey(g)))) setCollapsed(set);
        // and its month, when the list is folded by month
        const all = parseSections(getMeta().text), f = monthFolders(all).get(all.findIndex(x => x.start === start));
        if (f && !monthOpen()[f.id]) { const mm = getMeta(); mm.monthOpen = { ...monthOpen(), [f.id]: true }; saveMeta(); }
        render();
        const el = $list.find(`.na_card[data-start="${start}"]`)[0];
        if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('na_flash'); setTimeout(() => el.classList.remove('na_flash'), 1400); }
    }

    let t;
    $search.on('input', () => { clearTimeout(t); t = setTimeout(render, 200); });
    render();
    return { render, focus };
}
