// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// 캐릭터 휴대폰 · 앱 화면: every app, drawn at 390 × 844 like the home.

import { annivsOf, datedRows } from './anniv.js';
import { ctx, phoneMeta } from './core.js';
import { profileChoices, phoneDataInfo } from './phoneprofile.js';
import { faceHtml, nameKey, nameRe, peopleData, peopleList, personLine } from './people.js';
import { autopic, autopicPeople, drafting, drawing, looksOf, writing } from './phoneai.js';
import { bigClock, byStory, mailAnswered, clockOf, COUNTRIES, fmtDate, fmtTime, fullDate, gapDays, hasKo, koOn, lastTime, listTime, localeOf, loreOff, MOODS, pad, parts, phoneLore, REMAKE, rowDay, savedName, dateOrderOf, placeInfo, screenHolderLabel, screenHolderChoices } from './phonedata.js';
import { threadNew } from './phonehome.js';
import { screenView } from './phonescreen.js';
import { BUSY, pinLayer, STAY, stripSvg, townKinds, townPlace, townSvg } from './phonemapart.js';
import { HINT, PLACE } from './phonemapcity.js';
import { localName, placeHoods } from './phonemapfind.js';
import { flagSvg } from './phoneflags.js';
import { recentTrackers } from './scenes.js';
import { sectionKey } from './sections.js';
import { glossaryEntries } from './translate.js';
import { esc } from './util.js';
import { P } from './phoneapi.js';

// ---- drawing
const ICO = {
    msg: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/>',
    call: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    photo: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    note: '<path d="M5 3h10l4 4v14H5z"/><path d="M9 11h6M9 15h6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    map: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    sig: '<path d="M4 18h2v-3H4zM9 18h2v-6H9zM14 18h2V9h-2zM19 18h2V6h-2z" fill="currentColor" stroke="none"/>',
    bat: '<rect x="2" y="7" width="18" height="10" rx="2.5"/><rect x="4" y="9" width="11" height="6" rx="1" fill="currentColor" stroke="none"/><path d="M22 10v4"/>',
    out: '<path d="M7 17L17 7M9 7h8v8"/>', in: '<path d="M17 7L7 17M15 17H7V9"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    heart: '<path d="M12 20.5s-7.8-4.7-9.7-9.5C1 7.6 3.2 4.5 6.6 4.5c2.2 0 3.8 1.2 5.4 3.1 1.6-1.9 3.2-3.1 5.4-3.1 3.4 0 5.6 3.1 4.3 6.5-1.9 4.8-9.7 9.5-9.7 9.5z"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    right: '<path d="M9 6l6 6-6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', plus: '<path d="M12 5v14M5 12h14"/>',
    redo: '<path d="M21 4v6h-6"/><path d="M20.5 10A8.5 8.5 0 1 0 19 16.5"/>',
};
export const ic = (k, s = 18, w = 2) => `<svg class="na_ph_i" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>`;
export const APPS = { screen: '스크린타임', msg: '메시지', call: '전화', photo: '사진', note: '메모', search: '검색', cal: '캘린더', map: '지도', sns: 'SNS', mail: '메일', diary: '일기', set: '설정', cam: '카메라', bank: '은행', wallet: '지갑', shop: '쇼핑', voice: '음성 메모', invest: '투자', clock: '시계', health: '건강', files: '파일', weather: '날씨', delivery: '배달', money: '은행 · 지갑 · 쇼핑', life: '시계 · 건강 · 파일 · 날씨' };
export function statusBar(p, now) {
    return `<div class="na_ph_sb"><span>${esc(fmtTime(p, now) || '')}</span><i>${ic('sig', 15)}${ic('bat', 20, 1.6)}</i></div>`;
}

const empty = t => `<div class="na_ph_empty">${esc(t)}</div>`;

export const busyHtml = '<i class="fa-solid fa-spinner fa-spin"></i>';
const drawBtn = (p, k, cls = '') => { const busy = drawing.has(`${nameKey(p.owner)}:${k}`); return `<button type="button" class="na_ph_draw ${cls}" data-k="${k}" ${busy ? 'disabled' : ''}>${busy ? `${busyHtml} 그리는 중` : p.photos[k].img ? '다시 그리기' : '그리기'}</button>`; };
// 외모: a sheet over the album with everyone's looks for drawing (every chat). AutoPic's registered looks come first
export function looksSheet(m) {
    const looks = looksOf(), ap = autopic() ? autopicPeople() : [];
    const rows = peopleList(m).map(n => {
        const reg = ap.find(x => nameKey(x.name) === nameKey(n));
        return `
          <div class="na_ph_lrow">${faceHtml(n, 40)}<div>
            <b>${esc(n)}</b>${reg ? '<span class="na_ph_apbadge">오토픽 외모 사용</span>' : ''}
            ${reg ? `<div class="na_ph_lta off">${esc(reg.prompt || '(오토픽에 외모 없음)')}</div><small>오토픽에 등록된 외모가 먼저 들어가요</small>`
                : `<textarea class="na_ph_lta" data-n="${esc(n)}" rows="2" spellcheck="false" placeholder="외모 태그 (머리 · 눈 · 피부 · 체형 · 키)">${esc(looks[nameKey(n)] || '')}</textarea>`}
          </div></div>`;
    }).join('');
    return `
      <div class="na_ph_shade na_ph_lclose"></div>
      <div class="na_ph_sheet">
        <div class="na_ph_grab"></div>
        <div class="na_ph_sheethead"><b>인물 외모<small>사진 그릴 때 들어가요 · 모든 채팅</small></b><button type="button" class="na_ph_lclose na_ph_done">완료</button></div>
        <div class="na_ph_lrows">${rows || empty('인물이 없어요')}</div>
      </div>`;
}

// an anniversary is on a phone only if its owner is in the section it comes from (the chat keeps one list for everyone)
const annivMine = (m, r, owner) => !owner || nameRe(owner).test(m.text.slice(r.s.start, r.s.end));
export function annivToday(m, now, owner) {
    const day = String(now).slice(0, 5);
    const rows = datedRows(m);
    for (const a of annivsOf(m)) {
        const r = rows.find(x => sectionKey(x.s) === a.key);
        if (r && rowDay(r) === day && annivMine(m, r, owner)) return a.name;
    }
    return '';
}
// ---- SNS · 메일 · 일기 · 설정 · 카메라: drawn like the real apps (the approved boards), at 390 × 844 and scaled like the home
export const AX = {
    back: 'M15 5l-7 7 7 7', heart: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z', cmt: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z',
    send: 'M22 3L11 13M22 3l-7 18-4-8-8-4z', save: 'M6 3h12v18l-6-4-6 4z', grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z', tag: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
    plus: 'M12 5v14M5 12h14', menu: 'M4 7h16M4 12h16M4 17h16', home: 'M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
    reels: 'M4 4h16v16H4zM4 9h16M9 4l3 5M15 4l3 5', photo: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 16l5-5 4 4 3-3 6 6M15 9h.01',
    compose: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', filter: 'M4 6h16M7 12h10M10 18h4', trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3', folder: 'M3 6h6l2 2h10v11H3z',
    reply: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 6 6v3', more: 'M5 12h.01M12 12h.01M19 12h.01', chev: 'M9 6l6 6-6 6', cal: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M9 3v4M15 3v4',
    pen: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18',
    palette: 'M12 3a9 9 0 0 0 0 18c1 0 1.5-.6 1.5-1.4 0-.9-.7-1.3-.7-2.1 0-.8.6-1.5 1.5-1.5H17a4 4 0 0 0 4-4c0-5-4-9-9-9zM7.5 11h.01M10 7h.01M14.5 7h.01',
    lang: 'M4 6h9M8.5 4v2M6 6c0 4 3 7 6 8M11 6c0 3-3 7-7 8M14 20l4-9 4 9M15.5 17h5', user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21a8 8 0 0 1 16 0',
    info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01', tabs: 'M4 7h12v13H4zM8 3h12v13', dl: 'M12 4v11M7 10l5 5 5-5M5 20h14', again: 'M21 4v6h-6M20.5 10A8.5 8.5 0 1 0 19 16.5', in: 'M17 7L7 17M15 17H7V9', out: 'M7 17L17 7M9 7h8v8', missed: 'M4 7l6 6 4-4 6 6', x: 'M6 6l12 12M18 6L6 18',
    star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
    keypad: 'M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z', voice: 'M5 10v4M9 7v10M13 4v16M17 8v8M21 11v2',
    call: 'M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a2 2 0 0 1-2 2A17 17 0 0 1 4 5a2 2 0 0 1 2-2z', video: 'M3 7h12v10H3zM15 10l6-3v10l-6-3', mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
    lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3', check: 'M5 12.5l4.5 4.5L19 7.5', pin: 'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', pinout: 'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z', book: 'M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3M9 7h6', redo: 'M20 12a8 8 0 1 1-2.3-5.7L20 8.5M20 3.5v5h-5', share: 'M12 3v12M7 8l5-5 5 5M5 14v6h14v-6', bolt: 'M13 2L4 14h7l-1 8 9-12h-7z', flip: 'M20 12a8 8 0 0 1-14 5M4 12a8 8 0 0 1 14-5M18 3v4h-4M6 21v-4h4', down: 'M6 9l6 6 6-6',
};
// pindot: the pin with a small filled dot inside (a ring that small reads as a dash)
const AX_DOT = { pindot: ['pinout', 12, 10, 2.1] };
export const ax = (k, z = 22, c = 'currentColor', w = 2, f = 'none') => { const d = AX_DOT[k]; return `<svg aria-hidden="true" width="${z}" height="${z}" viewBox="0 0 24 24" fill="${f}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"><path d="${AX[d ? d[0] : k]}"/>${d ? `<circle cx="${d[1]}" cy="${d[2]}" r="${d[3]}" fill="${c}" stroke="none"/>` : ''}</svg>`; };
export const axBar = (p, now, c = '#111') => `
  <div class="ax_sb" style="color: ${c}"><span class="cg_num">${esc(bigClock(p, now) || '')}</span><span class="ax_sbi">
    <svg aria-hidden="true" width="18" height="12" viewBox="0 0 18 12" fill="${c}"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>
    <svg aria-hidden="true" width="16" height="12" viewBox="0 0 16 12" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round"><path d="M1.5 4.2a9.5 9.5 0 0 1 13 0"/><path d="M4 7a6 6 0 0 1 8 0"/><circle cx="8" cy="10" r="1" fill="${c}" stroke="none"/></svg>
    <svg aria-hidden="true" width="27" height="13" viewBox="0 0 27 13" fill="none"><rect x="0.5" y="0.5" width="23" height="12" rx="3.8" stroke="${c}" stroke-opacity="0.4"/><rect x="2.5" y="2.5" width="16" height="8" rx="2" fill="${c}"/></svg>
  </span></div>`;
export const axInd = (c = '#111') => `<button type="button" class="ax_ind" data-go="home" aria-label="홈"><span style="background: ${c}"></span></button>`;
export const axKo = (t, k) => `${esc(t)}${k && koOn() ? `<span class="ax_ko">${esc(k)}</span>` : ''}`;
// a photo's colours, from its mood (or, for a post, from its words)
const AX_MOOD = { warm: '#f0b38a, #c66a6f', cool: '#9fbadb, #5f7fa8', green: '#b9d4b0, #6f9a76', pink: '#f2bfcd, #cf7f98', dark: '#6d6478, #2f2a38', bright: '#f6dd8f, #e5a85a' };
const moodOf = s => MOODS[[...String(s)].reduce((h, ch) => (h * 31 + ch.codePointAt(0)) % 9973, 7) % MOODS.length];
const axFace = (n, z) => `<span class="ax_face" style="width: ${z}px; height: ${z}px">${faceHtml(n, z)}</span>`;

