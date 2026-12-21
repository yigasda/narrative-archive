// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// 화면 켜짐 유지: a phone turns its screen off during a long compression and the browser then pauses the page,
// so the request stalls until the user comes back. While a model call is out, the browser is asked to keep the screen on;
// it lets go a moment after the last call ends (jobs that send several calls in a row keep one hold).
// Browsers without the Wake Lock API, or that refuse, are left alone.
// The method follows 코끼리를 생각하지마 v2.6.5 by KKANG000 (https://github.com/sdafaff346/dontthinkaboutelephant).

import { globalSettings } from './core.js';

const LINGER = 4000;
let lock = null, asking = false, jobs = 0, timer = 0, watching = false;

export const awakeOn = () => globalSettings().keepAwake !== false;

async function take() {
    const wl = globalThis.navigator?.wakeLock;
    if (!wl || typeof wl.request !== 'function' || lock || asking || !awakeOn()) return;
    if (globalThis.document?.visibilityState && document.visibilityState !== 'visible') return;
    asking = true;
    try {
        const l = await wl.request('screen');
        if (!jobs) { l.release().catch(() => {}); return; } // the work ended while the browser answered
        lock = l;
        l.addEventListener?.('release', () => { if (lock === l) lock = null; });
    } catch { /* refused: nothing to do */ } finally { asking = false; }
}

function drop() {
    const l = lock;
    lock = null;
    if (l) l.release().catch(() => {});
}

// Runs fn with the screen kept on
export async function keepAwake(fn) {
    if (!watching && typeof document?.addEventListener === 'function') {
        watching = true;
        // the browser drops the hold when the tab is hidden; take it again on return if work is still out
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && jobs) take(); });
    }
    jobs++;
    clearTimeout(timer);
    take();
    try { return await fn(); }
    finally {
        jobs--;
        if (!jobs) timer = setTimeout(() => { if (!jobs) drop(); }, LINGER);
    }
}

// src/ai.js reaches this through the global, so it loads the same in the server plugin, where there is no screen
globalThis.naKeepAwake = keepAwake;
