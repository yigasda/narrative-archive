// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// Small helpers: escaping, number/time formatting, token counting, download, clipboard, confirm.

import { ctx } from './core.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
export const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const fmt = n => Number(n || 0).toLocaleString();

export async function countTokens(text) {
    if (!text) return 0;
    try { return await ctx().getTokenCountAsync(text); }
    catch { return Math.round(text.length / 3); }
}

export function download(filename, text, type = 'text/plain') {
    const blob = new Blob([text], { type: `${type};charset=utf-8` });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

export async function copyText(text, fallbackEl) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        if (fallbackEl) {
            fallbackEl.focus();
            fallbackEl.select();
            try { if (document.execCommand('copy')) return true; } catch { /* ignore */ }
        }
        return false;
    }
}

// in the extension's own box, so the popup takes the extension's colours rather than the SillyTavern theme's
// ok: the action's name (지우기, 바꾸기 …); danger: a deleting question (round icon on top, centred); no: the cancel button's word when it means 아니요
export async function confirm(title, text = '', ok = '확인', { danger = false, no = '취소' } = {}) {
    const c = ctx();
    const $b = $(`<div class="na_popup na_v2 na_confirm${danger ? ' danger' : ''}"><div class="na_v2_title"><b>${esc(title)}</b></div>${text ? `<div class="na_confirm_text">${text}</div>` : ''}</div>`);
    // (a long one, as 한 번에 압축 with 자세히 open on a phone, scrolls inside; the buttons stay at the bottom)
    const r = await c.callGenericPopup($b, c.POPUP_TYPE.CONFIRM, '', { okButton: ok, cancelButton: no, allowVerticalScrolling: true });
    return r === c.POPUP_RESULT.AFFIRMATIVE || r === true;
}

export function chatLabel() {
    const c = ctx();
    const id = String(c.getCurrentChatId?.() || c.chatId || 'chat');
    return id.replace(/[\\/:*?"<>|]/g, '_').slice(0, 80);
}

export function nowStamp() {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}-${p(d.getMinutes())}`;
}

export function timeLabel(ts) {
    const d = new Date(ts);
    const p = n => String(n).padStart(2, '0');
    const today = new Date().toDateString() === d.toDateString();
    return `${today ? '오늘' : `${d.getMonth() + 1}/${d.getDate()}`} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