export function snsScreen(p, now) {
    const pr = p.profile || {}, posts = (p.posts || []).map((x, k) => [x, k]).reverse();
    const n = v => (Number(v) || 0).toLocaleString(localeOf(p));
    return `${axBar(p, now)}
      <div class="ax_igtop"><button type="button" class="ax_back ax_igback" data-go="home" aria-label="홈으로">${ax('back', 26, '#111', 2.2)}</button><b>${esc(pr.handle || p.owner)} ${ax('down', 18, '#111', 2.4)}</b><span class="ax_sp"></span><span>${ax('plus', 24, '#111')}${ax('menu', 24, '#111')}</span></div>
      <div class="ax_scroll">
        <div class="ax_igprof"><span class="ax_ring">${axFace(p.owner, 82)}</span><span class="ax_stats"><span><b>${posts.length}</b>게시물</span><span><b>${n(pr.followers)}</b>팔로워</span><span><b>${n(pr.following)}</b>팔로잉</span></span></div>
        <div class="ax_igname"><b>${esc(p.owner)}</b>${pr.bio ? `<br>${axKo(pr.bio, pr.ko)}` : ''}</div>
        <div class="ax_igbtns"><span>프로필 편집</span><span>프로필 공유</span></div>
        <div class="ax_igtabs"><span class="on">${ax('grid', 22)}</span><span>${ax('tag', 22)}</span></div>
        <div class="ax_grid3">${posts.length ? posts.map(([x, k]) => x.photo
            ? x.img ? `<button type="button" class="ax_tile ax_tileimg" data-go="snspost" data-i="${k}"><img src="${esc(x.img)}" alt="" loading="lazy"></button>`
                : `<button type="button" class="ax_tile" data-go="snspost" data-i="${k}" style="--axbg: linear-gradient(160deg, ${AX_MOOD[moodOf(x.photo)]})">${ax('photo', 26, '#fff', 1.6)}<span class="ax_tcap">${esc(x.photo)}</span></button>`
            : `<button type="button" class="ax_tile ax_ttext" data-go="snspost" data-i="${k}">${axKo(x.text, x.ko)}</button>`).join('') : ''}</div>
        ${posts.length ? '' : '<div class="ax_empty">게시물이 없어요</div>'}
      </div>
      <div class="ax_ignav">${ax('home', 26, '#111')}${ax('search', 26, '#111')}${ax('plus', 26, '#111')}${ax('reels', 26, '#111', 1.8)}<span class="ax_navme">${axFace(p.owner, 28)}</span></div>
      ${axInd()}`;
}
// a post's photo: before it is drawn, its words and 그리기; after, only the picture (a long press shows the tags)
function postPic(p, x, k) {
    const busy = drawing.has(`${nameKey(p.owner)}:post${k}`);
    if (x.img) return `<div class="ax_postpic has na_ph_press" data-src="post" data-k="${k}"><img src="${esc(x.img)}" alt="" draggable="false">${busy ? `<span class="ax_postbusy">${busyHtml} 그리는 중</span>` : ''}</div>`;
    return `<div class="ax_postpic" style="background: linear-gradient(160deg, ${AX_MOOD[moodOf(x.photo)]})">${ax('photo', 56, '#fff', 1.3)}<div class="ax_alt">${axKo(x.photo, x.pko)}</div><button type="button" class="na_ph_postdraw ax_postdraw" data-k="${k}" ${busy ? 'disabled' : ''}>${busy ? `${busyHtml} 그리는 중` : '그리기'}</button></div>`;
}
export function snsPost(p, now, k) {
    const x = (p.posts || [])[k], pr = p.profile || {};
    if (!x) return snsScreen(p, now);
    return `${axBar(p, now)}
      <div class="ax_igtop ax_center"><button type="button" class="ax_back" data-go="sns" aria-label="뒤로">${ax('back', 26, '#111', 2.2)}</button><b>게시물</b><span class="ax_sp"></span></div>
      <div class="ax_scroll">
        <div class="ax_posth"><span class="ax_ring ax_ring_s">${axFace(p.owner, 30)}</span><div><b>${esc(pr.handle || p.owner)}</b></div><button type="button" class="ax_postmore" data-k="${k}" aria-label="더 보기">${ax('more', 22, '#111', 3)}</button></div>
        ${x.photo ? postPic(p, x, k) : ''}
        <div class="ax_postact">${ax('heart', 26, '#ed4956', 2, '#ed4956')}${ax('cmt', 25, '#111', 1.9)}${ax('send', 24, '#111', 1.9)}<span class="ax_sp"></span>${x.img ? `<button type="button" class="ax_presssave ax_postsave" data-src="post" data-k="${k}" aria-label="사진 저장">${ax('save', 24, '#111', 1.9)}</button>` : ax('save', 24, '#111', 1.9)}</div>
        <div class="ax_postbody"><b>좋아요 ${(Number(x.likes) || 0).toLocaleString(localeOf(p))}개</b></div>
        ${x.text ? `<div class="ax_postbody"><b>${esc(pr.handle || p.owner)}</b> ${axKo(x.text, x.ko)}</div>` : ''}
        ${x.comments.map(c => `<div class="ax_cmt"><b>${esc(savedName(p, c.from))}</b> ${axKo(c.text, c.ko)}</div>`).join('')}
        <div class="ax_postt">${esc(fmtDate(p, x.time))}</div>
      </div>
      <div class="ax_igsheet" hidden><div class="ax_igmenu">
        ${x.img ? `<button type="button" class="ax_igtags" data-k="${k}">${ax('photo', 22, '#111', 1.9)}<span>이미지 태그 보기</span></button><button type="button" class="na_ph_postdraw" data-k="${k}">${ax('redo', 22, '#111', 1.9)}<span>다시 그리기</span></button><button type="button" class="ax_presssave" data-src="post" data-k="${k}">${ax('save', 22, '#111', 1.9)}<span>저장</span></button>` : ''}
        ${delBtn('post', k, 'ax_igrm', `${ax('trash2', 22, '#ed4956', 1.9)}<span>삭제</span>`)}
      </div><button type="button" class="ax_igcancel">취소</button></div>
      ${axInd()}`;
}
// a day tapped in the strip shows only that day; the same day again shows them all
// the filled circle sits on the day picked, else on today
const dayBtn = (go, d, pick, cls, label) => `<button type="button" class="ax_dpick" data-go="${go}"${d === pick ? '' : ` data-i="${d}"`} aria-pressed="${d === pick}"><b class="${cls}">${label}</b></button>`;
export function diaryScreen(p, now, pick = '') {
    const all = (p.diary || []).map((x, k) => [x, k]).reverse(), x0 = parts(now);
    const ds = pick ? all.filter(([y]) => y.date === pick) : all;
    const have = new Set((p.diary || []).map(d => d.date));
    // the week up to the story's today (no weekday names: the story's dates carry no year)
    const days = [];
    const yr = (!p.noYear && Number(P.yearOn(p, phoneMeta()))) || 2001; // the story's year when it has one, so a leap day counts
    if (x0) for (let n = 6; n >= 0; n--) { const d = new Date(yr, x0.mo - 1, x0.d - n); days.push(`${pad(d.getMonth() + 1)}-${pad(d.getDate())}`); }
    return `${axBar(p, now, '#3d3127')}
      <div class="ax_dytop"><button type="button" class="ax_back" data-go="home">${ax('back', 22, '#8a6d4a', 2.4)}</button><button type="button" class="ax_dyfind na_ph_dyfind" aria-label="검색">${ax('search', 22, '#8a6d4a')}</button></div>
      <div class="ax_scroll">
        <div class="ax_dymonth"><b>${x0 ? `${x0.mo}월` : '일기'}</b><span>${pick ? `${esc(fmtDate(p, pick))} · ${ds.length}편` : `${all.length}편`}</span></div>
        ${days.length ? `<div class="ax_strip">${days.map(d => dayBtn('diary', d, pick, `${d === (pick || String(now).slice(0, 5)) ? 'on' : ''} ${have.has(d) ? 'd' : ''}`, Number(d.slice(3)))).join('')}</div>` : ''}
        ${pick && !ds.length ? '<div class="ax_empty">이날 쓴 일기가 없어요</div>' : ds.length ? ds.map(([y, k]) => `
          <button type="button" class="ax_dcard" data-go="diaryone" data-i="${k}"><span class="ax_dd"><b class="cg_num">${esc(String(parts(y.date)?.d || ''))}</b>${esc(`${parts(y.date)?.mo || ''}월`)}</span><span class="ax_dtx"><span class="ax_dh">${esc(y.title || '')}${y.kt && koOn() ? `<small>${esc(y.kt)}</small>` : ''}</span><span class="ax_dp">${esc(y.text.replace(/\s+/g, ' '))}</span></span></button>`).join('') : '<div class="ax_empty">일기가 없어요</div>'}
      </div>
      ${(busy => `<button type="button" class="ax_fab na_ph_write" data-k="diary" aria-label="오늘 일기 쓰기" ${busy ? 'disabled' : ''}>${busy ? `<span class="ax_fabbusy">${busyHtml}</span>` : ax('pen', 24, '#fbf8f2')}</button>`)(writing.has(`${nameKey(p.owner)}:diary`))}
      ${axInd()}`;
}
export function diaryOne(p, now, k) {
    const x = (p.diary || [])[k];
    if (!x) return diaryScreen(p, now);
    return `${axBar(p, now, '#3d3127')}
      <div class="ax_dytop"><button type="button" class="ax_back" data-go="diary">${ax('back', 22, '#8a6d4a', 2.4)}${esc(`${parts(x.date)?.mo || ''}월`)}</button><span class="ax_dyr">${delBtn('diary', k, 'ax_dydel', ax('trash2', 21, '#8a6d4a', 1.9))}${x.ko || x.kt || hasKo(p) ? `<button type="button" class="na_ph_kochip ax_kobtn ${koOn() ? 'on' : ''}">한국어</button>` : ''}</span></div>
      <div class="ax_scroll ax_paper">
        <div class="ax_pdt">${esc(fmtDate(p, x.date))}</div>
        <h3>${esc(x.title || '')}</h3>${x.kt && koOn() ? `<div class="ax_pkt">${esc(x.kt)}</div>` : ''}
        <p>${esc(x.text)}</p>
        ${x.ko && koOn() ? `<div class="ax_pko">${esc(x.ko)}</div>` : ''}
      </div>
      ${axInd()}`;
}
// ---- 메시지 · 전화 · 사진 · 메모 · 검색 · 캘린더 · 메일 · 설정 · 카메라 (v3.118): the boards' layout in the home's flat look —
// each app one colour (메시지 · 전화 blue, the rest their home icon's), round glass buttons, white cards, no gradients
// 지우기: one trash icon, drawn in each app's own colour
Object.assign(AX, { trash2: 'M4 7h16M10 11v6M14 11v6M5.5 7l1 12.2a2 2 0 0 0 2 1.8h7a2 2 0 0 0 2-1.8l1-12.2M9 7V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7' });
// a round button on the top bar, and a red row in a card at the end (the way iOS deletes a contact or an event)
const cbDel = (kind, i, label = '지우기') => `<button type="button" class="ax_cb na_ph_rm" data-kind="${kind}" data-i="${esc(String(i))}" aria-label="${label}">${ax('trash2', 18, 'currentColor', 2.1)}</button>`;
const delRow = (kind, i, label) => `<div class="ax_card ax_delcard"><button type="button" class="na_ph_rm ax_delrow" data-kind="${kind}" data-i="${esc(String(i))}">${label}</button></div>`;
// a list row that slides left to show 삭제 (메시지 · 메일 · 통화)
const swipeRow = (kind, i, row) => `<div class="ax_swp"><button type="button" class="na_ph_rm ax_swdel" data-kind="${kind}" data-i="${esc(String(i))}">${ax('trash2', 21, 'currentColor', 2)}<span>삭제</span></button>${row}</div>`;
const delBtn = (kind, i, cls, inner) => `<button type="button" class="na_ph_rm ${cls}" data-kind="${kind}" data-i="${esc(String(i))}" aria-label="지우기">${inner}</button>`;
export const AXB = { clock: 'clockc', timer: 'clockc', wclock: 'clockc', alarm: 'clockc', health: 'health', hsteps: 'health', hsleep: 'health', hcmp: 'health', hwork: 'health', hheart: 'health', hwater: 'health', hweight: 'health', files: 'files', folder: 'files', file: 'files', weather: 'sky', wcity: 'sky', wlist: 'sky', dlv: 'dlv', delivery: 'dlv', dshop: 'dlv', dcart: 'dlv', dorders: 'dlv', dorder: 'dlv', ditem: 'dlv', dpay: 'dlv', drate: 'dlv', setprofile: 'slate', ivnotes: 'invest', ivschedule: 'invest', ivhistory: 'invest', invest: 'invest', stock: 'invest', ivactivity: 'invest', ivwatch: 'invest', ivstakes: 'invest', ivcash: 'invest', ivprices: 'invest', msg: 'blue', thread: 'blue', call: 'blue', callmiss: 'blue', callwho: 'blue', contacts: 'blue', contact: 'blue', draft: 'blue', groupinfo: 'blue', page: 'sky', tabs: 'sky', marks: 'sky', history: 'sky', bank: 'bank', acct: 'bank', tx: 'bank', fixed: 'bank', banknote: 'bank', banksend: 'bank', stmt: 'bank', txdoc: 'bank', bankmore: 'bank', wallet: 'wallet', card: 'wallet', pass: 'wallet', shop: 'shop', order: 'shop', track: 'shop', voice: 'voice', voiceone: 'voice', photo: 'apri', photoone: 'apri', note: 'butter', noteone: 'butter', search: 'sky', searchone: 'sky', cal: 'brick', calone: 'brick', mail: 'sky', mailone: 'sky', set: 'slate', settheme: 'slate', setdate: 'slate', setscreenholder: 'slate', setplace: 'slate', prep: 'slate', setvoice: 'slate', setvoiceadd: 'slate', setdraft: 'slate', setdraftmodel: 'slate', setlore: 'slate', setwho: 'slate', setremake: 'slate', setsync: 'slate', setsyncpick: 'slate', stime: 'stime', cam: 'apri', map: 'blue', mapq: 'blue', mapc: 'blue' };
export const AXB_C = { clockc: ['#f5a524', '#3a3220'], health: ['#e0405f', '#fbe3e8'], files: ['#2f6fbf', '#dfeaf8'], dlv: ['#1fa8a3', '#d9f4f3'], invest: ['#17695d', '#d9eee5'], blue: ['#2f6bff', '#e1e9ff'], apri: ['#a65a4e', '#f7e3d7'], butter: ['#7f6a22', '#f6edcf'], sky: ['#3f6a9e', '#dde8f4'], brick: ['#a14a42', '#f3dcd9'], slate: ['#454d5a', '#e6e8ec'], bank: ['#2c4a80', '#e2e9f5'], wallet: ['#3d4a66', '#e3e7ef'], shop: ['#2f7d74', '#d9efec'], voice: ['#8a5a2e', '#f2e7d6'], stime: ['#3f8fd8', '#e3f1fd'] };
// people outside the archive get a letter on one of the home icons' colours
const AX_AV = ['#8faed1', '#a699c9', '#d89f98', '#89b892', '#d494a7', '#a2a7af', '#dcc680'];
export const axTint = n => AX_AV[[...String(n)].reduce((h, ch) => (h * 31 + ch.codePointAt(0)) % 9973, 7) % AX_AV.length];
export const axLetter = (n, z) => `<span class="ax_avc" style="width: ${z}px; height: ${z}px; font-size: ${Math.round(z * 0.4)}px; --axfs: ${Math.round(z * 0.4)}px; background: ${axTint(n)}">${esc([...String(n).trim()][0] || '?')}</span>`;
const axAv = (n, z, roster) => (roster.has(nameKey(n)) ? axFace(n, z) : axLetter(n, z));
// 단톡 (p.threads with group: true, members without the owner; with is the room's name). docs/mockups/phone-groupchat: the list as D
// (the room's letter, how many are in it), the room as A (three faces, the name, N명 › to the members, a name over each run)
export const groupOf = (t) => (t?.group ? [...new Set((Array.isArray(t.members) && t.members.length ? t.members : t.messages.filter(x => x.from && x.from !== 'me').map(x => x.from)).filter(Boolean))] : null);
const groupAv = (t, z) => `<span class="ax_gav">${axLetter(t.with, z)}<i class="cg_num">${groupOf(t).length + 1}</i></span>`;
const groupStack = (t, roster) => `<span class="ax_gstk">${groupOf(t).slice(0, 3).map(n => axAv(n, 26, roster)).join('')}</span>`;
export const axFlat = mood => (AX_MOOD[mood] || AX_MOOD.warm).split(', ')[1];
export const axCb = (go, k = 'back') => `<button type="button" class="ax_cb" data-go="${go}" aria-label="${k === 'x' ? '닫기' : '뒤로'}">${ax(k, 18, 'currentColor', 2.3)}</button>`;
export const axKp = p => (hasKo(p) ? `<button type="button" class="na_ph_kochip ax_kp ${koOn() ? 'on' : ''}">가 한국어</button>` : '');
export const axTop = (left, right = '') => `<div class="ax_top">${left}<span class="ax_topr">${right}</span></div>`;
export const axH1 = (t, sub = '') => `<div class="ax_h1"><b>${esc(t)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`;
// 검색: a line to type in (an editable div, as 도시 찾기's: a theme that paints every input can't reach it); the list under it
// is filtered as it is typed (phone.js applyFind), no AI
export const axFind = (t = '검색') => `<div class="ax_find">${ax('search', 16, 'currentColor', 2.2)}<div class="ax_findq" contenteditable="true" role="searchbox" enterkeyhint="search" spellcheck="false" aria-label="${esc(t)}" data-ph="${esc(t)}"></div><button type="button" class="ax_findx" aria-label="지우기">${ax('x', 11, '#fff', 3)}</button></div>`;
export const axChev = ax('chev', 15, '#b7bdc6', 2.4);
const axNewest = (xs, now) => { const c = byStory(now); return xs.map((x, k) => [x, k]).sort((a, b) => c(b[0], a[0])); };
export const axDay = (p, now, v) => (String(v).slice(0, 5) === String(now).slice(0, 5) ? '오늘' : fmtDate(p, v));
// days from b to a (both MM-DD), in one year; -1 when a is before b
// days from b back to a (now − then), the past side of New Year: 01-02 − 12-30 is 3, not −362
const axDays = (a, b) => { const x = parts(a), y = parts(b); if (!x || !y) return -1; let g = Math.round((Date.UTC(2001, x.mo - 1, x.d) - Date.UTC(2001, y.mo - 1, y.d)) / 864e5); if (g < -31) g += 365; return g; };

export function msgList(p, now, roster) {
    const ts = [...p.threads].sort(byStory(p.now, lastTime)).reverse();
    return `${axBar(p, now)}
      ${axTop(axCb('home'), axKp(p))}
      <div class="ax_scroll">
        ${axH1('메시지', ts.length ? `${ts.length}개 대화` : '')}
        ${axFind()}
        ${ts.length ? `<div class="ax_card">${ts.map(t => { const x = t.messages.filter(y => !y.deleted).at(-1) || t.messages[t.messages.length - 1]; return swipeRow('thread', p.threads.indexOf(t), `
          <button type="button" class="ax_rw" data-go="thread" data-i="${p.threads.indexOf(t)}">${threadNew(t) ? '<i class="ax_dot"></i>' : ''}${t.group ? groupAv(t, 48) : axAv(t.with, 48, roster)}<span class="ax_tx">
            <span class="ax_h"><b>${esc(savedName(p, t.with))}</b><small class="cg_num">${esc(listTime(p, x?.time || ''))}</small></span>
            <span class="ax_p1">${t.draft ? `<span class="ax_draftw">초안</span>${esc(t.draft.text)}` : `${t.group && x?.from ? `${esc(x.from === 'me' ? '나' : savedName(p, x.from))}: ` : ''}${esc(x?.text || '')}${x?.ko && koOn() ? `<span class="ax_ko">${esc(x.ko)}</span>` : ''}`}</span></span></button>`); }).join('')}</div>` : '<div class="ax_empty">메시지가 없어요</div>'}
        <i class="ax_pad"></i>
      </div>
      ${axInd()}`;
}
// 미발송 초안: an unsent text stays in the input field, the way a real phone keeps it. Without one, 떠올리기 imagines it
function draftBar(p, t, i) {
    const d = t.draft, busy = drafting.has(`${nameKey(p.owner)}:${t.id || i}`);
    if (d) return `<button type="button" class="ax_ibar ax_draftbar" data-go="draft" data-i="${i}"><span class="ax_dtx"><span class="ax_dlb">보내지 않음${d.time ? ` · <span class="cg_num">${esc(fmtTime(p, d.time))}</span>` : ''}</span><span class="ax_dtext">${esc(d.text)}</span></span><span class="ax_mi">${ax('chev', 16, 'currentColor', 2.4)}</span></button>`;
    return `<div class="ax_ibar ax_draftbar"><span class="ax_dtx"><span class="ax_dlb">${ax('lock', 12, 'currentColor')} 보기 전용</span><span class="ax_dtext ax_dnone">못 보낸 말이 있었을까?</span></span><button type="button" class="ax_dmake na_ph_draftmake" data-i="${i}" ${busy ? 'disabled' : ''}>${busy ? `${busyHtml} 떠올리는 중` : `${ax('pen', 14, 'currentColor')} 떠올리기`}</button></div>`;
}
export function draftView(p, now, i, roster) {
    const t = p.threads[i];
    if (!t?.draft) return threadScreen(p, now, i, roster);
    const d = t.draft;
    return `${axBar(p, now)}
      ${axTop(axCb(`thread:${i}`), `${cbDel('draft', i, '초안 삭제')}${axKp(p)}`)}
      <div class="ax_scroll ax_msgs ax_dview">
        <div class="ax_tm"><b>보내지 않은 메시지</b> · ${esc(savedName(p, t.with))}에게</div>
        <div class="ax_bdraft">${esc(d.text)}${d.ko && koOn() ? `<span class="ax_k">${esc(d.ko)}</span>` : ''}</div>
        <div class="ax_dmeta">${d.time ? `<span class="cg_num">${esc(fmtTime(p, d.time))}</span>에 ` : ''}쓰다 멈춤</div>
        <i class="ax_pad"></i>
      </div>
      ${axInd()}`;
}
// 꾹 누르기 (docs/mockups/phone-msgpress D): a bubble held shows a bar of four under it — 복사 · 재번역 · 선택 · 삭제;
// 선택 picks many (a circle on the left), and the head becomes ✕ · N개 선택 with 복사 · 재번역 · 삭제
Object.assign(AX, { mqcopy: 'M9 9h10v10H9zM5 15V5h10', mqtrans: 'M3.5 5h9M8 3v2M5.5 5c.6 2.6 2.4 5 5 6M10.5 5c-.6 2.8-2.6 5.4-6 7M11.5 20l4-9 4 9M12.9 17h5.2', mqpick: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12l3 3 5-6', mqbin: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13' });
export function threadScreen(p, now, i, roster, ui = {}) {
    const t = p.threads[i];
    if (!t) return msgList(p, now, roster);
    const pick = ui.msgPick?.i === i ? ui.msgPick.ks : null, held = !pick && ui.msgHeld?.i === i ? ui.msgHeld.k : null;
    const ms = t.messages.filter(x => !x.deleted), group = !!t.group || new Set(ms.filter(x => x.from !== 'me').map(x => nameKey(x.from))).size > 1, saved = savedName(p, t.with);
    let day = '';
    const rows = ms.map((x, n) => {
        let out = '';
        const d = x.time.slice(0, 5), me = x.from === 'me', prev = ms[n - 1], next = ms[n + 1];
        if (d && d !== day) { day = d; out += `<div class="ax_tm"><b>${esc(axDay(p, now, x.time))}</b> ${esc(fmtTime(p, x.time))}</div>`; }
        else if (prev && prev.from !== x.from) out += '<i class="ax_gap"></i>';
        if (!me && group && (!prev || prev.from !== x.from || d !== prev.time.slice(0, 5))) out += `<div class="ax_who">${esc(savedName(p, x.from))}</div>`;
        const tail = !next || next.from !== x.from || next.time.slice(0, 5) !== d;
        const k = t.messages.indexOf(x), on = pick?.has(k), busy = ui.retr?.has(k);
        const bb = `<div class="ax_bb ${me ? 'ax_bm' : 'ax_bt'} ${tail ? 'tail' : ''}${on ? ' ax_bpk' : ''} na_ph_bb" data-k="${k}">${esc(x.text)}${x.ko && koOn() ? `<span class="ax_k">${busy ? `${busyHtml} 번역하는 중` : esc(x.ko)}</span>` : busy ? `<span class="ax_k">${busyHtml} 번역하는 중</span>` : ''}</div>`;
        if (pick) out += `<div class="ax_mrow${me ? ' me' : ''}"><i class="ax_mck${on ? ' on' : ''}">${on ? ax('check', 13, '#fff', 3) : ''}</i>${bb}</div>`;
        else if (held === k) out += `<div class="ax_mheld${me ? ' me' : ''}">${bb}<div class="ax_mbar">${[['mqcopy', '복사', 'na_ph_mcopy', ''], ['mqtrans', '재번역', 'na_ph_mretr', ''], ['mqpick', '선택', 'na_ph_mpick', ''], ['mqbin', '삭제', 'na_ph_mdel', ' red']].map(([ic, l, c, r]) => `<button type="button" class="${c}${r}" data-k="${k}">${ax(ic, 19, 'currentColor', 2)}<small>${l}</small></button>`).join('')}</div></div>`;
        else out += bb;
        if (me && !next && x.time.length > 5) out += `<div class="ax_read">읽음 ${esc(fmtTime(p, x.time))}</div>`;
        return out;
    }).join('');
    if (pick) return `${axBar(p, now)}
      <div class="ax_top ax_mtop"><button type="button" class="ax_cb na_ph_mquit" aria-label="그만 고르기">${ax('x', 17, 'currentColor', 2.4)}</button><b>${pick.size}개 선택</b><button type="button" class="ax_cb na_ph_mcopy" aria-label="복사" ${pick.size ? '' : 'disabled'}>${ax('mqcopy', 17, 'currentColor', 2.2)}</button><button type="button" class="ax_cb na_ph_mretr" aria-label="재번역" ${pick.size ? '' : 'disabled'}>${ax('mqtrans', 17, 'currentColor', 2.2)}</button><button type="button" class="ax_cb na_ph_mdel red" aria-label="삭제" ${pick.size ? '' : 'disabled'}>${ax('mqbin', 17, 'currentColor', 2.2)}</button></div>
      <div class="ax_scroll ax_msgs ax_mpicking">${rows}<i class="ax_pad big"></i></div>
      ${axInd()}`;
    return `${axBar(p, now)}
      ${axTop(`${axCb('msg')}${t.group ? `<button type="button" class="ax_who2" data-go="groupinfo" data-i="${i}">${groupStack(t, roster)}<span><b>${esc(t.with)}</b><small>${groupOf(t).length + 1}명 ›</small></span></button>` : `<button type="button" class="ax_who2" data-go="contact" data-i="${encodeURIComponent(nameKey(t.with))}">${axAv(t.with, 38, roster)}<span><b>${esc(saved)}</b><small>연락처 보기 ›</small></span></button>`}`, axKp(p))}
      <div class="ax_scroll ax_msgs${held !== null ? ' ax_mholding' : ''}">${rows}<i class="ax_pad big"></i></div>
      ${draftBar(p, t, i)}
      ${axInd()}`;
}

