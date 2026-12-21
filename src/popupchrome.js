// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// One way to close every extension popup (docs/DESIGN.md › 확장 패널 · 팝업): a 닫기 button at the bottom, nothing else.
//  - a popup only to look at: one 닫기 (a soft full-width pill);
//  - a popup that does something: 닫기 (text) · the action (orange pill) — its cancel button reads 닫기.
// No ✕ and no 취소 for closing. Short questions (util.confirm, .na_confirm) keep 취소 · the action, since 취소 there is an
// answer, not a way out. Windows with their own bottom row (아카이브에 추가, 고쳐 달라고 하기) say 닫기 themselves.
const SKIP = '.na_confirm, .na_phone, .na_st, .na_ap3, .na_sf3';
const shown = el => !!el && el.style.display !== 'none' && getComputedStyle(el).display !== 'none';

export function dressPopup(dlg) {
    if (!dlg || dlg.dataset.naPx || !dlg.querySelector('.na_popup') || dlg.querySelector(SKIP)) return;
    dlg.dataset.naPx = '1';
    const cancel = dlg.querySelector('.popup-controls .popup-button-cancel');
    const act = shown(cancel);
    dlg.classList.add('na_px', act ? 'na_px_act' : 'na_px_view');
    if (act) cancel.textContent = '닫기';
}

// Themes keep their hands off our windows: Blue Lemonade skips its colour overrides inside this marker (its own
// "keep an extension's colours" switch). Our own CSS (69-components.css) holds the font and the rest.
// Only the insides carry it: the panel's drawer header stays a row of the theme's extension list, and SillyTavern moves its
// toasts into an open dialog (beside .popup-body), where they keep the theme's toast look
const KEEP = 'data-bl-native-ext-colors';
const mark = el => { if (el && !el.hasAttribute(KEEP)) el.setAttribute(KEEP, ''); };
function keepOwnLook() {
    const panel = document.getElementById('na_settings'); if (panel?.hasAttribute(KEEP)) panel.removeAttribute(KEEP);
    mark(panel?.querySelector(':scope > .inline-drawer > .inline-drawer-content'));
    document.querySelectorAll('dialog.popup[open]').forEach(d => { if (d.hasAttribute(KEEP)) d.removeAttribute(KEEP); if (d.querySelector('.na_popup, .na_phone')) mark(d.querySelector(':scope > .popup-body')); });
}

export function watchPopups() {
    const check = () => { document.querySelectorAll('dialog.popup[open]').forEach(dressPopup); keepOwnLook(); };
    new MutationObserver(check).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
    check();
}
