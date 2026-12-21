// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// 서사 아카이브 (Narrative Archive): entry point. Imports the parts and wires SillyTavern events.
// You write the archive. This extension stores it per chat, injects it, hides already-compressed messages,
// extracts raw ranges, and shows token counts. The code lives in src/.

import './src/awake.js';
import { compressNudge } from './src/wizard.js';
import { onChatChanged } from './src/chats.js';
import { branchNotice } from './src/branches.js';
import { ctx, getMeta, hasChat } from './src/core.js';
import { driftTick } from './src/drift.js';
import { applyInjection } from './src/inject.js';
import { addWandMenu, renderPanel, sectionPanel } from './src/panel.js';
import { addPhoneMenu } from './src/phonemenu.js';
import { RECALL_KEY } from './src/recall.js';
import { onGenerationStarted, onMessageSent } from './src/router.js';
import { linkedMap } from './src/sections.js';
import { refreshStatusSoon } from './src/status.js';
import { applyTheme, keepFieldsFlat } from './src/theme.js';
import { watchPopups } from './src/popupchrome.js';
import { xrayArm, xrayCapture, xrayWorldInfo } from './src/xray.js';

(function init() {
    const c = ctx();
    const es = c.eventSource;
    const et = c.eventTypes || c.event_types;

    let started = false;
    const start = () => {
        if (started) return;
        started = true;
        if (!$('#na_settings').length) renderPanel();
        applyTheme();
        keepFieldsFlat();
        addWandMenu();
        addPhoneMenu();
        watchPopups();
        onChatChanged();
    };

    es.on(et.APP_READY, start);
    es.on(et.CHAT_CHANGED, onChatChanged);
    es.on(et.CHAT_CHANGED, () => { branchNotice().catch(e => console.warn('[NarrativeArchive] branch notice', e)); });
    // a recall made for another chat never carries over
    es.on(et.CHAT_CHANGED, () => { c.setExtensionPrompt(RECALL_KEY, '', 1, 0); });
    if (et.GENERATION_STARTED) es.on(et.GENERATION_STARTED, xrayArm);
    if (et.GENERATION_STARTED) es.on(et.GENERATION_STARTED, onGenerationStarted);
    if (et.MESSAGE_SENT) es.on(et.MESSAGE_SENT, onMessageSent);
    if (et.WORLD_INFO_ACTIVATED) es.on(et.WORLD_INFO_ACTIVATED, xrayWorldInfo);
    if (et.CHAT_COMPLETION_PROMPT_READY) es.on(et.CHAT_COMPLETION_PROMPT_READY, xrayCapture);
    if (et.GENERATE_AFTER_COMBINE_PROMPTS) es.on(et.GENERATE_AFTER_COMBINE_PROMPTS, xrayCapture);
    if (et.MESSAGE_RECEIVED) es.on(et.MESSAGE_RECEIVED, driftTick);
    if (et.MESSAGE_RECEIVED) es.on(et.MESSAGE_RECEIVED, () => setTimeout(compressNudge, 500));
    for (const ev of [et.MESSAGE_RECEIVED, et.MESSAGE_SENT, et.MESSAGE_DELETED, et.MESSAGE_UPDATED]) {
        if (ev) es.on(ev, refreshStatusSoon);
    }
    // keyword-linked sections follow the conversation
    let linkTimer;
    const relink = () => {
        if (!hasChat() || !Object.keys(linkedMap(getMeta())).length) return;
        clearTimeout(linkTimer);
        linkTimer = setTimeout(() => { applyInjection().then(() => sectionPanel?.render()); }, 300);
    };
    for (const ev of [et.MESSAGE_RECEIVED, et.MESSAGE_SENT, et.MESSAGE_DELETED, et.MESSAGE_UPDATED, et.MESSAGE_SWIPED, et.MESSAGE_EDITED]) {
        if (ev) es.on(ev, relink);
    }
    if (document.getElementById('extensions_settings2')) start();
})();