// 단톡 › 멤버: who is in the room (a name not in the contacts still shows by its name), the owner first
export function groupInfo(p, now, i, roster) {
    const t = p.threads[i];
    if (!groupOf(t)) return threadScreen(p, now, i, roster);
    const ms = groupOf(t);
    return `${axBar(p, now)}
      ${axTop(axCb(`thread:${i}`))}
      <div class="ax_scroll">
        ${axH1(t.with, `${ms.length + 1}명`)}
        <div class="ax_card"><div class="ax_rw">${axAv(p.owner, 44, roster)}<span class="ax_tx"><b>나 · ${esc(p.owner)}</b></span></div>
        ${ms.map(n => `<button type="button" class="ax_rw" data-go="contact" data-i="${encodeURIComponent(nameKey(n))}">${axAv(n, 44, roster)}<span class="ax_tx"><b>${esc(savedName(p, n))}</b><span class="ax_p">${esc(p.threads.filter(x => x !== t && !x.group && nameKey(x.with) === nameKey(n)).length ? '1:1 대화도 있어요' : '연락처 보기')}</span></span>${axChev}</button>`).join('')}</div>
        <i class="ax_pad"></i>
      </div>
      ${axInd()}`;
}
// 전화: one row per run of the same person and kind on one day, newest first
function callRuns(p, onlyMissed) {
    const runs = [];
    for (let k = p.calls.length - 1; k >= 0; k--) {
        const c = p.calls[k], last = runs[runs.length - 1];
        if (onlyMissed && c.type !== 'missed') continue;
        if (last && nameKey(last.c.with) === nameKey(c.with) && last.c.type === c.type && last.c.time.slice(0, 5) === c.time.slice(0, 5)) { last.n++; last.ks.push(k); }
        else runs.push({ c, k, n: 1, ks: [k] });
    }
    return runs;
}
const callKind = c => (c.type === 'missed' ? '부재중' : `${c.type === 'out' ? '발신' : '수신'}${c.min ? ` · ${c.min}분` : ''}`);
export function callScreen(p, now, roster, onlyMissed) {
    const runs = callRuns(p, onlyMissed), day = String(now).slice(0, 5);
    const row = ({ c, k, n, ks }) => swipeRow('callrun', ks.join(','), `<button type="button" class="ax_rw" data-go="callwho" data-i="${k}"><span class="ax_ci ${c.type}">${ax(c.type, 17, 'currentColor', 2.2)}</span><span class="ax_tx"><b class="${c.type === 'missed' ? 'm' : ''}">${esc(savedName(p, c.with))}${n > 1 ? ` (${n})` : ''}</b><span class="ax_p">${callKind(c)}</span></span><small class="cg_num">${esc(listTime(p, c.time))}</small></button>`);
    const today = runs.filter(r => r.c.time.slice(0, 5) === day), before = runs.filter(r => r.c.time.slice(0, 5) !== day);
    return `${axBar(p, now)}
      ${axTop(axCb('home'))}
      <div class="ax_scroll">
        ${axH1('최근 기록', runs.length ? `${runs.reduce((s, r) => s + r.n, 0)}통` : '')}
        ${today.length ? `<div class="ax_sec">오늘</div><div class="ax_card">${today.map(row).join('')}</div>` : ''}
        ${before.length ? `<div class="ax_sec">${today.length ? '이전' : '최근'}</div><div class="ax_card">${before.map(row).join('')}</div>` : ''}
        ${runs.length ? '' : `<div class="ax_empty">${onlyMissed ? '부재중 전화가 없어요' : '통화 기록이 없어요'}</div>`}
        <i class="ax_pad big"></i>
      </div>
      <div class="ax_dock"><button type="button" class="${onlyMissed ? '' : 'on'}" data-go="call">전체</button><button type="button" class="${onlyMissed ? 'on' : ''}" data-go="callmiss">부재중</button><button type="button" data-go="contacts">연락처</button></div>
      ${axInd()}`;
}
// 연락처: everyone the phone knows (saved contacts, then anyone in its texts and calls), by the name it shows
export function contactList(p) {
    const seen = new Map();
    const gone = new Set(p.hiddenContacts || []);
    const add = n => { const k = nameKey(n); if (k && k !== 'me' && k !== nameKey(p.owner) && !gone.has(k) && !seen.has(k)) seen.set(k, n); };
    p.contacts.forEach(c => add(c.name)); p.threads.forEach(t => (t.group ? groupOf(t).forEach(add) : add(t.with))); p.calls.forEach(c => add(c.with));
    return [...seen.values()].sort((a, b) => savedName(p, a).localeCompare(savedName(p, b)));
}
export function contactsScreen(p, now, roster) {
    const ns = contactList(p);
    const groups = [];
    for (const n of ns) { const l = [...savedName(p, n).trim()][0]?.toUpperCase() || '#', g = groups[groups.length - 1]; if (g && g.l === l) g.ns.push(n); else groups.push({ l, ns: [n] }); }
    return `${axBar(p, now)}
      ${axTop(axCb('home'))}
      <div class="ax_scroll">
        ${axH1('연락처', ns.length ? `${ns.length}명` : '')}
        <div class="ax_card"><div class="ax_rw">${axAv(p.owner, 48, roster)}<span class="ax_tx"><b>나 · ${esc(p.owner)}</b><span class="ax_p">내 카드</span></span></div></div>
        ${groups.map(g => `<div class="ax_sec">${esc(g.l)}</div><div class="ax_card">${g.ns.map(n => `
          <button type="button" class="ax_rw" data-go="contact" data-i="${encodeURIComponent(nameKey(n))}">${axAv(n, 40, roster)}<span class="ax_tx"><b>${esc(savedName(p, n))}</b>${savedName(p, n) !== n ? `<span class="ax_p">${esc(n)}</span>` : ''}</span>${axChev}</button>`).join('')}</div>`).join('')}
        ${ns.length ? '' : '<div class="ax_empty">연락처가 없어요</div>'}
        <i class="ax_pad big"></i>
      </div>
      <div class="ax_dock"><button type="button" data-go="call">전체</button><button type="button" data-go="callmiss">부재중</button><button type="button" class="on" data-go="contacts">연락처</button></div>
      ${axInd()}`;
}
// one person: the phone's own records, and what 인물 도감 already holds about them (no AI)
export function contactOne(p, now, key, roster, m, back) {
    const who = contactList(p).find(n => nameKey(n) === key) || p.contacts.find(c => nameKey(c.name) === key)?.name;
    if (!who) return contactsScreen(p, now, roster);
    const saved = savedName(p, who), ti = p.threads.findIndex(t => nameKey(t.with) === key);
    const ks = p.calls.map((c, k) => [c, k]).filter(([c]) => nameKey(c.with) === key);
    const lastCall = ks[ks.length - 1];
    let book = null;
    if (roster.has(key)) {
        const pd = peopleData(m), me = pd.names.find(n => nameKey(n) === key), mine = pd.names.find(n => nameKey(n) === nameKey(p.owner));
        const pair = mine && me ? pd.pairs.find(x => [x.a, x.b].sort().join('\u0001') === [mine, me].sort().join('\u0001')) : null;
        book = { line: personLine(m, me || who), rel: (pair?.lines || []).slice(0, 3), state: (pd.people.get(me)?.state || []).slice(0, 3) };
        if (!book.line && !book.rel.length && !book.state.length) book = null;
    }
    const act = (k2, label, go) => (go ? `<button type="button" ${go}>${ax(k2, 21, 'currentColor')}${label}</button>` : `<span>${ax(k2, 21, 'currentColor')}${label}</span>`);
    return `${axBar(p, now)}
      ${axTop(axCb(back || 'contacts'))}
      <div class="ax_scroll">
        <div class="ax_ptop"><span class="ax_ring2" style="background: ${axTint(who)}">${axAv(who, 88, roster)}</span><h2>${esc(saved)}</h2><p>${saved !== who ? `이름 · ${esc(who)}` : '휴대전화'}</p></div>
        <div class="ax_acts">${act('cmt', '메시지', ti >= 0 ? `data-go="thread" data-i="${ti}"` : '')}${act('call', '전화', lastCall ? `data-go="callwho" data-i="${lastCall[1]}"` : '')}${act('video', '영상')}${act('mail', '메일')}</div>
        ${book ? `<div class="ax_card ax_book"><div class="ax_hd">인물 도감</div>${book.line ? `<p class="ax_bookline">${esc(book.line)}</p>` : ''}${[...book.rel, ...book.state].map(l => `<p>${esc(l)}</p>`).join('')}</div>` : ''}
        ${lastCall ? `<div class="ax_card"><div class="ax_hd">최근 통화</div><div class="ax_lr"><span class="${lastCall[0].type === 'missed' ? 'm' : ''}">${lastCall[0].type === 'missed' ? '부재중 전화' : `${lastCall[0].type === 'out' ? '발신' : '수신'} 전화${lastCall[0].min ? ` · ${lastCall[0].min}분` : ''}`}</span><span class="cg_num">${esc(listTime(p, lastCall[0].time))}</span></div>
          <button type="button" class="ax_more" data-go="callwho" data-i="${lastCall[1]}">통화 기록 전체 ${ax('chev', 14, 'currentColor', 2.4)}</button></div>` : ''}
        ${delRow('contact', key, '연락처 삭제')}
        <i class="ax_pad"></i>
      </div>
      ${axInd()}`;
}
export function callWho(p, now, k, roster) {
    const c0 = p.calls[k];
    if (!c0) return callScreen(p, now, roster, false);
    const who = c0.with, saved = savedName(p, who), ti = p.threads.findIndex(t => nameKey(t.with) === nameKey(who));
    const cs = p.calls.filter(c => nameKey(c.with) === nameKey(who)).reverse();
    const days = [...new Set(cs.map(c => c.time.slice(0, 5)))];
    const act = (k2, label, go) => (go ? `<button type="button" ${go}>${ax(k2, 21, 'currentColor')}${label}</button>` : `<span>${ax(k2, 21, 'currentColor')}${label}</span>`);
    return `${axBar(p, now)}
      ${axTop(axCb('call'))}
      <div class="ax_scroll">
        <div class="ax_ptop"><span class="ax_ring2" style="background: ${axTint(who)}">${axAv(who, 88, roster)}</span><h2>${esc(saved)}</h2><p>${saved !== who ? `저장된 이름 · ${esc(who)}` : '휴대전화'}</p><button type="button" class="ax_tocon" data-go="contact" data-i="${encodeURIComponent(nameKey(who))}">연락처 보기 ›</button></div>
        <div class="ax_acts">${act('cmt', '메시지', ti >= 0 ? `data-go="thread" data-i="${ti}"` : '')}${act('call', '전화')}${act('video', '영상')}${act('mail', '메일')}</div>
        ${days.map(d => `<div class="ax_card"><div class="ax_hd">${esc(axDay(p, now, d))}</div>${cs.filter(c => c.time.slice(0, 5) === d).map(c => `<div class="ax_lr"><span class="${c.type === 'missed' ? 'm' : ''}">${c.type === 'missed' ? '부재중 전화' : `${c.type === 'out' ? '발신' : '수신'} 전화${c.min ? ` · ${c.min}분` : ''}`}</span><span class="cg_num">${esc(fmtTime(p, c.time))}</span></div>`).join('')}</div>`).join('')}
        ${delRow('calls', nameKey(who), '통화 기록 삭제')}
        <i class="ax_pad"></i>
      </div>
      ${axInd()}`;
}

// 사진: the album by day; a photo with no picture yet has a 그리기 pill
const axPic = (x, z) => (x.img ? `<img src="${esc(x.img)}" alt="" loading="lazy">` : ax('photo', z, '#fff', z > 40 ? 1.2 : 1.6));
export function photoScreen(p, now) {
    const ps = axNewest(p.photos, p.now);
    const days = [...new Set(ps.map(([x]) => x.time.slice(0, 5)))];
    return `${axBar(p, now)}
      ${axTop(axCb('home'), `<button type="button" class="ax_kp on na_ph_looksbtn">${ax('user', 14, 'currentColor', 2.2)} 외모</button>${axKp(p)}`)}
      <div class="ax_scroll">
        ${axH1('사진', ps.length ? `${ps.length}장` : '')}
        ${ps.length ? days.map(d => { const xs = ps.filter(([x]) => x.time.slice(0, 5) === d); return `
          <div class="ax_pday">${esc(axDay(p, now, d))}<small>${xs.length}장</small></div>
          <div class="ax_pg">${xs.map(([x, k]) => `<div class="ax_pq" data-go="photoone" data-i="${k}" role="button" tabindex="0" aria-label="크게 보기" style="background: ${axFlat(x.mood)}">${axPic(x, 24)}${x.img ? '' : drawBtn(p, k, 'ax_dr')}</div>`).join('')}</div>`; }).join('') : '<div class="ax_empty">사진이 없어요</div>'}
        <i class="ax_pad"></i>
      </div>
      ${axInd()}`;
}
// a drawn photo's tools, where the phone's photo app keeps them: 저장 · 정보 (the tags) · 다시 그리기
function pvTools(p, x, k) {
    const busy = drawing.has(`${nameKey(p.owner)}:${k}`);
    return `<div class="ax_pvtools">
          <button type="button" class="ax_presssave" data-src="photo" data-k="${k}">${ax('dl', 22, '#fff', 2)}<span>저장</span></button>
          <button type="button" class="ax_pvinfo" aria-expanded="false">${ax('info', 22, '#fff', 2)}<span>정보</span></button>
          <button type="button" class="na_ph_postdraw" data-src="photo" data-k="${k}" ${busy ? 'disabled' : ''}>${busy ? busyHtml : ax('again', 22, '#fff', 2)}<span>${busy ? '그리는 중' : '다시 그리기'}</span></button>
          ${delBtn('photo', k, 'ax_pvdel', `${ax('trash2', 22, '#fff', 2)}<span>삭제</span>`)}
        </div>
        <div class="ax_pvtags" hidden><small>이미지 태그${x.via === 'autopic' ? ' · 오토픽' : ''}</small><code>${esc(x.tags || '')}</code></div>`;
}
export function photoView(p, now, k) {
    const x = p.photos[k];
    if (!x) return photoScreen(p, now);
    return `${axBar(p, now, '#fff')}
      <div class="ax_top">${axCb('photo')}<span class="ax_ttl">${esc(axDay(p, now, x.time))}<small class="cg_num">${esc(fmtTime(p, x.time))}</small></span><span class="ax_topr">${axKp(p) || '<i class="ax_cbsp"></i>'}</span></div>
      ${x.img ? `<div class="ax_pvimg has na_ph_press" data-src="photo" data-k="${k}">${axPic(x, 60)}${drawing.has(`${nameKey(p.owner)}:${k}`) ? `<span class="ax_postbusy">${busyHtml} 그리는 중</span>` : ''}</div>`
        : `<div class="ax_pvimg" style="background: ${axFlat(x.mood)}">${axPic(x, 60)}</div>`}
      <div class="ax_scroll">
        <div class="ax_pvcap"><p>${esc(x.caption)}${x.ko && koOn() ? `<span class="ax_k">${esc(x.ko)}</span>` : ''}</p></div>
        ${x.img ? pvTools(p, x, k) : `<div class="ax_pvbtns">${drawBtn(p, k, 'ax_pvdraw')}${delBtn('photo', k, 'ax_pvdel1', ax('trash2', 20, '#fff', 2))}</div>`}
      </div>
      ${axInd('#fff')}`;
}

// 메모: grouped like the real app (오늘 · 이전 7일 · 이전 30일 · by month)
const NOTE_MARK = /^(\[x\]|✓|✔|\[ \]|[-*•])\s*/i;
const writeBtn = (p, kind) => { const busy = writing.has(`${nameKey(p.owner)}:${kind}`); return `<button type="button" class="ax_write na_ph_write" data-k="${kind}" ${busy ? 'disabled' : ''}>${busy ? busyHtml : ax('compose', 15, 'currentColor', 2.2)}<span>${busy ? '쓰는 중' : kind === 'diary' ? '오늘 일기' : '새 메모'}</span></button>`; };
export function noteScreen(p, now) {
    const ns = axNewest(p.notes, p.now);
    const label = t => { const n = axDays(now, t); return n === 0 ? '오늘' : n > 0 && n <= 7 ? '이전 7일' : n > 0 && n <= 30 ? '이전 30일' : `${parts(t)?.mo || ''}월`; };
    const groups = [];
    for (const [x, k] of ns) { const l = label(x.time), g = groups[groups.length - 1]; if (g && g.l === l) g.xs.push([x, k]); else groups.push({ l, xs: [[x, k]] }); }
    return `${axBar(p, now)}
      ${axTop(axCb('home'), `${axKp(p)}${writeBtn(p, 'note')}`)}
      <div class="ax_scroll">
        ${axH1('메모', ns.length ? `${ns.length}개` : '')}
        ${axFind()}
        ${groups.length ? groups.map(g => `<div class="ax_sec">${esc(g.l)}</div><div class="ax_card">${g.xs.map(([x, k]) => `
          <button type="button" class="ax_rw ax_rwn" data-go="noteone" data-i="${k}"><span class="ax_tx"><b>${axKo(x.title || x.text.slice(0, 30), x.kt)}</b><span class="ax_p1"><span class="cg_num">${esc(listTime(p, x.time))}</span>${esc(x.text.split('\n').map(l => l.trim().replace(NOTE_MARK, '')).filter(Boolean).join(' · '))}</span></span></button>`).join('')}</div>`).join('') : '<div class="ax_empty">메모가 없어요</div>'}
        <i class="ax_pad"></i>
      </div>
      ${axInd()}`;
}
// a note's lines: "- a", "[ ] a", "[x] a", "✓ a" read as a checklist, the rest as plain lines
export function noteOne(p, now, k) {
    const n = p.notes[k];
    if (!n) return noteScreen(p, now);
    const body = String(n.text || '').split('\n').map(l => {
        const t = l.trim(), mt = t.match(NOTE_MARK);
        if (!mt) return t ? `<div class="ax_nline">${esc(t)}</div>` : '<div class="ax_nline"><br></div>';
        const done = /^(\[x\]|✓|✔)/i.test(mt[1]);
        return `<div class="ax_chk ${done ? 'd' : ''}"><i>${done ? ax('check', 13, '#5a4a1f', 3.2) : ''}</i><span>${esc(t.slice(mt[0].length))}</span></div>`;
    }).join('');
    return `${axBar(p, now)}
      ${axTop(axCb('note'), axKp(p))}
      <div class="ax_scroll ax_nd">
        <div class="ax_ndt cg_num">${esc(fmtDate(p, n.time))} ${esc(fmtTime(p, n.time))}</div>
        <h2>${esc(n.title || '')}</h2>${n.kt && koOn() ? `<div class="ax_nkt">${esc(n.kt)}</div>` : ''}
        ${body ? `<div class="ax_card ax_ncard">${body}</div>` : ''}
        ${n.ko && koOn() ? `<div class="ax_nko">${esc(n.ko)}</div>` : ''}
        <i class="ax_pad big"></i>
      </div>
      <div class="ax_ntool">${delBtn('note', k, 'ax_ntb', ax('trash2', 22, 'currentColor', 1.9))}<span class="ax_ntc cg_num">${esc(fmtDate(p, n.time, true))}</span><button type="button" class="ax_ntb na_ph_write" data-k="note" aria-label="새 메모">${ax('compose', 22, 'currentColor', 1.9)}</button></div>
      ${axInd()}`;
}

// 캘린더: the story's month (no weekdays: its dates carry no year), then the days that have something
const AX_EVC = ['#b0564e', '#8faed1', '#89b892', '#dcc680', '#a699c9'];
function annivList(m, owner) {
    const rows = datedRows(m);
    return annivsOf(m).map(a => { const r = rows.find(x => sectionKey(x.s) === a.key); return r && rowDay(r) && annivMine(m, r, owner) ? { name: a.name, date: rowDay(r) } : null; }).filter(Boolean);
}
export function calScreen(p, now, m, pick = '') {
    const day = String(now).slice(0, 5), x0 = parts(now) || parts(p.events[0]?.date) || { mo: 1, d: 1 };
    const an = annivList(m, p.owner);
    // a plan called off stays in the data (되돌리기) but not on the calendar
    const evs = p.events.map((e, k) => ({ e, k })).filter(x => !x.e.cancelled);
    // the wallet's passes, read as they are now (never copied): on their day, a stay or membership on every day to its last
    const md = (d, n) => { const t = new Date(Date.UTC(2001, Number(d.slice(0, 2)) - 1, Number(d.slice(3, 5)) + n)); return `${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`; };
    const pss = (p.money?.passes || []).filter(x => !x.dayUnknown && /^\d{2}-\d{2}/.test(String(x.date || ''))).map(x => {
        const d0 = String(x.date).slice(0, 5), u = /^\d{2}-\d{2}/.test(String(x.until || '')) ? String(x.until).slice(0, 5) : '', n = u ? gapDays(d0, u) : 0;
        // a stay marks each of its days; something longer (a membership) only its first and last, and runs under 오늘
        return { x, d0, u, end: u && n > 0 ? u : d0, days: n > 0 && n <= 31 ? Array.from({ length: n + 1 }, (_, k) => md(d0, k)) : u && n > 0 ? [d0, u] : [d0] };
    });
    const runs = (q, d) => gapDays(q.d0, d) >= 0 && gapDays(d, q.end) >= 0;
    const passOn = d => pss.filter(q => runs(q, d));
    const pRow = (q, when = '') => `<button type="button" class="ax_ev" data-go="pass" data-i="${esc(q.x.id)}"><i style="background: #6b84a8"></i><span class="ax_tx"><b>${esc(q.x.by || q.x.to || '표')}</b><span class="ax_p">지갑${q.u ? ` · ${esc(fmtDate(p, q.d0, true))} ~ ${esc(fmtDate(p, q.u, true))}` : q.x.by && q.x.to ? ` · ${esc(q.x.to)}` : ''}</span></span><small class="cg_num">${q.x.time ? esc(clockOf(p, q.x.time)) : '하루 종일'}${when ? `<br>${esc(when)}` : ''}</small></button>`;
    const marked = new Set([...evs.map(x => x.e.date), ...an.map(a => a.date), ...pss.flatMap(q => q.days)]);
    const len = new Date((!p.noYear && Number(P.yearOn(p, m || phoneMeta()))) || 2000, x0.mo, 0).getDate(); // February: 29 days unless the story's year says 28
    const grid = Array.from({ length: len }, (_, n) => { const d = `${pad(x0.mo)}-${pad(n + 1)}`; return dayBtn('cal', d, pick, `${d === (pick || day) ? 't' : ''} ${marked.has(d) ? 'e' : ''}`, n + 1); }).join('');
    const row = ({ e, k }, when = '') => `<button type="button" class="ax_ev" data-go="calone" data-i="${k}"><i style="background: ${AX_EVC[k % AX_EVC.length]}"></i><span class="ax_tx"><b>${esc(e.title)}</b>${e.ko && koOn() ? `<span class="ax_p">${esc(e.ko)}</span>` : ''}</span><small class="cg_num">${e.time ? esc(fmtTime(p, `${e.date} ${e.time}`)) : '하루 종일'}${when ? `<br>${esc(when)}` : ''}</small></button>`;
    const anRow = a => `<div class="ax_ev"><i style="background: #d494a7"></i><span class="ax_tx"><b>♥ ${esc(a.name)}</b><span class="ax_p">기념일 · 매년 ${esc(fmtDate(p, a.date))}</span></span></div>`;
    // ahead or past the short way round New Year (an event on 01-02 is ahead of 12-30)
    // a pass shows under the day it starts (or today, while a stay runs)
    const pStart = q => (runs(q, day) ? day : q.d0);
    const soon = [...new Set([...evs.filter(x => gapDays(day, x.e.date) >= 0).map(x => x.e.date), ...pss.filter(q => gapDays(day, q.end) >= 0).map(pStart)])].sort((a, b) => gapDays(day, a) - gapDays(day, b));
    if (an.some(a => a.date === day) && !soon.includes(day)) soon.unshift(day);
    const past = evs.filter(x => gapDays(day, x.e.date) < 0).sort((a, b) => gapDays(day, b.e.date) - gapDays(day, a.e.date));
    const pastP = pss.filter(q => gapDays(day, q.end) < 0).sort((a, b) => gapDays(day, b.d0) - gapDays(day, a.d0));
    return `${axBar(p, now)}
      ${axTop(axCb('home'), axKp(p))}
      <div class="ax_scroll">
        ${axH1(`${x0.mo}월`, evs.length + pss.length ? `일정 ${evs.length + pss.length}` : '')}${p.investment?.schedules?.length ? `<button type="button" class="ax_card" data-go="ivschedule">투자 · 배당·권리 일정 ${p.investment.schedules.length}건 보기</button>` : ''}
        <div class="ax_card"><div class="ax_cal7">${grid}</div></div>
        ${pick ? `<div class="ax_sec">${esc(fmtDate(p, pick))}${pick === day ? ' · 오늘' : ''}</div>${(list => (list ? `<div class="ax_card">${list}</div>` : '<div class="ax_empty">이날 일정이 없어요</div>'))(`${an.filter(a => a.date === pick).map(anRow).join('')}${evs.filter(x => x.e.date === pick).map(x => row(x)).join('')}${passOn(pick).map(q => pRow(q)).join('')}`)}` : `${soon.map(d => `<div class="ax_sec">${esc(fmtDate(p, d))}${d === day ? ' · 오늘' : ''}</div><div class="ax_card">${d === day ? an.filter(a => a.date === d).map(anRow).join('') : ''}${evs.filter(x => x.e.date === d).map(x => row(x)).join('')}${pss.filter(q => gapDays(day, q.end) >= 0 && pStart(q) === d).map(q => pRow(q)).join('')}</div>`).join('')}
        ${soon.length ? '' : '<div class="ax_sec">다가오는 일정 없음</div>'}
        ${an.length ? `<div class="ax_sec">기념일</div><div class="ax_card">${an.map(anRow).join('')}</div>` : ''}
        ${past.length || pastP.length ? `<div class="ax_sec">지난 일정</div><div class="ax_card">${past.map(x => row(x, fmtDate(p, x.e.date, true))).join('')}${pastP.map(q => pRow(q, fmtDate(p, q.d0, true))).join('')}</div>` : ''}`}
        <i class="ax_pad"></i>
      </div>
      ${axInd()}`;
}
export function calOne(p, now, k, m) {
    const e = p.events[k];
    if (!e) return calScreen(p, now, m);
    return `${axBar(p, now)}
      ${axTop(axCb('cal'), axKp(p))}
      <div class="ax_scroll">
        <div class="ax_card ax_edh"><h2>${esc(e.title)}</h2>${e.ko && koOn() ? `<div class="ax_k">${esc(e.ko)}</div>` : ''}<p class="cg_num">${esc(fmtDate(p, e.date))}<br>${e.time ? esc(fmtTime(p, `${e.date} ${e.time}`)) : '하루 종일'}</p></div>
        <div class="ax_card"><div class="ax_lr"><span>캘린더</span><span class="ax_v"><i class="ax_cdot" style="background: ${AX_EVC[k % AX_EVC.length]}"></i>${esc(p.owner)}</span></div></div>
        ${delRow('event', k, '이벤트 삭제')}
      </div>
      ${axInd()}`;
}

// 메일 (docs/mockups/phone-mail thread, A's lists + D's reply): 받은편지함 · 보낸편지함 as the call app's bottom tabs; a mail
// the owner sent has "to" (its from is the owner) and shows "받는 사람: {to}". A reply (phonedata.js mailAnswered) shows the mail it
// answers as a grey quote; the mail answered lights the reply arrow, which opens the reply. The list's preview is the original
// only (its Korean shows when the mail is opened)
const mailSent = x => !!String(x?.to || '').trim();
const mailWho = x => (mailSent(x) ? x.to : x.from);
export function mailScreen(p, now, box = '') {
    const sent = box === 'sent', all = (p.mails || []).map((x, k) => [x, k]).reverse(), ms = all.filter(([x]) => mailSent(x) === sent);
    const unread = sent ? 0 : ms.filter(([x]) => x.unread).length;
    return `${axBar(p, now)}
      ${axTop(axCb('home'), axKp(p))}
      <div class="ax_scroll">
        ${axH1(sent ? '보낸편지함' : '받은편지함', unread ? `안 읽음 ${unread}` : '')}
        ${axFind()}
        ${ms.length ? `<div class="ax_card">${ms.map(([x, k]) => swipeRow('mail', k, `
          <button type="button" class="ax_rw ax_rwm" data-go="mailone" data-i="${k}">${x.unread && !sent ? '<i class="ax_dot"></i>' : ''}${axLetter(mailWho(x), 42)}<span class="ax_tx">
            <span class="ax_h"><b>${sent ? '<span class="ax_mto">받는 사람: </span>' : ''}${esc(mailWho(x))}</b><small class="cg_num">${esc(listTime(p, x.time))}</small></span>
            <span class="ax_s ${x.unread && !sent ? 'u' : ''}">${esc(x.subject)}</span><span class="ax_p">${esc(x.text.replace(/\s+/g, ' '))}</span></span></button>`)).join('')}</div>` : `<div class="ax_empty">${sent ? '보낸 메일이 없어요' : '메일이 없어요'}</div>`}
        <i class="ax_pad big"></i>
      </div>
      <div class="ax_dock"><button type="button" class="${sent ? '' : 'on'}" data-go="mail">받은편지함</button><button type="button" class="${sent ? 'on' : ''}" data-go="mail" data-i="sent">보낸편지함</button></div>
      ${axInd()}`;
}
export function mailOne(p, now, k) {
    const list = p.mails || [], x = list[k];
    if (!x) return mailScreen(p, now);
    const sent = mailSent(x), was = mailAnswered(p, x), reply = list.findIndex(y => y !== x && mailAnswered(p, y) === x);
    const quote = was ? `<div class="ax_mq"><small class="cg_num">${esc(fmtDate(p, was.time, true))} ${esc(fmtTime(p, was.time))} · ${esc(was.from)}:</small>${esc(was.text)}</div>` : '';
    return `${axBar(p, now)}
      ${axTop(axCb(sent ? 'mail:sent' : 'mail'), axKp(p))}
      <div class="ax_scroll">
        <div class="ax_card ax_rw ax_mfrom">${axLetter(x.from, 44)}<span class="ax_tx"><b>${esc(x.from)}</b><span class="ax_p">받는 사람: ${esc(sent ? x.to : p.owner)}</span></span><small class="cg_num">${esc(fmtDate(p, x.time, true))} ${esc(fmtTime(p, x.time))}</small></div>
        <div class="ax_msub">${axKo(x.subject, x.ks)}</div>
        <div class="ax_mbody">${esc(x.text)}</div>
        ${quote}
        ${x.ko && koOn() ? `<div class="ax_mko">${esc(x.ko)}</div>` : ''}
        <i class="ax_pad big"></i>
      </div>
      <div class="ax_ntool ax_mtool">${delBtn('mail', k, 'ax_ntb', ax('trash2', 22, 'currentColor', 1.9))}<span class="ax_ntc cg_num">${sent ? '보낸편지함' : '받은편지함'}</span>${reply >= 0 ? `<button type="button" class="ax_ntb" data-go="mailone" data-i="${reply}" aria-label="답장 보기">${ax('reply', 22, 'currentColor', 1.9)}</button>` : `<span class="ax_ntb off">${ax('reply', 22, 'currentColor', 1.9)}</span>`}</div>
      ${axInd()}`;
}

// 설정
export function setScreen(p, now, m, ui) {
    const looks = looksOf(), nLooks = peopleList(m).filter(n => looks[nameKey(n)]).length;
    const si = (c, k) => `<span class="ax_si" style="background: ${c}">${ax(k, 17, '#fff')}</span>`;
    return `${axBar(p, now)}
      ${axTop(axCb('home'))}
      <div class="ax_scroll">
        ${axH1('설정')}
        <div class="ax_card"><button type="button" class="ax_rw ax_me" data-go="setwho">${axFace(p.owner, 56)}<span class="ax_tx"><b>${esc(p.owner)}</b><span class="ax_p">${esc(p.profile?.handle || '')}</span></span><span class="ax_v">인물 바꾸기</span>${axChev}</button></div>
        <div class="ax_sec">화면</div>
        <div class="ax_card">
          <button type="button" class="ax_rw" data-go="settheme">${si('#a699c9', 'palette')}<span class="ax_tx"><span class="ax_n">테마</span></span><span class="ax_v">${p.theme === 'gray' ? '화이트 그레이' : '컬러 젤'}</span>${axChev}</button>
          <button type="button" class="ax_rw na_ph_kochip ax_koline">${si('#89b892', 'lang')}<span class="ax_tx"><span class="ax_n">한국어 보기</span></span><span class="ax_sw ${koOn() ? 'on' : ''}"></span></button>
          <button type="button" class="ax_rw na_ph_gloss">${si('#dcc680', 'pen')}<span class="ax_tx"><span class="ax_n">번역 용어집</span></span><span class="ax_v">${(n => (n ? `${n}개` : ''))(glossaryEntries(m).length)}</span>${axChev}</button>
          <button type="button" class="ax_rw" data-go="setvoice">${si('#8faed1', 'cmt')}<span class="ax_tx"><span class="ax_n">말투</span></span><span class="ax_v">${(n => (n ? `${n}명` : ''))(voiceList(p).length)}</span>${axChev}</button>
        </div>
        <div class="ax_foot">한국어 보기를 켜면 외국어 글 밑에 번역이 붙어요.<br>적어두면 이제부터 새로 쓰는 글에 이름이 그대로 나와요.</div>
        ${(v => (v || p.life?.health ? `<div class="ax_sec">스크린타임</div><div class="ax_card"><button type="button" class="ax_rw" data-go="stime">${si('#79b5ee', 'sandglass')}<span class="ax_tx"><span class="ax_n">스크린타임</span></span><span class="ax_v">${v?.avg != null ? `하루 ${(n => `${Math.floor(n / 60) ? `${Math.floor(n / 60)}시간 ` : ''}${n % 60}분`)(v.avg)}` : ''}</span>${axChev}</button></div>` : ''))(screenView(p, now))}
        <div class="ax_sec">일반</div>
        <div class="ax_card">
          <label class="ax_rw">${si('#8faed1', 'globe')}<span class="ax_tx"><span class="ax_n">국적</span></span><span class="ax_v">${esc(COUNTRIES[p.country] || p.country || '')}</span>${axChev}<select class="na_ph_country ax_sel" aria-label="국적">${Object.entries(COUNTRIES).map(([k, v]) => `<option value="${k}" ${k === p.country ? 'selected' : ''}>${v}</option>`).join('')}${COUNTRIES[p.country] ? '' : `<option value="${esc(p.country)}" selected>${esc(p.country)}</option>`}</select></label>
          <button type="button" class="ax_rw" data-go="setplace">${si('#7fa69c', 'pindot')}<span class="ax_tx"><span class="ax_n">위치 정보</span></span><span class="ax_v">${esc((o => o.city || COUNTRIES[o.lives] || o.lives || '')(placeInfo(p).owner))}</span>${axChev}</button>
          <button type="button" class="ax_rw" data-go="setdate">${si('#9aa7c0', 'clock')}<span class="ax_tx"><span class="ax_n">날짜 및 시간</span></span><span class="ax_v">${esc(dateLabel(p, now))}</span>${axChev}</button>
          <button type="button" class="ax_rw na_ph_looksbtn2">${si('#d89f98', 'user')}<span class="ax_tx"><span class="ax_n">외모</span></span><span class="ax_v">${nLooks ? `${nLooks}명` : ''}</span>${axChev}</button>
          <button type="button" class="ax_rw" data-go="setprofile">${si('#a2a7af', 'info')}<span class="ax_tx"><span class="ax_n">이 폰에 대해</span></span><span class="ax_v">${esc(PROFILE_SOURCES.find(x => x[0] === p.financeProfile?.type)?.[1] || '연결 안 함')}</span>${axChev}</button>
        </div>
        <div class="ax_sec">아카이브</div>
        <div class="ax_card">
          <button type="button" class="ax_rw" data-go="setlore">${si('#dcc680', 'book')}<span class="ax_tx"><span class="ax_n">참고 로어북</span></span><span class="ax_v">${(n => (n ? `${n}권` : '없음'))(phoneLore(m).length)}</span>${axChev}</button>
          <button type="button" class="ax_rw na_ph_setinj">${si('#d494a7', 'in')}<span class="ax_tx"><span class="ax_n">채팅에 주입</span></span><span class="ax_sw ${p.inject ? 'on' : ''}"></span></button>
          <button type="button" class="ax_rw" data-go="setsync">${si('#89b892', 'cmt')}<span class="ax_tx"><span class="ax_n">대화 반영 설정</span></span><span class="ax_v">${p.sync?.order === 'newest' ? '최신부터' : '오래된 순'} · ${p.sync?.limit || 12}개</span>${axChev}</button>
          <button type="button" class="ax_rw na_ph_setupd">${si('#8faed1', 'redo')}<span class="ax_tx"><span class="ax_n">새로 일어난 일 반영</span></span><span class="ax_v">${ui.syncN ? `남은 ${ui.syncN}개` : ''}</span></button>
        </div>
        <div class="ax_foot">켜면 이 폰의 최근 문자 · 일정이 채팅에 주입돼요.</div>
        <div class="ax_card">
          <button type="button" class="ax_rw ax_rwn" data-go="setremake"><span class="ax_tx"><span class="ax_n ax_blue">다시 만들기</span></span>${axChev}</button>
          <button type="button" class="ax_rw ax_rwn na_ph_storyreset"><span class="ax_tx"><span class="ax_n ax_red">이 채팅의 폰 초기화</span></span></button>
          <button type="button" class="ax_rw ax_rwn na_ph_setdel"><span class="ax_tx"><span class="ax_n ax_red">이 폰 지우기</span></span></button>
        </div>
        <i class="ax_pad"></i>
      </div>
      ${axInd()}`;
}
// 날짜 및 시간: the phone's date as a real phone shows it; its year is the story's (set here, or none for a story that
// never dates itself: then no year and no weekday anywhere on the phone)
const dateLabel = (p, now, long = false) => {
    const mt = /^(\d{2})-(\d{2})/.exec(String(now || p.now || ''));
    if (!mt) return '';
    const y = !p.noYear && Number(P.yearOn(p, phoneMeta())), d = y ? new Date(Date.UTC(y, mt[1] - 1, Number(mt[2]))) : null;
    return `${y ? fullDate(p, `${y}-${mt[1]}-${mt[2]}`) : fmtDate(p, `${mt[1]}-${mt[2]}`)}${long && d ? ` (${'일월화수목금토'[d.getUTCDay()]})` : ''}`;
};
export function setDate(p, now, m = null, ui = {}) {
    // docs/mockups/phone-date C: the date in one line (with the year), the year as − 2026 + (hold for fast steps)
    const on = !p.noYear, mt = /^(\d{2})-(\d{2})/.exec(String(now || p.now || ''));
    const y = on && Number(P.yearOn(p, m || phoneMeta())), d = y && mt ? new Date(Date.UTC(y, mt[1] - 1, Number(mt[2]))) : null;
    const day = mt ? `${y ? fullDate(p, `${y}-${mt[1]}-${mt[2]}`) : fmtDate(p, `${mt[1]}-${mt[2]}`)}${d ? ` (${'일월화수목금토'[d.getUTCDay()]})` : ''}` : '';
    const row = (n, v, tag = 'div', cls = '') => `<${tag} class="ax_rw ax_rwn${cls}"><span class="ax_tx"><span class="ax_n">${n}</span></span>${v}</${tag}>`;
    const step = (dv, t) => `<span role="button" tabindex="0" class="ax_ystep na_ph_ystep" data-d="${dv}" aria-label="${dv < 0 ? '한 해 전' : '한 해 뒤'}">${t}</span>`;
    return `${axBar(p, now)}
      ${axTop(axCb('set'))}
      <div class="ax_scroll">${axH1('날짜 및 시간')}
        <div class="ax_card">
          ${row('날짜', `<span class="ax_v cg_num">${esc(day)}</span>`)}
          ${row('시간', `<span class="ax_v cg_num">${esc(clockOf(p, String(now || p.now || '').slice(6, 11)))}</span>`)}
        </div>
        <div class="ax_card"><button type="button" class="ax_rw ax_rwn na_ph_yearshow"><span class="ax_tx"><span class="ax_n">연도 표시</span></span><span class="ax_sw ${on ? 'on' : ''}"></span></button>
          ${on ? row('연도', `<span class="ax_ys">${step(-1, '−')}<b class="cg_num na_ph_yval">${esc(String(P.yearOn(p, m || phoneMeta()) || ''))}</b>${step(1, '+')}</span>`) : ''}</div>
        <div class="ax_foot">연도를 알아야 요일이 맞게 나와요. 연도 없는 이야기만 꺼 주세요.</div>
        <div class="ax_card"><button type="button" class="ax_rw ax_rwn" data-go="setscreenholder"><span class="ax_tx"><span class="ax_n">메신저 시간대</span></span><span class="ax_v">${esc(screenHolderLabel(m) || '미설정')}</span>${ax('chev', 16, '#bfc2c7')}</button></div>
        <div class="ax_foot">캐릭터와 주고받는 메시지의 시간이 누구를 기준으로 하는지 골라 주세요.</div>
        ${(o => `<div class="ax_sec">날짜 읽는 법</div><div class="ax_card"><div class="ax_rw ax_rwn"><span class="ax_tx"><span class="ax_n">순서</span></span><span class="ax_dseg">${[['md', '월.일'], ['dm', '일.월']].map(([v, t]) => `<span role="button" tabindex="0" class="na_ph_dord${o === v ? ' on' : ''}" data-v="${v}">${t}</span>`).join('')}</span></div></div>
        <div class="ax_foot">03.11. → ${o === 'dm' ? '11월 3일' : '3월 11일'}</div>`)(dateOrderOf(m))}
      </div>
      ${axInd()}`;
}
// 설정 › 말투 (docs/mockups/phone-voice A+D): the voice table the translator sends with every translation of the phone's
// apps (p.koVoice:
// { who, style, by }; an old { from, to, style } reads from as who), how each person sounds to others. What 소망 set
// first, with 사람 추가; the translator's (by: 'model') under it, its names a little grey. A row opens the alert to edit
// (and becomes 소망's); slid left, 삭제
export const voiceList = p => (Array.isArray(p?.koVoice) ? p.koVoice : []).map((v, i) => ({ who: String(v?.who ?? v?.from ?? '').trim(), style: String(v?.style || '').trim(), label: String(v?.label || '').trim(), model: v?.by === 'model', i })).filter(v => v.who);
// the list shows a style written by hand as its first two pieces (cut at commas, full stops …) joined with " · ", the
// same shape as the story's labels; a long one ends in … on its one line
export const voiceParts = st => String(st || '').split(/[,.;!?\n，。、；！？·…]+/).map(x => x.trim()).filter(Boolean);
const voiceShort = st => { const ps = voiceParts(st); return `<span class="ax_p ax_kvp">${ps.length ? esc(ps.slice(0, 2).join(' · ')) : '말투 적기'}</span>`; };
// 이야기에서 뽑기 (docs/mockups/phone-voice pickall B): the row on top turns the list into a choice — a circle at each
// row's right (the settings radio), 전체 · 전체 해제 on each section's title, 취소 top right; with someone chosen the row
// reads "N명 뽑기" and runs it (phone.js, pickVoices). pick: the chosen names (lower case), or null when not choosing
Object.assign(AX, { wand: 'M15 4V2M15 10V8M11 6h2M17 6h2M4 20L14 10M19 13v2M18 14h2' });
export function setVoice(p, now, pick = null, busy = false) {
    const rows = voiceList(p), mine = rows.filter(v => !v.model), auto = rows.filter(v => v.model), on = v => !!pick?.has(v.who.toLowerCase());
    const face = v => `${axLetter(v.who, 36)}<span class="ax_tx"><span class="ax_n${v.model ? ' ax_kvauto' : ''}">${esc(v.who)}</span>${v.label ? `<span class="ax_p ax_kvp">${esc(v.label)}</span>` : voiceShort(v.style)}</span>`; // the story's short label (phonetr.js) when it gave one
    const row = v => (pick
        ? `<div role="button" tabindex="0" class="ax_rw na_ph_kvtick" data-n="${esc(v.who)}">${face(v)}<span class="ax_radio${on(v) ? ' on' : ''}">${on(v) ? ax('check', 14, '#fff', 3.4) : ''}</span></div>`
        : swipeRow('kovoice', v.i, `<div role="button" tabindex="0" class="ax_rw na_ph_kvrow" data-i="${v.i}">${face(v)}${axChev}</div>`));
    const sec = (t, g, list) => (pick && list.length
        ? `<div class="ax_sec ax_kvsec">${t}<span role="button" tabindex="0" class="ax_blue ax_kvall na_ph_kvall" data-g="${g}">${list.every(on) ? '전체 해제' : '전체'}</span></div>`
        : `<div class="ax_sec">${t}</div>`);
    const chosen = pick ? rows.filter(on) : [], n = chosen.length, again = n && chosen.every(v => v.style); // all of them have a style already: 다시 추출
    return `${axBar(p, now)}
      ${axTop(axCb('set'), pick ? '<span role="button" tabindex="0" class="ax_blue ax_kvx na_ph_kvx">취소</span>' : '')}
      <div class="ax_scroll">${axH1('말투', rows.length ? `${rows.length}명` : '')}
        <div class="ax_card"><div role="button" tabindex="0" class="ax_rw na_ph_kvpick${busy ? ' on' : ''}"><span class="ax_si" style="background: #8faed1">${ax('wand', 17, '#fff')}</span><span class="ax_tx"><span class="ax_n">${busy ? '추출 중' : n ? `${n}명 ${again ? '다시 ' : ''}추출` : '이야기에서 추출'}</span><span class="ax_p ax_kvp">고른 사람의 말투를 이야기에서 찾아요</span></span>${axChev}</div></div>
        ${sec('내가 정한 말투', 'mine', mine)}
        <div class="ax_card">${mine.map(row).join('')}${pick ? (mine.length ? '' : '<div class="ax_rw ax_rwn"><span class="ax_tx"><span class="ax_p ax_kvp">정한 사람이 없어요</span></span></div>') : '<div role="button" tabindex="0" class="ax_rw ax_rwn" data-go="setvoiceadd"><span class="ax_tx"><span class="ax_n ax_blue">사람 추가</span></span></div>'}</div>
        ${sec('이야기에서 추출한 말투', 'auto', auto)}<div class="ax_card">${auto.length ? auto.map(row).join('') : '<div class="ax_rw ax_rwn"><span class="ax_tx"><span class="ax_p ax_kvp">추출한 사람이 없어요</span></span></div>'}</div>
        <div class="ax_foot">고치면 내가 정한 말투로 옮겨져요.</div>
        <i class="ax_pad"></i>
      </div>
      ${axInd()}`;
}
// 말투 › 사람 추가 (docs/mockups/phone-voice add B): the people the phone shows who aren't in the 말투 table, where each
// shows up (연락처: the contacts app's, so texts and calls too · SNS: its comments), the owner first (나: their own texts and posts are translated in their voice too); chosen ones are added and asked of the story at once (phone.js). 직접 적기 types a name
const VOICE_FROM = ['연락처', 'SNS'];
export function voicePeople(p) {
    const have = new Set(voiceList(p).map(v => v.who.toLowerCase())), gone = new Set(p.hiddenContacts || []), seen = new Map();
    const add = (n, w) => { const name = String(n || '').trim(), k = nameKey(name); if (!k || k === 'me' || k === nameKey(p.owner) || gone.has(k) || have.has(name.toLowerCase())) return; if (!seen.has(k)) seen.set(k, { name, from: new Set() }); seen.get(k).from.add(w); };
    (p.contacts || []).forEach(c => add(c.name, '연락처'));
    (p.threads || []).forEach(t => (t.group ? groupOf(t) : [t.with]).forEach(n => add(n, '연락처')));
    (p.calls || []).forEach(c => add(c.with, '연락처'));
    (p.posts || []).forEach(x => (x.comments || []).forEach(c => add(c.from, 'SNS')));
    const own = String(p.owner || '').trim(), me = own && nameKey(own) !== 'me' && !have.has(own.toLowerCase()) ? [{ name: own, from: '나' }] : [];
    return [...me, ...[...seen.values()].map(x => ({ name: x.name, from: VOICE_FROM.filter(w => x.from.has(w)).join(' · ') })).sort((a, b) => a.name.localeCompare(b.name))];
}
export function setVoiceAdd(p, now, pick = new Set(), busy = false) {
    const ps = voicePeople(p), on = x => pick.has(x.name.toLowerCase()), n = ps.filter(on).length;
    return `${axBar(p, now)}
      ${axTop(axCb('setvoice'))}
      <div class="ax_scroll">${axH1('사람 추가')}
        <div class="ax_card"><div role="button" tabindex="0" class="ax_rw na_ph_kvaddgo${busy ? ' on' : ''}"><span class="ax_si" style="background: #8faed1">${ax('wand', 17, '#fff')}</span><span class="ax_tx"><span class="ax_n">${busy ? '추출 중' : n ? `${n}명 추출` : '이야기에서 추출'}</span><span class="ax_p ax_kvp">고른 사람의 말투를 이야기에서 찾아요</span></span>${axChev}</div></div>
        <div class="ax_sec${ps.length ? ' ax_kvsec' : ''}">폰에 나오는 사람${ps.length ? `<span role="button" tabindex="0" class="ax_blue ax_kvall na_ph_kvaddall">${ps.every(on) ? '전체 해제' : '전체'}</span>` : ''}</div>
        <div class="ax_card">${ps.length ? ps.map(x => `<div role="button" tabindex="0" class="ax_rw na_ph_kvaddtick" data-n="${esc(x.name)}">${axLetter(x.name, 36)}<span class="ax_tx"><span class="ax_n">${esc(x.name)}</span><span class="ax_p ax_kvp">${esc(x.from)}</span></span><span class="ax_radio${on(x) ? ' on' : ''}">${on(x) ? ax('check', 14, '#fff', 3.4) : ''}</span></div>`).join('') : '<div class="ax_rw ax_rwn"><span class="ax_tx"><span class="ax_p ax_kvp">새로 고를 사람이 없어요</span></span></div>'}</div>
        <div class="ax_card"><div role="button" tabindex="0" class="ax_rw ax_rwn na_ph_kvadd"><span class="ax_tx"><span class="ax_n ax_blue">직접 적기</span></span></div></div>
        <div class="ax_foot">말투 목록에 없는 사람만 보여요.</div>
        <i class="ax_pad"></i>
      </div>
      ${axInd()}`;
}
export function setScreenHolderView(p, now, m, back = 'setdate') {
    const selected = screenHolderLabel(m), options = [...screenHolderChoices(m), { name: '', sub: '시간을 잘못 해석할 수 있어요' }];
    return `${axBar(p, now)}${axTop(axCb(back))}<div class="ax_scroll">${axH1('메신저 시간대')}
      <div class="ax_card">${options.map(x => `<button type="button" class="ax_rw ax_rwn na_ph_screenholder" data-n="${esc(x.name)}" aria-pressed="${nameKey(x.name) === nameKey(selected)}"><span class="ax_tx"><span class="ax_n">${esc(x.name || '미설정')}</span><span class="ax_p1">${esc(x.sub)}</span></span>${nameKey(x.name) === nameKey(selected) ? `<span class="ax_radio on">${ax('check', 14, '#fff', 3.4)}</span>` : ''}</button>`).join('')}</div>
      <div class="ax_foot">내가 메시지를 보내고 캐릭터에게 답장을 받았다면, <b>내 페르소나의 현지 시간</b>을 골라 주세요.<br><br>이야기에서 장면이 바뀌면 그 장면을 따라가요.</div></div>${axInd()}`;
}
// 설정 › 위치 정보 (docs/mockups/phone-place B, in the settings app's white cards): the owner's place as a card (the city they are in, the country they
// live in, the zone), then the others like the world clock — the city big, who is there small, the hours apart and their time
const hoursText = h => (h === null || h === undefined ? '—' : !h ? '같음' : `${h > 0 ? '+' : '−'}${Math.floor(Math.abs(h))}시간${Math.abs(h) % 1 ? ` ${Math.round((Math.abs(h) % 1) * 60)}분` : ''}`);
function placeClock(p, now, h) {
    const t = /(\d{2}):(\d{2})$/.exec(String(now || p.now || ''));
    if (!t || h === null || h === undefined) return { time: '', day: '' };
    const min = Number(t[1]) * 60 + Number(t[2]) + Math.round(h * 60), d = Math.floor(min / 1440), mm = ((min % 1440) + 1440) % 1440;
    return { time: clockOf(p, `${String(Math.floor(mm / 60)).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}`), day: d > 0 ? '내일' : d < 0 ? '어제' : '' };
}
// the owner's card and the others: 위치 정보's, and 폰 만들기 준비's step 5 (warn: the line over the card)
function placeBody(p, now, warn = '') {
    const info = placeInfo(p), o = info.owner, man = '<i class="ax_pl_man">수동</i>';
    const opts = Object.entries(COUNTRIES).map(([k, v]) => `<option value="${k}" ${k === o.lives ? 'selected' : ''}>${esc(v)}</option>`).join('') + (o.lives && !COUNTRIES[o.lives] ? `<option value="${esc(o.lives)}" selected>${esc(o.lives)}</option>` : '');
    const row = x => { const c = placeClock(p, now, x.hours); return `<div class="ax_swp"><button type="button" class="ax_swdel na_ph_pldrop" data-n="${esc(x.name)}">${ax('trash2', 21, 'currentColor', 2)}<span>빼기</span></button><div role="button" tabindex="0" class="ax_rw ax_pl_row na_ph_plrow" data-n="${esc(x.name)}"><span class="ax_pl_l"><b>${esc(x.city || '모르는 곳')}</b><small>${esc(x.name)}${c.day ? ` · ${c.day}` : ''}${x.manual ? ` ${man}` : ''}</small></span><span class="ax_pl_r"><b class="cg_num">${hoursText(x.hours)}</b>${c.time ? `<small class="cg_num">${esc(c.time)}</small>` : ''}</span></div></div>`; };
    const asks = Array.isArray(p.where?.ask) ? p.where.ask.filter(Boolean) : [];
    const w = warn || (info.failed ? '자동으로 못 읽었어요 · 직접 정하거나 연동해 주세요' : '');
    return `${w ? `<div class="ax_pl_warn">${ax('info', 16, '#8a6a1f', 2.2)}<span>${esc(w)}</span></div>` : ''}
        <div class="ax_pl_hero">
          <span class="ax_pl_k">${esc(o.name || '')} · 지금 있는 곳</span>
          <div role="button" tabindex="0" class="ax_pl_city na_ph_plcity" data-n="${esc(o.name || '')}"><b>${esc(o.city || '도시 정하기')}</b>${o.cityManual ? man : ''}${ax('pen', 15, '#b4bac3', 2.2)}</div>
          <div class="ax_pl_chips">
            <div class="ax_pl_chip"><span>사는 나라</span><b>${esc(COUNTRIES[o.lives] || o.lives || '정하기')}${o.livesManual ? man : ''}</b><select class="na_ph_plives ax_sel" aria-label="사는 나라">${o.lives ? '' : '<option value="" selected>정하기</option>'}${opts}</select></div>
            <div class="ax_pl_chip"><span>시간대</span><b>${esc(o.tz || '—')}</b></div>
          </div>
        </div>
        ${asks.length ? `<div class="ax_sec">주인인지 몰라요</div><div class="ax_card">${asks.map(n => `<div role="button" tabindex="0" class="ax_rw na_ph_plask" data-n="${esc(n)}"><span class="ax_si" style="background: #f3e8c9">${ax('info', 17, '#8a6a1f', 2.2)}</span><span class="ax_tx"><span class="ax_n">${esc(n)}</span><span class="ax_p1">${esc(o.name || p.owner)}인가요? · 눌러서 답하기</span></span>${axChev}</div>`).join('')}</div>` : ''}
        <div class="ax_sec">다른 사람</div>
        ${info.people.length ? `<div class="ax_card ax_pl_list">${info.people.map(row).join('')}</div>` : '<div class="ax_card ax_pl_list"><div class="ax_pl_none">아직 읽은 사람이 없어요</div></div>'}
        <div class="ax_foot">눌러서 도시를 바꾸고, 왼쪽으로 밀어서 뺄 수 있어요.</div>`;
}
export function setPlace(p, now, m, ui = {}) {
    return `${axBar(p, now)}
      ${axTop(axCb('set'))}
      <div class="ax_scroll">${axH1('위치 정보')}
        ${placeBody(p, now)}
        <div class="ax_card ax_pl_act"><div role="button" tabindex="0" class="ax_rw ax_rwn na_ph_plread${ui.placeReading ? ' on' : ''}"><span class="ax_tx"><span class="ax_n ${ui.placeReading ? 'ax_pl_busy' : 'ax_blue'}">${ui.placeReading ? `${busyHtml} 연동하는 중` : 'AI로 연동'}</span></span></div></div>
        <i class="ax_pad"></i>
      </div>
      ${axInd()}`;
}
// 폰 만들기 준비 (docs/mockups/phone-premake/real.cjs): before a phone is made, top to bottom — 1~4 what the reading reads
// (인물 정보, 참고 로어북, 용어집, 날짜), then 위치 연동 (the model, once), then 5 위치 and 6 이야기 연도 to check, then make.
// p: the phone being made (phonePre) once linked, else the profile draft. ui: { pre, open, profile, lore, gloss, order,
// holder, stale, linking, making }
export function prepScreen(p, now, m, ui = {}) {
    const row = (n, v = '', cls = '', tag = 'button') => `<${tag}${tag === 'button' ? ' type="button"' : ''} class="ax_rw ax_rwn${cls ? ` ${cls}` : ''}"><span class="ax_tx"><span class="ax_n">${n}</span></span>${v}</${tag}>`;
    const val = (t, chev = true) => `<span class="ax_v">${esc(t)}</span>${chev ? axChev : ''}`;
    const blue = (t, cls, off = false) => `<div class="ax_card"><button type="button" class="ax_rw ax_rwn ${cls}"${off ? ' disabled' : ''}><span class="ax_tx"><span class="ax_n ${off ? 'ax_prep_off' : 'ax_blue'}">${t}</span></span></button></div>`;
    const wait = (n, sub) => `<div class="ax_card"><div class="ax_rw ax_rwn"><span class="ax_tx"><span class="ax_n ax_prep_wait">${n}</span><span class="ax_p ax_prep_sub">${sub}</span></span></div></div>`;
    const seg = `<span class="ax_dseg">${[['md', '월.일'], ['dm', '일.월']].map(([v, t]) => `<span role="button" tabindex="0" class="na_ph_dord${ui.order === v ? ' on' : ''}" data-v="${v}">${t}</span>`).join('')}</span>`;
    // 1 · 초안 모델 first (docs/mockups/phone-prep-open steps): everything under it waits for it, the model reads the rest
    const draft = ui.draft !== false;
    const model = `<div class="ax_sec">1 · 초안 모델</div><div class="ax_card">${row('초안 모델', draft ? val(ui.draftName || '') : `<span class="ax_v"><span class="ax_blue">정하기</span></span>${axChev}`, 'na_ph_prepdraft')}</div>
        <div class="ax_foot">폰을 채우고 반영하는 모델이에요. 확장 설정 › AI 모델과 같아요.</div>`;
    const steps = `
        <div class="ax_sec">2 · 인물 정보</div><div class="ax_card">${row('프로필 연동', val(ui.profile || '연결 안 함'), 'na_ph_prepprofile')}</div>
        <div class="ax_sec">3 · 참고 로어북 (선택)</div><div class="ax_card">${row('참고 로어북', val(ui.lore || '없음'), 'na_ph_makelore')}</div>
        <div class="ax_foot">안 고르면 아카이브와 본문만 읽어요.</div>
        <div class="ax_sec">4 · 용어집</div><div class="ax_card">${row('번역 용어집', val(ui.gloss ? `${ui.gloss}개` : '없음'), 'na_ph_gloss')}</div>
        <div class="ax_foot">적어두면 이름이 그대로 나와요.</div>
        <div class="ax_sec">5 · 날짜</div><div class="ax_card">${row('날짜 읽는 법', seg, '', 'div')}${row('메신저 시간대', val(ui.holder || '미설정'), 'na_ph_prepholder')}</div>`;
    const sum = [ui.profile || '인물 정보 없음', ui.lore && ui.lore !== '없음' ? `로어북 ${ui.loreN}권` : '로어북 없음', `용어 ${ui.gloss || 0}개`, ui.order === 'dm' ? '일.월' : '월.일', ui.holder || '메신저 미설정'].join(' · ');
    const link = ui.linking ? `${busyHtml} 연동하는 중` : '';
    let body;
    if (!ui.pre) {
        body = `${steps}
        <div class="ax_foot">위치는 1~5를 읽어서 정해요.</div>
        <div class="ax_prep_gap"></div>${blue(draft ? link || '다음 · 위치 연동' : '초안 모델을 먼저 정해 주세요', 'na_ph_preplink', ui.linking || !draft)}
        <div class="ax_sec">6 · 위치</div>${wait('위치', '위 단계를 마치면 열려요 · 연동한 뒤 직접 고칠 수 있어요')}
        <div class="ax_sec">7 · 이야기 연도</div>${wait('연도', '위치 다음에 정해요')}
        <div class="ax_prep_gap"></div>${blue('이대로 폰 만들기', 'na_ph_prepmake', true)}`;
    } else {
        const o = placeInfo(p).owner, on = !p.noYear;
        const warn = ui.stale === 'profile' ? '인물 정보가 바뀌었어요. 위치를 다시 연동해 주세요.' : ui.stale === 'lore' ? '참고 로어북이 바뀌었어요. 위치를 다시 연동해 주세요.' : !o.city || !o.tz ? '이야기에서 불러오지 못했어요. 폰 주인의 위치를 적어 주세요.' : '';
        const step = (dv, t) => `<span role="button" tabindex="0" class="ax_ystep na_ph_ystep" data-d="${dv}" aria-label="${dv < 0 ? '한 해 전' : '한 해 뒤'}">${t}</span>`;
        body = `${ui.open ? `${steps}<div class="ax_card">${row('2~5 단계', val('접기'), 'na_ph_prepopen')}</div>` : `<div class="ax_card">${row('2~5 단계', val('다시 보기'), 'na_ph_prepopen')}</div>`}
        <div class="ax_foot">${ui.open ? '' : `${esc(sum)}<br>`}바꾸면 위치를 다시 연동해요.</div>
        <div class="ax_sec">6 · 위치</div>
        ${placeBody(p, now, warn)}
        ${ui.stale || !o.city || !o.tz || placeInfo(p).failed ? blue(link || '다시 연동', 'na_ph_preplink', ui.linking) : ''}
        <div class="ax_sec">7 · 이야기 연도</div>
        <div class="ax_card"><button type="button" class="ax_rw ax_rwn na_ph_yearshow"><span class="ax_tx"><span class="ax_n">연도 표시</span></span><span class="ax_sw ${on ? 'on' : ''}"></span></button>
          ${on ? row('연도', `<span class="ax_ys">${step(-1, '−')}<b class="cg_num na_ph_yval">${esc(String(P.yearOn(p, m || phoneMeta()) || ''))}</b>${step(1, '+')}</span>`, '', 'div') : ''}</div>
        <div class="ax_foot">연도를 알아야 요일이 맞게 나와요. 연도 없는 이야기만 꺼 주세요.</div>
        <div class="ax_prep_gap"></div>${blue(ui.making ? `${busyHtml} 폰 만드는 중` : draft ? '이대로 폰 만들기' : '초안 모델을 먼저 정해 주세요', 'na_ph_prepmake', ui.linking || ui.making || !draft)}`;
    }
    return `${axBar(p, now)}
      ${axTop(`<button type="button" class="ax_cb na_ph_prepclose" aria-label="닫기">${ax('back', 18, 'currentColor', 2.3)}</button>`)}
      <div class="ax_scroll">${axH1('폰 만들기 준비')}
        <div class="ax_foot ax_prep_lead">${esc(p.owner)}의 폰을 위에서부터 채우고 만들어요.</div>
        ${model}
        <div class="${draft ? '' : 'ax_prep_dim'}">${body}</div>
        ${ui.noArch ? `<div class="ax_sec">아직 아카이브가 없어요</div><div class="ax_card"><button type="button" class="ax_rw ax_rwn na_ph_gocompress"><span class="ax_tx"><span class="ax_n ax_blue">압축하기</span></span></button></div><div class="ax_foot">압축해 두면 폰이 더 정확하고 싸게 만들어져요.</div>` : ''}
        <i class="ax_pad"></i>
      </div>
      ${axInd()}`;
}
// 초안 모델 (docs/mockups/phone-prep-open draftset C): the model in use as a card (its name, the way · address, the last
// test that answered), 연결 테스트, then what to change — the same values as 확장 설정 › AI 모델 › 초안 모델. d from phone.js
export function setDraft(p, now, d = {}, back = 'prep') {
    const row = (n, v, k) => `<div role="button" tabindex="0" class="ax_rw ax_rwn na_ph_drset" data-k="${k}"><span class="ax_tx"><span class="ax_n">${n}</span></span><span class="ax_v">${esc(v)}</span>${axChev}</div>`;
    const way = { custom: '커스텀 API', vertex: 'Gemini · Vertex AI', source: '실리 연결' }[d.mode] || '쓰지 않음', on = ['custom', 'vertex', 'source'].includes(d.mode);
    const sub = d.mode === 'custom' ? [way, d.host].filter(Boolean).join(' · ') : d.mode === 'vertex' ? [way, d.vxLocation].filter(Boolean).join(' · ') : d.mode === 'source' ? [way, d.sourceName].filter(Boolean).join(' · ') : '정하면 폰을 채우고 반영할 수 있어요';
    const fields = d.mode === 'custom' ? `${row('모델', d.model || '', 'model')}${row('주소', d.url || '정하기', 'url')}${row('API 키', d.keyTail || '없음', 'key')}${row('형식', { openai: 'OpenAI 호환', anthropic: 'Anthropic' }[d.fmt] || '주소 보고 자동', 'fmt')}`
        : d.mode === 'vertex' ? `${row('모델', d.vxModel || '', 'vxModel')}${row('지역', d.vxLocation || '실리 설정 따라', 'vxLocation')}`
        : d.mode === 'source' ? `${row('연결 종류', d.sourceName || '고르기', 'source')}${row('모델', d.stModel || '', 'stModel')}` : '';   // 실리 연결: 키 · 주소는 실리에 넣어 둔 것을 써요
    return `${axBar(p, now)}
      ${axTop(axCb(back))}
      <div class="ax_scroll">${axH1('초안 모델')}
        <div class="ax_card ax_drnow"><div class="dk">지금 쓰는 모델</div><b>${esc(on ? d.label || '' : '없음')}</b><div class="ds">${esc(sub)}</div>${on && d.okAt ? `<em>연결 확인됨 · ${esc(d.okAt)}</em>` : ''}</div>
        ${on ? `<div class="ax_card"><div role="button" tabindex="0" class="ax_rw ax_rwn na_ph_drtest"><span class="ax_tx"><span class="ax_n ax_blue">연결 테스트</span></span></div></div>` : ''}
        <div class="ax_sec">바꾸기</div>
        <div class="ax_card">${row('방식', way, 'mode')}${fields}</div>
        <div class="ax_foot">폰을 채우고 반영하는 모델이에요. 확장 설정 › AI 모델 › 초안 모델과 같은 값이에요.${d.mode === 'source' ? ' 키와 주소는 실리의 API 연결에 넣어 둔 것을 써요.' : ''}</div>
        <i class="ax_pad"></i>
      </div>
      ${axInd()}`;
}
// 초안 모델 › 모델: the models the address (or SillyTavern's Vertex) lists, one to pick — never typed
// ids: 모델 id들, 또는 [{ id, l }] (연결 종류처럼 이름이 따로 있는 것) · title: 화면 이름
export function setDraftModels(p, now, ids = [], cur = '', reload = false, title = '모델') {
    ids = ids.map(x => (typeof x === 'string' ? { id: x, l: x } : x));
    return `${axBar(p, now)}
      ${axTop(axCb('setdraft'))}
      <div class="ax_scroll">${axH1(title, ids.length ? `${ids.length}개` : '')}
        ${reload ? '<div class="ax_card"><div role="button" tabindex="0" class="ax_rw ax_rwn na_ph_drload"><span class="ax_tx"><span class="ax_n ax_blue">목록 다시 불러오기</span></span></div></div>' : ''}
        <div class="ax_card">${ids.length ? ids.map(({ id, l }) => `<div role="button" tabindex="0" class="ax_rw ax_rwn na_ph_drpick" data-id="${esc(id)}"><span class="ax_tx"><span class="ax_n">${esc(l)}</span></span>${id === cur ? `<span class="ax_radio on">${ax('check', 14, '#fff', 3.4)}</span>` : ''}</div>`).join('') : `<div class="ax_rw ax_rwn"><span class="ax_tx"><span class="ax_p ax_kvp">${title === '모델' ? '불러온 모델이 없어요' : '고를 것이 없어요'}</span></span></div>`}</div>
        <i class="ax_pad"></i>
      </div>
      ${axInd()}`;
}
export function setTheme(p, now) {
    const mini = gray => `<span class="ax_mini"><i class="b1" ${gray ? 'style="opacity: 0.75"' : ''}></i><i class="b2" ${gray ? 'style="opacity: 0.75"' : ''}></i><i class="w" style="left: 8px"></i><i class="w" style="left: 58px"></i><span class="g">${(gray ? Array(8).fill('rgba(255, 255, 255, 0.5)') : ['#e8b8a8', '#eceef2', '#ead69c', '#acc9ad', '#e2b3c3', '#a8c1df', '#bdb1db', '#bcc0c6']).map(c => `<i style="background: ${c}"></i>`).join('')}</span><i class="d"></i></span>`;
    const opt = (v, label) => { const on = (p.theme === 'gray') === (v === 'gray'); return `<button type="button" class="ax_tp na_ph_theme" data-v="${v}">${mini(v === 'gray')}<span>${label}</span><span class="ax_radio ${on ? 'on' : ''}">${on ? ax('check', 14, '#fff', 3.4) : ''}</span></button>`; };
    return `${axBar(p, now)}
      ${axTop(axCb('set'))}
      <div class="ax_scroll">${axH1('테마')}<div class="ax_card ax_themes">${opt('gel', '컬러 젤')}${opt('gray', '화이트 그레이')}</div><div class="ax_foot">홈 화면과 잠금화면에 쓰여요.</div></div>
      ${axInd()}`;
}
// 다시 만들기: the apps ticked are made again from the whole story; the rest stay
// apps made by their own request (채우기), offered alongside
export const REMAKE_MORE = ['money', 'voice', 'invest', 'life', 'delivery', 'screen'];
// (지도: 홈의 지도 아이콘과 같은 접힌 지도 · 같은 초록)
Object.assign(AX, { foldmap: 'M9 4L4 6v14l5-2 6 2 5-2V4l-5 2zM9 4v14M15 6v14' });
const REMAKE_IC = { screen: ['#7f9cd6', 'sandglass'], life: ['#3b4a8f', 'clock'], delivery: ['#2ac1bc', 'save'], invest: ['#73998a', 'card'], money: ['#6f86b3', 'card'], voice: ['#c9a581', 'mic'], msg: ['#89b892', 'cmt'], call: ['#89b892', 'call'], photo: ['#d89f98', 'photo'], note: ['#dcc680', 'pen'], search: ['#8faed1', 'search'], cal: ['#d494a7', 'cal'], sns: ['#d494a7', 'heart'], mail: ['#8faed1', 'mail'], diary: ['#a699c9', 'compose'], map: ['#93ba97', 'foldmap'] };
export function setRemake(p, now, ui, mForRemake = {}) {
    const all = [...Object.keys(REMAKE), ...REMAKE_MORE], n = ui.remake.size;
    return `${axBar(p, now)}
      ${axTop(axCb('set'))}
      <div class="ax_scroll">
        ${axH1('다시 만들기', n ? `${n}개 고름` : '')}
        <div class="ax_card">
          <button type="button" class="ax_rw ax_rwn ax_rmall"><span class="ax_tx"><span class="ax_n ax_blue">${n === all.length ? '모두 풀기' : '모두 고르기'}</span></span></button>
        </div>
        <div class="ax_card">${all.map(k => { const on = ui.remake.has(k); return `
          <button type="button" class="ax_rw ax_rmpick" data-k="${k}"><span class="ax_si" style="background: ${REMAKE_IC[k][0]}">${ax(REMAKE_IC[k][1], 17, '#fff')}</span><span class="ax_tx"><span class="ax_n">${APPS[k]}</span></span><span class="ax_radio ${on ? 'on' : ''}">${on ? ax('check', 14, '#fff', 3.4) : ''}</span></button>`; }).join('')}</div>
        ${ui.remake.has('invest') ? `<div class="ax_card"><label class="ax_rw ax_rwn"><span class="ax_tx"><span class="ax_n">투자 기준일</span></span><input type="date" class="ax_in ax_investdate" aria-label="투자 기준일" value="${esc(P.investmentDate(mForRemake,p))}"></label></div>` : ''}
        <div class="ax_foot">고른 앱만 새로 채워요.</div>
        <div class="ax_card"><button type="button" class="ax_rw ax_rwn na_ph_setremake" ${n ? '' : 'disabled'}><span class="ax_tx"><span class="ax_n ${n ? 'ax_red' : 'ax_off'}">${n ? `${n}개 다시 만들기` : '앱을 골라 주세요'}</span></span></button></div>
        <i class="ax_pad"></i>
      </div>
      ${axInd()}`;
}
// 인물: whose phone this is; a person only the lorebook knows goes in at the bottom
export function setWho(p, now, m) {
    const names = peopleList(m);
    return `${axBar(p, now)}
      ${axTop(axCb('set'))}
      <div class="ax_scroll">
        ${axH1('인물', `${names.length}명`)}
        <div class="ax_card">${names.map(n => { const on = nameKey(n) === nameKey(p.owner); return `
          <button type="button" class="ax_rw ax_whopick" data-n="${esc(n)}">${axFace(n, 40)}<span class="ax_tx"><span class="ax_n">${esc(n)}</span><span class="ax_p1">${m.phones?.[nameKey(n)] ? '폰 있음' : '아직 폰 없음'}</span></span>${on ? `<span class="ax_radio on">${ax('check', 14, '#fff', 3.4)}</span>` : ''}</button>`; }).join('')}</div>
        <div class="ax_sec">로어북에만 있는 인물</div>
        <div class="ax_card"><div class="ax_rw ax_rwn ax_add na_ph_addbox"><input type="text" class="ax_in na_ph_addname" placeholder="이름" enterkeyhint="done"><button type="button" class="ax_addok na_ph_addok">넣기</button></div></div>
        <i class="ax_pad"></i>
      </div>
      ${axInd()}`;
}
// 참고 로어북: each book with its switch; › opens its entries, each with its own tick
export function setLore(p, now, m, ui) {
    const on = phoneLore(m), all = ctx().getWorldInfoNames?.() || [];
    const book = b => {
        const picked = on.includes(b), off = loreOff(m, b), ents = ui.loreEnts.get(b), open = ui.loreExp.has(b);
        const part = picked && off.size, onN = ents ? ents.filter(e => !off.has(e.uid)).length : 0;
        return `
          <div class="ax_rw ax_rwn ax_lb">
            <button type="button" class="ax_lbx ${open ? 'on' : ''}" data-b="${esc(b)}" aria-label="${open ? '항목 닫기' : '항목 보기'}" aria-expanded="${open}">${ax('chev', 15, '#9aa1ab', 2.4)}</button>
            <span class="ax_tx"><span class="ax_n">${esc(b)}</span>${part ? `<span class="ax_p1">${ents ? `${onN}/${ents.length}개` : '일부'} 읽어요</span>` : ''}</span>
            <button type="button" class="ax_sw ax_lbon ${picked ? 'on' : ''} ${part ? 'part' : ''}" data-b="${esc(b)}" aria-label="${esc(b)} ${picked ? '끄기' : '켜기'}"></button>
          </div>
          ${open ? (!ents ? `<div class="ax_rw ax_rwn ax_le"><span class="ax_tx"><span class="ax_p1">${busyHtml} 항목 읽는 중</span></span></div>` : ents.length ? ents.map(e => { const y = picked && !off.has(e.uid); return `
          <button type="button" class="ax_rw ax_rwn ax_le" data-b="${esc(b)}" data-u="${esc(e.uid)}"><span class="ax_radio ${y ? 'on' : ''}">${y ? ax('check', 14, '#fff', 3.4) : ''}</span><span class="ax_tx"><span class="ax_n">${esc(e.title)}</span></span>${e.always ? '<span class="ax_v">항상</span>' : ''}</button>`; }).join('') : '<div class="ax_rw ax_rwn ax_le"><span class="ax_tx"><span class="ax_p1">쓸 수 있는 항목이 없어요</span></span></div>') : ''}`;
    };
    return `${axBar(p, now)}
      ${axTop(axCb('set'))}
      <div class="ax_scroll">
        ${axH1('참고 로어북', on.length ? `${on.length}권 켜짐` : '')}
        ${all.length ? `<div class="ax_card ax_lbs">${all.map(book).join('')}</div>` : '<div class="ax_empty">로어북이 없어요</div>'}
        <div class="ax_foot">이 채팅의 모든 폰이 같이 읽어요 · 2만 토큰까지 통째로</div>
        <i class="ax_pad"></i>
      </div>
      ${axInd()}`;
}
// the camera's place: only the scene now — a status window on the newest shown message (or the newest character reply),
// none from further back or hidden by a compression; and only the owner's own scene (statusAt: home, or the city they
// are in), not the other end of a call
function camPlace(p) {
    const chat = ctx().chat || [], t = recentTrackers(1, { visibleOnly: true })[0];
    if (!t?.place) return null;
    const shown = [...chat.keys()].filter(i => chat[i] && !chat[i].is_system), last = shown.at(-1), reply = shown.filter(i => !chat[i].is_user).at(-1);
    if (t.i !== last && t.i !== reply) return null;
    const st = P.statusAt(p);
    if (!st || st.i !== t.i) return null;
    const here = String(placeInfo(p).owner?.city || '').trim().toLowerCase();
    return st.home || (st.known && here && String(st.city || '').trim().toLowerCase() === here) ? t : null;
}
export function camScreen(p, now, k, busy) {
    const shot = k >= 0 ? p.photos[k] : null, last = p.photos[p.photos.length - 1], th = shot || last;
    const t = camPlace(p);
    const modes = '<div class="ax_modes"><span>동영상</span><span class="on">사진</span><span>인물</span></div>';
    const bar = `<div class="ax_cbar"><button type="button" class="ax_cthumb" data-go="photo" aria-label="사진" style="--axbg: ${axFlat(th?.mood || 'green')}">${th?.img ? `<img src="${esc(th.img)}" alt="">` : ''}</button><button type="button" class="ax_shut na_ph_shutter" aria-label="찍기" ${busy ? 'disabled' : ''}><span>${busy ? busyHtml : ''}</span></button><span class="ax_flip" aria-hidden="true">${ax('flip', 22, '#fff')}</span></div>`;
    const top = pill => `<div class="ax_camtop">${ax('bolt', 22, '#fff')}<span class="ax_pill">${pill}</span><button type="button" class="ax_back" data-go="home" aria-label="닫기">${ax('x', 22, '#fff', 2.4)}</button></div>`;
    if (shot) return `${axBar(p, now, '#fff')}
      ${top('사진에 넣었어요')}
      <div class="ax_shot" style="background: ${axFlat(shot.mood)}">${shot.img ? `<img src="${esc(shot.img)}" alt="">` : ax('photo', 64, 'rgba(255, 255, 255, 0.7)', 1.2)}
        <div class="ax_sheet"><small>방금 찍은 사진</small><p>${esc(shot.caption)}</p>${shot.ko && koOn() ? `<div class="ax_k">${esc(shot.ko)}</div>` : ''}
          <div class="ax_btns">${drawBtn(p, k, 'ax_camdraw')}<button type="button" data-go="photoone" data-i="${k}">사진</button><button type="button" data-go="cam">다시 찍기</button></div></div></div>
      ${modes}${bar}${axInd('#fff')}`;
    return `${axBar(p, now, '#fff')}
      ${top(busy ? '찍는 중…' : `지금 장면 · ${esc(fmtDate(p, now, true))} ${esc(fmtTime(p, now))}`)}
      <div class="ax_vf"><i class="ax_scene" style="background: radial-gradient(60% 50% at 30% 35%, #f2c08f 0, transparent 60%), radial-gradient(50% 45% at 75% 60%, #8a5a7a 0, transparent 65%), linear-gradient(170deg, ${AX_MOOD[last?.mood || 'warm']})"></i>
        <i class="ax_gl" style="left: 33.3%; top: 0; bottom: 0; width: 1px"></i><i class="ax_gl" style="left: 66.6%; top: 0; bottom: 0; width: 1px"></i><i class="ax_gl" style="top: 33.3%; left: 0; right: 0; height: 1px"></i><i class="ax_gl" style="top: 66.6%; left: 0; right: 0; height: 1px"></i>
        <i class="ax_focus"></i>${t?.place ? `<span class="ax_hint">${esc(t.place)}</span>` : ''}<span class="ax_zoom"><span>.5</span><span class="on">1×</span><span>2</span></span></div>
      ${modes}${bar}${axInd('#fff')}`;
}

// 지도: where the owner was, newest first — the visits the making and the reflections read (p.visits; the archive's
// headings are not read here: they doubled the visits and took time spans for places), one row a place (nameKey), grouped by the city it is in: how many times, and who was there (the
// visits' "with"; a name with them at every place says nothing and is left out). No AI here
// 과 / 와 after a name: by its Korean spelling (the glossary's, if there is one); a Latin name ending in l, m, n reads with
// a final consonant (Ren → 렌과), the others without (Ivo → 이보와)
const waOf = (m, n) => { const ko = glossaryEntries(m).find(e => e.src.toLowerCase() === String(n).toLowerCase())?.ko || String(n), c = ko.charCodeAt(ko.length - 1);
    return (c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : /[lmn]$|ng$/i.test(ko)) ? '과' : '와'; };
// story times ("MM-DD HH:MM") in story order, not as text: 01-02 after 12-30 once the year turns (byStory, as axNewest)
const storyCmp = now => byStory(now, x => x);
// one place and the part of it ("Mara's Apartment, Bedroom" → the apartment, its bedroom): rooms of one place are one
// place on the map (one pin, one row with its rooms under it)
export const siteOf = place => { const t = String(place || '').trim(), m = /^(.{2,}?)(?:,\s+| [-–—] )(.+)$/.exec(t); return m ? [m[1].trim(), m[2].trim()] : [t, '']; };
// a home by its name: "<someone>'s apartment / house / home …", "<someone>네 집", 집 · 자택 · 우리 집 (the visit's own home mark first)
const HOME_EN = /^(.+?)['’]s\s+(?:apartment|apt\.?|flat|house|home|place|room|bedroom|studio|loft|condo|dorm|villa|cottage)\b/i;
const HOME_KO = /^(?:(.+?)(?:네|의)\s*)?(?:집|자택|본가|원룸|오피스텔|아파트)$/;
export const homeWho = place => { const t = siteOf(place)[0], e = HOME_EN.exec(t), k = HOME_KO.exec(t); return e ? e[1].trim() : k ? (k[1] || '').trim() || '~' : null; };
// a person's neighbourhood set by hand (설정 › 위치 정보 › 사는 동네): { [nameKey]: { city, hood } }; their home goes there
// a neighbourhood's words (지도 표 HINT) for the tile map's middle: its row in that town, else the name as it is
// the words a town's visits give the map (which neighbourhood's map, where the tile map starts): each visit's area first
// (구 · 동네 the reflection reads: "강서구" → the table's row that has 강서 → 화곡), then the places' own names
const areaWords = (city, area) => { const t = String(townKo(city)).toLowerCase(), a = String(area || '').toLowerCase().trim(); if (!a) return [];
    const a2 = a.replace(/\s*(구|동|군|읍|면|区|區|-gu|-ku|-dong|bezirk|borough|district|arrondissement)$/u, '').replace(/^(bezirk|borough of|district of)\s+/u, ''), mine = HINT.map((h, k) => [h, k]).filter(([h]) => h[0].split(' · ').includes(t));
    // the word itself, then without its 구 · 区 · Bezirk, then the longest row word inside it ("Bezirk Mitte" → mitte)
    let k = (mine.find(([h]) => h[1].includes(a)) || mine.find(([h]) => a2.length >= 2 && h[1].includes(a2)) || [])[1] ?? -1;
    if (k < 0) { let best = 2; for (const [h, i] of mine) for (const w of h[1]) if (w.length > best && new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'u').test(a)) { best = w.length; k = i; } }   // a whole word ("bezirk mitte" → mitte, never west in westend)
    return k >= 0 ? [HINT[k][3], ...HINT[k][1], area] : [area]; };
export const rowWords = (city, rows) => [...new Set([...rows.flatMap(r => areaWords(city, r.area)), ...rows.map(r => r.place)])];
export const hoodWords = (city, hood) => { if (!hood) return []; const t = String(townKo(city)).toLowerCase(), k = HINT.findIndex(h => h[3] === hood && h[0].split(' · ').includes(t)); return k >= 0 ? [HINT[k][3], ...HINT[k][1]] : [hood]; };
// the neighbourhoods one can pick for a town: its rows in the table (their names)
export const townHoods = city => { const i = city ? townPlace(city) : -1; return i >= 0 ? placeHoods(i).map(k => HINT[k][3]) : []; };
export const homeHoodOf = (p, who) => { const w = nameKey(who === '~' ? p.owner : who), f = x => x.split(/\s+/)[0];   // "Mara's" is Mara Kim's
    const hs = p.homeHoods || {}, k = Object.keys(hs).find(x => x === w || f(x) === w || f(w) === x); return k ? hs[k] : null; };
function mapPlaces(m, p) {
    const gone = new Set(p.hiddenPlaces || []), rows = new Map(), cmp = storyCmp(p.now);
    const row = place => { const k = nameKey(place); if (!rows.has(k)) rows.set(k, { place, vn: 0, with: [], parts: [], city: '', last: '', day: '', time: '', date: '' }); return rows.get(k); };
    for (const v of p.visits || []) {
        if (!v?.place || gone.has(nameKey(v.place))) continue;
        const [site, part] = siteOf(v.place);
        if (gone.has(nameKey(site))) continue;
        const r = row(site); r.vn++; if (v.home) r.home = true;
        if (part && !r.parts.some(x => nameKey(x) === nameKey(part))) r.parts.push(part);
        if (v.area && (!r.area || !r.home)) r.area = String(v.area);
        for (const n of v.with || []) if (!r.with.some(w => nameKey(w) === nameKey(n))) r.with.push(n);
        const t = String(v.time || '');
        if (v.city && (!r.city || cmp(t, r.last) >= 0)) r.city = v.city;
        if (!r.last || cmp(t, r.last) > 0) Object.assign(r, { last: t, day: t.slice(0, 5), date: '', time: fmtTime(p, t) });
    }
    const all = [...rows.values()].map(r => ({ ...r, n: r.vn })).sort((a, b) => cmp(b.last || '', a.last || ''));
    // a place with no city of its own: the city it is, when it is one the visits name
    const cities = new Map(all.filter(r => r.city).map(r => [nameKey(r.city), r.city]));
    for (const r of all) if (!r.city && cities.has(nameKey(r.place))) r.city = cities.get(nameKey(r.place));
    const always = all.length > 1 ? new Set(all[0].with.map(nameKey).filter(k => all.every(r => r.with.some(w => nameKey(w) === k)))) : new Set();
    for (const r of all) r.with = r.with.filter(w => !always.has(nameKey(w)));
    // the owner's home: one row a home, never counted — the one they live in now is the newest home visit, a home they
    // moved out of stays as 예전 집
    const now = nameKey(siteOf(homeOf(p)?.place || '')[0]);
    for (const r of all) r.home = r.home ? (nameKey(r.place) === now ? 'now' : 'old') : '';
    // someone's home by its name, set to a neighbourhood by hand: its map is that neighbourhood
    for (const r of all) { const w = homeWho(r.place), h = w !== null ? homeHoodOf(p, w) : null; if (h && (!r.city || nameKey(r.city) === nameKey(h.city) || townPlace(r.city) === townPlace(h.city))) { r.hood = h.hood; r.city ||= h.city; } }
    return all;
}
const homeOf = p => (p.visits || []).filter(x => x?.home && x.place).at(-1);
// the month's outings, one a place a day: the visits (their day); a day
// at home is no outing
function mapDays(m, p, pl) {
    const gone = new Set([...(p.hiddenPlaces || []), ...(p.visits || []).filter(x => x?.home && x.place).map(x => nameKey(siteOf(x.place)[0]))]), seen = new Set(), out = [], city = new Map(pl.map(r => [nameKey(r.place), r.city]));
    const add = (place, c, day) => { const k = `${nameKey(place)}|${day}`; if (!/^\d{2}-\d{2}$/.test(day) || seen.has(k) || gone.has(nameKey(place))) return; seen.add(k); out.push({ place, city: c || city.get(nameKey(place)) || '', day }); };
    for (const v of p.visits || []) if (v?.place) add(siteOf(v.place)[0], v.city, String(v.time || '').slice(0, 5));
    for (const r of pl) add(r.place, r.city, r.day || '');
    return out;
}
// the month strip card: several towns (a block a stay, the town's name on it), one town (a block for days out in a
// row, darker the busier, the busiest named by their place), or the same few places (with the longest stay-in named)
function mapStrip(p, now, m, pl, sel) {
    const all = mapDays(m, p, pl);
    if (!all.length) return '';
    const nowP = parts(now), latest = all.map(x => x.day).sort(storyCmp(p.now)).at(-1);
    const mo = all.some(x => nowP && Number(x.day.slice(0, 2)) === nowP.mo) ? nowP.mo : Number(latest.slice(0, 2));
    const month = all.filter(x => Number(x.day.slice(0, 2)) === mo), d = x => Number(x.day.slice(3));
    const days = new Date(Date.UTC(Number(P.yearOn(p, m || phoneMeta())) || 2001, mo, 0)).getUTCDate(), today = nowP && nowP.mo === mo ? nowP.d : 0;
    const places = [...new Map(month.map(x => [nameKey(x.place), x.place])).values()];
    const towns = []; for (const x of [...month].sort((a, b) => d(a) - d(b))) if (x.city && !towns.some(t => nameKey(t) === nameKey(x.city))) towns.push(x.city);
    const byDay = new Map(); for (const x of month) { if (!byDay.has(d(x))) byDay.set(d(x), []); byDay.get(d(x)).push(x); }
    // days out in a row (a town's run may skip up to two quiet days)
    const runs = (keep, skip = 0) => { const out = []; for (const day of [...byDay.keys()].sort((a, b) => a - b)) { const k = keep(day), r = out.at(-1); if (r && r.k === k && day - r.b <= skip + 1) r.b = day; else out.push({ a: day, b: day, k }); } return out; };
    let blocks, labels = [], sub, extra = '';
    if (towns.length > 1) {
        const tk = day => nameKey(byDay.get(day).at(-1).city || ''), rs = runs(tk, 2).filter(r => r.k);
        const col = t => STAY[Math.max(0, STAY.length - towns.length + towns.findIndex(x => nameKey(x) === t))];
        blocks = rs.map(r => [r.a, r.b, col(r.k)]);
        // each town named over its last stay; a name that would touch one already above goes under (and one that would touch
        // both is left off rather than written over another)
        const placed = { up: [], down: [] };
        for (const t of towns) {
            const r = rs.filter(x => x.k === nameKey(t)).at(-1); if (!r) continue;
            const tn = townShown(t), mid = (r.a + r.b) / 2, w = tn.length * (/[가-힣]/.test(tn) ? 1 : 0.62) * 11.5 / (326 / days) / 2, hit = side => placed[side].some(([x, h]) => Math.abs(x - mid) < h + w + 0.6);
            const side = !hit('up') ? 'up' : !hit('down') ? 'down' : ''; if (!side) continue;
            placed[side].push([mid, w]); labels.push([mid, tn, nameKey(t) === sel, side]);
        }
        sub = `${towns.length}도시`;
    } else {
        const rs = runs(() => 1), many = day => new Set(byDay.get(day).map(x => nameKey(x.place))).size;
        blocks = rs.map(r => { let n = 0; for (let x = r.a; x <= r.b; x++) if (byDay.has(x)) n = Math.max(n, many(x)); return [r.a, r.b, BUSY[Math.min(4, n)]]; });
        if (places.length <= 3) {
            // the longest stretch with no outing, from the first day to today (or the month's last outing)
            const end = today || Math.max(...byDay.keys()), ds = [...byDay.keys()].sort((a, b) => a - b).filter(x => x <= end);
            let best = [0, 0]; for (let k = 1; k < ds.length; k++) if (ds[k] - ds[k - 1] - 1 > best[1]) best = [ds[k - 1], ds[k] - ds[k - 1] - 1];
            if (best[1] >= 5) labels.push([best[0] + (best[1] + 1) / 2, `${best[1]}일 동안 안 나감`, false, 'down']);
            const n = new Map(); for (const x of month) n.set(nameKey(x.place), (n.get(nameKey(x.place)) || 0) + 1);
            extra = `<div class="mp_chips">${places.sort((a, b) => n.get(nameKey(b)) - n.get(nameKey(a))).map(x => `<span>${esc(x)} <b class="cg_num">${n.get(nameKey(x))}번</b></span>`).join('')}</div>`;
            sub = '자주 간 곳';
        } else {
            // the busiest runs (most places), named by their most visited place; names that would touch are left off
            const name = r => { const n = new Map(); for (let x = r.a; x <= r.b; x++) for (const v of byDay.get(x) || []) n.set(v.place, (n.get(v.place) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0][0]; };
            const busy = rs.map(r => { let n = 0; for (let x = r.a; x <= r.b; x++) n += (byDay.get(x) || []).length; return { ...r, n }; }).sort((a, b) => b.n - a.n || b.b - a.b).slice(0, 3);
            const lastRun = rs.at(-1), placed = { up: [], down: [] };
            for (const r of busy.sort((a, b) => a.a - b.a)) {
                const t = name(r), mid = (r.a + r.b) / 2, w = t.length * 0.62 * 11.5 / (326 / days) / 2;
                const side = placed.up.some(([x, h]) => Math.abs(x - mid) < h + w + 0.6) ? 'down' : 'up';
                if (placed[side].some(([x, h]) => Math.abs(x - mid) < h + w + 0.6)) continue;
                placed[side].push([mid, w]); labels.push([mid, t, r === lastRun || r.b === lastRun.b, side]);
            }
            sub = towns.length ? `${townShown(towns[0])} 안에서` : '';
            extra = `<div class="mp_key">적게 ${BUSY.slice(1).map(c => `<i style="background: ${c}"></i>`).join('')} 많이 · 그날 간 곳 수</div>`;
        }
    }
    const st = stripSvg({ days, today, blocks, labels });
    // a stay of another town can be tapped: its map comes up
    const hits = towns.length > 1 ? blocks.map(([a, b], k) => { const t = runs(day => nameKey(byDay.get(day).at(-1).city || ''), 2).filter(r => r.k)[k]?.k; return t ? `<button type="button" class="mp_hit" style="left: ${((a - 1.3) / days * 100).toFixed(1)}%; width: ${((b - a + 1.6) / days * 100).toFixed(1)}%; top: ${(st.top - 22) / st.H * 100}%; height: ${(60 / st.H * 100).toFixed(1)}%" data-go="map" data-i="${esc(t)}" aria-label="${esc(t)}"></button>` : ''; }).join('') : '';
    return `<div class="ax_card mp_month"><div class="mp_mh"><span class="mp_lbl">${mo}월에 다닌 곳</span><span class="mp_big"><b class="cg_num">${places.length}</b><u>곳</u>${sub ? `<span>${esc(sub)}</span>` : ''}</span></div><div class="mp_st">${st.svg}${hits}</div>${extra}</div>`;
}
// the owner's towns (by city, the newest first, each its places) and the map each one wears — also for the search's
// "다녀간 도시" and a visited town's look there
export function mapTowns(p, m) {
    const pl = mapPlaces(m, p);
    // by city, the newest city first; the city alone ("Chicago") is its group's name, a row only when nothing closer there
    const groups = [];
    for (const r of pl) { const k = nameKey(r.city); let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, city: r.city, rows: [] }); g.rows.push(r); }
    for (const g of groups) if (g.city && g.rows.length > 1) g.rows = g.rows.filter(r => r.home || nameKey(r.place) !== g.k);
    // the home they live in now: first in its town
    for (const g of groups) g.rows.sort((a, b) => (b.home === 'now') - (a.home === 'now'));
    groups.sort((a, b) => !a.city - !b.city);
    // the town's streets: by its name, never the same as another town's
    const kinds = townKinds([...groups].reverse().map(x => ({ key: x.k || `~${p.owner}`, city: x.city || '', places: x.rows.flatMap(r => [r.place, r.area].filter(Boolean)) })));
    return { pl, groups, kinds };
}
// a town's night: they were last there between 21 and 5
export const mapNight = (g, now) => { const cmp = storyCmp(now), lastR = [...g.rows].sort((a, b) => cmp(b.last || '', a.last || ''))[0], hr = Number((/^\d{2}-\d{2} (\d{2})/.exec(lastR?.last || '') || [0, 12])[1]); return hr >= 21 || hr < 5; };
// finding a town, always in sight: the blue button top right, and a blue row at the end of the list
export const mapFindBtn = () => `<button type="button" class="ax_cb mq_cb" data-go="mapq" aria-label="도시 찾기">${ax('search', 18, 'currentColor', 2.4)}</button>`;
export const mapFindRow = () => `<button type="button" class="ax_rw ax_place" data-go="mapq"><span class="ax_si" style="background: var(--axd)">${ax('search', 17, '#fff', 2.4)}</span><span class="ax_tx"><span class="ax_n" style="color: var(--axd); --axfg: var(--axd)">다른 도시 · 동네 찾기</span><span class="ax_p1">東京, Berlin, 홍대 … 어느 말로든</span></span>${axChev}</button>`;
// the town's flag before its name (a town the city table knows)
// a town as the table writes it in Korean (Seoul → 서울); a town it does not know, as the story wrote it
export const townKo = city => { const i = city ? townPlace(city) : -1; return i >= 0 ? PLACE[i][0] : city || ''; };
// a town as shown: in its own country's words (Frankfurt, 東京; Korean towns in Korean), a town the table does not know as written
export const townShown = city => { const i = city ? townPlace(city) : -1; return i >= 0 ? localName(i) : city || ''; };
const townFlag = city => { const i = city ? townPlace(city) : -1; return i >= 0 && PLACE[i][3] ? flagSvg(PLACE[i][3], 22) : ''; };
// a map box's place for the tile map (phonetilemap.js): the town, words naming its neighbourhood, the visits to pin
// (pins: the visits' rows — each place's name and its neighbourhood (its words too). A place the map does not have shares one
// pin with the others of its neighbourhood, 12-21)
export const rowArea = r => String(r.area || r.hood || '').trim();
export const tileAt = (city, words = [], rows = [], cc = '') => { const rs = rows.slice(0, 24), seen = new Set();   // a neighbourhood's words once, with its first place
    const area = r => { const a = rowArea(r), k = nameKey(a); if (!k) return 0; if (seen.has(k)) return [a]; seen.add(k); return [a, r.area ? areaWords(city, r.area) : hoodWords(city, r.hood)]; };
    return city || cc ? ` data-tm="${esc(JSON.stringify({ city, words: words.slice(0, 12), pins: rs.map(r => r.place), areas: rs.map(area), cc }))}"` : ''; };
// the tile map's credit (ODbL, always in sight): on the sheet's top edge, shown only while the tile map is there
export const TILE_CREDIT = '<a class="mp_credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenMapTiles © OpenStreetMap contributors</a>';
export function mapScreen(p, now, m, pick = '') {
    const { pl, groups, kinds } = mapTowns(p, m);
    const who = r => (r.with.length ? ` · ${esc(r.with.length > 2 ? `${r.with[0]} 외 ${r.with.length - 1}명` : r.with.join(' · '))}${r.with.length > 2 ? '과' : waOf(m, r.with[r.with.length - 1])}` : '');
    const rowHtml = x => swipeRow('place', nameKey(x.place), `
          <div class="ax_rw ax_place"><span class="ax_si" style="background: var(--axc)">${ax(x.home ? 'home' : 'pindot', 17, 'var(--axd)', 2.2)}</span><span class="ax_tx"><span class="ax_n">${esc(x.place)}</span><span class="ax_p1">${x.home === 'now' ? '집' : x.home ? '예전 집' : x.n > 1 ? `${x.n}번` : '처음'}${x.parts.length ? ` · ${esc(x.parts.join(' · '))}` : ''}${who(x)}</span></span><small>${esc(x.day ? fmtDate(p, x.day, true) : x.date)}${x.time ? `<br>${esc(x.time)}` : ''}</small></div>`);
    if (!groups.length) return `${axBar(p, now)}${axTop(axCb('home'), mapFindBtn())}<div class="ax_scroll">${axH1('다녀간 곳')}<div class="ax_empty">방문 기록 없음</div><i class="ax_pad"></i></div>${axInd()}`;
    // the town on the map: the one picked (a stay on the strip, a row under "다른 곳"), else where they were last
    const g = groups.find(x => x.k === pick) || groups[0];
    // a night map when they were last there at night
    const kind = kinds.get(g.k || `~${p.owner}`), dark = false;   // 밤 지도는 뺐어요(11-12)
    const art = '';   // 그림 지도는 안 써요(11-12): 지도 칸은 타일 지도만
    const lastDay = g.rows.map(r => r.day).filter(Boolean).sort(storyCmp(p.now)).at(-1);
    const others = groups.filter(x => x !== g);
    const other = others.length ? `<div class="ax_sec">다른 곳</div><div class="ax_card">${others.map(x => `<button type="button" class="ax_rw ax_place" data-go="map" data-i="${esc(x.k)}"><span class="ax_si" style="background: var(--axc)">${ax('pindot', 17, 'var(--axd)', 2.2)}</span><span class="ax_tx"><span class="ax_n">${esc(townShown(x.city) || '그 밖의 곳')}</span><span class="ax_p1">${x.rows.length}곳</span></span>${axChev}</button>`).join('')}</div>` : '';
    // a home set to its neighbourhood by hand (사는 동네): the map starts there
    const hw = hoodWords(g.city, g.rows.find(r => r.hood)?.hood);
    // the list by neighbourhood (12-21 소망: C-2): two places or more of one neighbourhood are a card of their own under its
    // name, the rest stay in the first card
    const byArea = new Map(); for (const r of g.rows) { const k = nameKey(rowArea(r)); if (!k) continue; if (!byArea.has(k)) byArea.set(k, { name: rowArea(r), rows: [] }); byArea.get(k).rows.push(r); }
    const secs = [...byArea.values()].filter(x => x.rows.length > 1), inSec = new Set(secs.flatMap(x => x.rows)), top = g.rows.filter(r => !inSec.has(r));
    return `<div class="mp_wx${dark ? ' mp_dark' : ''}"><div class="mp_bg"${tileAt(g.city, [...hw, ...rowWords(g.city, g.rows)], g.rows)}>${art}</div>${axBar(p, now, dark ? '#fff' : '#111')}${axTop(axCb('home'), mapFindBtn())}
      <div class="ax_scroll"><i class="mp_gap"></i><div class="mp_sheet"><i class="mp_grab"></i>${TILE_CREDIT}
        ${mapStrip(p, now, m, pl, g.k)}
        <div class="mp_th">${townFlag(g.city)}<b>${esc(townShown(g.city) || '그 밖의 곳')}</b><span>${townShown(g.city) !== townKo(g.city) ? `${esc(townKo(g.city))} · ` : ''}${g.rows.length}곳${lastDay ? ` · 마지막 ${esc(fmtDate(p, lastDay))}` : ''}</span></div>
        ${top.length ? `<div class="ax_card">${top.map(rowHtml).join('')}</div>` : ''}${secs.map(x => `<div class="ax_sec mp_area">${esc(x.name)} <b>${x.rows.length}곳</b></div><div class="ax_card">${x.rows.map(rowHtml).join('')}</div>`).join('')}${other}<div class="ax_card">${mapFindRow()}</div><i class="ax_pad"></i></div></div>
      ${axInd()}</div>`;
}

const PROFILE_SOURCES = [
    ['character','캐릭터 카드','저장된 캐릭터에서 선택','user','#8faed1'],
    ['persona','사용자 페르소나','내 페르소나에서 선택','persona','#a699c9'],
    ['lore','로어북','책 안의 인물 항목에서 선택','book','#dcc680'],
];
// Drawn for persona selection: a person with a small name badge.
const personaIcon = '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="7" r="3"/><path d="M3 20v-2a6 6 0 0 1 9-5.2"/><rect x="13" y="13" width="8" height="7" rx="1.6"/><path d="M15.5 16.5h3"/></svg>';
export function setOwnerProfile(p, now, state) {
    const pane=state?.pane || 'about', binding=state?.binding || p.financeProfile || {type:'none'}, options=profileChoices(ctx());
    const sourceName=b=>PROFILE_SOURCES.find(x=>x[0]===b?.type)?.[1] || '연결 안 함';
    const personName=(b,label)=>b?.type==='lore' && label?.startsWith(`${b.book} · `) ? label.slice(b.book.length+3) : label || '선택';
    const row=(title,value='',action='')=>`<${action?'button type="button"':'div'} class="ax_rw ax_rwn ${action}"><span class="ax_tx"><span class="ax_n">${title}</span></span>${value?`<span class="ax_v fp_value">${esc(value)}</span>`:''}${action?axChev:''}</${action?'button':'div'}>`;
    const preview=esc(state?.resolved?.text || '').replace(/^\[(description|personality|scenario)\]$/gm,(_,k)=>`<strong>${{description:'소개',personality:'성격',scenario:'배경'}[k]}</strong>`);
    const notice=state?.busy ? '<div class="ax_foot">불러오는 중…</div>' : state?.error ? `<div class="ax_foot">${esc(state.error)}</div>` : '';
    let body='',title='이 폰에 대해';
    if(pane==='about') {
        const saved=p.financeProfile;
        const info=phoneDataInfo(p), d=p.device;
        const last=info.last?new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(info.last)):'—';
        body=`<div class="ax_sec">인물 정보</div><div class="ax_card">${row('출처',saved?.type==='lore'?`로어북 · ${saved.book}`:sourceName(saved),'fp_open')}${saved?row('내용 보기',personName(saved,state?.resolved?.label || saved.label),'fp_content'):''}</div>${notice}
        <div class="ax_sec">데이터 정보</div><div class="ax_card">${row('아카이브 반영',p.upto>=0?`#${p.upto}까지`:'—')}${row('마지막 생성',last)}${row('생성된 앱',`${info.count}개`,'fp_apps')}</div>
        <div class="ax_sec">기기 정보</div><div class="ax_card">${d?row('기기 이름',d.name || '—')+row('모델명',d.model || '—')+row('소프트웨어 버전',d.os || '—')+row('저장 용량',d.storage || '—')+row('일련번호',d.serial || '—'):row(state?.deviceBusy?'불러오는 중…':'기기 정보 불러오기','',state?.deviceBusy?'':'fp_device')}</div>
        ${state?.deviceError?`<div class="ax_foot">${esc(state.deviceError)}</div>`:''}
        ${saved?'<div class="ax_sec">관리</div><div class="ax_card"><button type="button" class="ax_rw ax_rwn fp_unlink"><span class="ax_tx"><span class="ax_n ax_red">연결 해제</span></span></button></div>':''}`;
    } else if(pane==='apps') {
        title='생성된 앱';body=`<div class="ax_card">${phoneDataInfo(p).apps.map(x=>row(x.label,x.ready?'생성됨':'아직 없음')).join('')}</div>`;
    } else if(pane==='content') {
        title='내용 보기';
        body=notice || `<div class="ax_sec">${esc(state?.resolved?.label || '')}</div><div class="ax_card"><div class="fp_preview">${preview}</div></div>`;
    } else {
        title='출처 선택';
        const items=(type,rows,book='')=>rows.length ? rows.map(x=>{
            const on=binding.type===type && binding.id===x.id && (type!=='lore' || binding.book===book);
            return `<button type="button" class="ax_rw ax_rwn ax_le fp_pick" data-type="${type}" data-id="${esc(x.id)}" data-book="${esc(book)}" aria-pressed="${on}"><span class="ax_radio ${on?'on':''}">${on?ax('check',14,'#fff',3.4):''}</span><span class="ax_tx"><span class="ax_n">${esc(x.label)}</span></span></button>`;
        }).join('') : '<div class="ax_rw ax_rwn"><span class="ax_p1">선택할 항목이 없어요</span></div>';
        const books=()=>options.books.map(book=>{
            const open=state?.openBooks?.has(book), data=state?.books?.get(book);
            return `<button type="button" class="ax_rw ax_rwn ax_lb fp_book" data-book="${esc(book)}" aria-expanded="${!!open}"><span class="ax_lbx ${open?'on':''}">${ax('chev',15,'#9aa1ab',2.4)}</span><span class="ax_tx"><span class="ax_n">${esc(book)}</span></span></button>${open ? data?.error ? `<div class="ax_foot">${esc(data.error)}</div>` : data?.entries ? items('lore',data.entries,book) : '<div class="ax_rw ax_rwn"><span class="ax_p1">항목 불러오는 중…</span></div>' : ''}`;
        }).join('') || '<div class="ax_rw ax_rwn"><span class="ax_p1">로어북이 없어요</span></div>';
        body=`<div class="ax_sec">가져올 정보</div><div class="ax_card ax_lbs">${PROFILE_SOURCES.map(([type,label,desc,icon,color])=>{
            const open=type!=='persona' && state?.openType===type;
            const selected=type==='persona' && binding.type==='persona' && !!state?.resolved;
            const description=selected ? `${state?.personaPicked?'현재 페르소나':'연결된 페르소나'} · ${state.resolved.label}` : type==='persona' ? '현재 사용 중인 페르소나' : desc;
            return `<button type="button" class="ax_rw fp_source" data-type="${type}" ${type==='persona'?`aria-pressed="${selected}"`:`aria-expanded="${open}"`}><span class="ax_si" style="background:${color}">${type==='persona'?personaIcon:ax(icon,17,'#fff')}</span><span class="ax_tx"><span class="ax_n">${label}</span><span class="ax_p1">${esc(description)}</span></span><span class="fp_chev ${open?'on':''}">${axChev}</span></button>${open ? `<div class="fp_source_items">${type==='lore'?books():items(type,options.characters)}</div>` : ''}`;
        }).join('')}</div>${notice}
        ${state?.resolved ? `<details class="ax_card fp_details" ${state?.openPreview?'open':''}><summary class="ax_rw ax_rwn"><span class="ax_tx"><span class="ax_n">${esc(personName(binding,state.resolved.label))}</span><span class="ax_p1">${esc(binding.type==='lore'?binding.book:sourceName(binding))} · 내용 보기</span></span>${axChev}</summary><div class="fp_preview">${preview}</div></details>` : ''}
        <div class="ax_card"><button type="button" class="ax_rw ax_rwn fp_save" ${state?.busy || !state?.resolved ? 'disabled' : ''}><span class="ax_tx"><span class="ax_n ${state?.busy || !state?.resolved?'ax_off':'ax_blue'}">이 정보 연결</span></span></button></div>`;
    }
    const back=pane==='about'?axCb('set'):`<button type="button" class="ax_cb fp_back" aria-label="뒤로">${ax('back',20)}</button>`;
    return `${axBar(p,now)}${axTop(back)}<div class="ax_scroll fp_screen">${axH1(title)}${body}<i class="ax_pad"></i></div>${axInd()}`;
}
// 폰도 인물도 없는 채팅의 첫 화면 (타일은 장미 · 복숭아 그라데이션: 번지는 공이 티 나지 않게, 그림 없이): 큰 제목, 밑줄 이름 칸, 검정 알약.
// o: { name (적던 이름), tint (타일 색 번호) }
// 타일 색 다섯 (산호 · 초록 살구 · 물빛 · 호박 · 장미 복숭아). 폰을 열 때마다 하나를 골라요(o.tint)
const WH_TINT = [['#ee9184', '#f6c0a7'], ['#8ecf98', '#e6d29a'], ['#7fc4d4', '#abdcd4'], ['#e3b278', '#f2d1a3'], ['#f2a6b5', '#f6c2a8']];
export function whoScreen(now, o = {}) {
    const t = Math.abs(Math.trunc(Number(o.tint) || 0)) % WH_TINT.length;
    return `${axBar({}, now)}
      <div class="wh_body"><span class="wh_ic" style="--wa:${WH_TINT[t][0]};--wb:${WH_TINT[t][1]}"></span><b class="wh_h">누구의<br>폰인가요</b>
        <div class="wh_in na_who_in" contenteditable="true" role="textbox" enterkeyhint="done" spellcheck="false" data-ph="인물 이름" aria-label="인물 이름">${esc(o.name || '')}</div></div>
      <button type="button" class="ob_go wh_go na_who_ok">폰 보기</button>
      ${axInd()}`;
}
