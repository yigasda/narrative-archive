// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// Constants, the per-chat archive record (chatMetadata) and global settings, and commitText: every change to the archive text goes through it.

import { syncTrackedBoundary } from './hide.js';
import { applyInjection } from './inject.js';
import { syncPanel } from './panel.js';
import { OLD_BASIC, OLD_BASIC_HASHES, OLD_DEFAULTS, OLD_SHORT_HASHES, OLD_TIDY_HASHES, PREV_BASIC, SHORT_PROMPT } from './prompts.js';
import { parseSections } from './sections.js';

// 서사 아카이브 (Narrative Archive)
// You write the archive. This extension stores it per chat, injects it,
// hides already-compressed messages, extracts raw ranges, and shows token counts.

export const MODULE = 'narrative_archive';
export const PROMPT_KEY = 'narrative_archive_injection';
export const VERSION = '1.0.140';
export const SNAPSHOT_MAX = 5;
export const SNAPSHOT_MAX_CHARS = 2_000_000;

export const DEFAULT_META = Object.freeze({
    text: '',
    boundary: -1,   // last message index covered by the archive
    keep: 1,        // how many compressed messages stay visible
    enabled: true,
    position: 3,    // 3 right after the hidden messages (depth worked out), or extension_prompt_types: 0 after main prompt, 1 in chat, 2 before main prompt
    depth: 1,
    placeV: 2,      // 2: chats from before 3.83.0 moved to position 3 once
    role: 0,        // 0 system, 1 user, 2 assistant
    track: false,   // boundary follows the last #number in the archive's headings
    snapshots: [],  // [{ at, reason, text, boundary }] newest first
    muted: [],      // section titles left out of the injection
    lastInject: null,
    tokenCap: 0,    // 0 = no cap
    pinned: [],     // section/group titles never dropped by the cap
    linked: {},     // { title: [keywords] } — injected only when a keyword is in recent messages
    linkDepth: 4,   // how many recent messages to scan for those keywords
    history: [],    // [{ at, reason, added, removed, changed, delta, snapAt }] newest first
    backup: null,   // { at, how } — last .txt/.json export
    sinceBackup: 0, // changes since that export
    backupEvery: 10, // remind after this many changes (0 = off)
    lastExport: null, // { from, to, at, how } — the latest extract copied or saved
});

export const SETTING_KEYS = ['keep', 'enabled', 'position', 'depth', 'role', 'muted', 'track', 'tokenCap', 'pinned', 'backupEvery', 'linked', 'linkDepth', 'glossary', 'logLinks', 'knowledge', 'knowInject', 'quotes', 'router', 'people', 'temps', 'voice', 'voiceInject', 'layers', 'fade', 'worldOn', 'quoteExclude', 'quoteMined', 'knowMined', 'personLines', 'fadeForce', 'grades', 'gradeTarget', 'gradeAuto', 'au', 'digests', 'workNote', 'styleSamples', 'recall', 'stateRemind', 'annivs', 'annivScan', 'phones', 'phoneProfiles', 'phoneScreenHolder', 'phoneStoryScope', 'lastPhoneOwner', 'finance', 'phoneLore', 'phoneLoreOff'];
export const POSITIONS = { 3: '이어지는 자리', 1: '채팅 안 (깊이)', 0: '메인 프롬프트 뒤', 2: '메인 프롬프트 앞' };
export const POSITION_ORDER = [3, 1, 0, 2];
export const ROLES = { 0: '시스템', 1: '유저', 2: '어시스턴트' };

export const ctx = () => SillyTavern.getContext();

// Switches: the real checkbox is hidden and a <span> next to it draws the switch, so no theme's
// input[type=checkbox] rules (boxes, ticks, forced sizes) can reach the look.
export function skinToggles(root = document) {
    const list = root.matches?.('input.na_toggle') ? [root] : root.querySelectorAll?.('input.na_toggle:not(.na_tgl)') || [];
    for (const el of list) {
        if (el.classList.contains('na_tgl')) continue;
        el.classList.add('na_tgl');
        const ui = document.createElement('span');
        ui.className = 'na_tgl_ui';
        ui.setAttribute('aria-hidden', 'true');
        el.after(ui);
        // outside a <label> the span would not toggle the box by itself
        if (!el.closest('label')) ui.addEventListener('click', () => el.click());
    }
}
new MutationObserver(muts => { for (const mu of muts) for (const n of mu.addedNodes) if (n.nodeType === 1) skinToggles(n); })
    .observe(document.documentElement, { childList: true, subtree: true });

export function hasChat() {
    const c = ctx();
    return !!(c.chatId || c.getCurrentChatId?.());
}

export function getMeta() {
    const md = ctx().chatMetadata;
    if (!md) return null;
    if (!md[MODULE] || typeof md[MODULE] !== 'object') md[MODULE] = structuredClone(DEFAULT_META);
    // 3.83.0: every chat moves once to the place right after the hidden messages, so the past reads before what came after it
    if (md[MODULE].placeV !== 2) { md[MODULE].position = 3; md[MODULE].placeV = 2; }
    for (const k of Object.keys(DEFAULT_META)) {
        if (!Object.hasOwn(md[MODULE], k)) md[MODULE][k] = structuredClone(DEFAULT_META[k]);
    }
    if (!Array.isArray(md[MODULE].snapshots)) md[MODULE].snapshots = [];
    if (!Array.isArray(md[MODULE].muted)) md[MODULE].muted = [];
    if (!Array.isArray(md[MODULE].pinned)) md[MODULE].pinned = [];
    if (!Array.isArray(md[MODULE].history)) md[MODULE].history = [];
    delete md[MODULE].once; // removed in 1.4.0
    delete md[MODULE].aiDraft; // AI compress removed in 2.4.0
    return md[MODULE];
}
// the meta the phone's screens read: the chat's own. Screen helpers that can't be handed the meta (bank · weather · glossary) read this
export const phoneMeta = () => getMeta();

// 채팅 저장. 실리는 다른 저장이 도는 중이면 1초만 기다리다가 **저장하지 않고 조용히 돌아와요**(script.js saveChatConditional).
// 폰에서는 저장 한 번이 몇 초라, 겹쳐서 부른 저장이 통째로 빠졌어요: 보낸 말을 저장하는 중에 온 답장이 저장이 안 돼서,
// 바로 새로고침하면 답장이 없었어요(tools/dev에서 저장을 4초로 늦춰 확인). 그래서 줄을 세워요:
//   - 우리 저장이 도는 중에 또 부르면, 그게 끝난 뒤에 한 번 더 저장해요. 그사이 부른 것들은 그 한 번을 같이 써요(가장 나중 상태가 저장돼요)
//   - 실리 자기 저장이 도는 중이면 끝날 때까지(최대 20초) 기다렸다가 저장해요
// 돌려주는 약속은 "부른 뒤의 상태가 저장됐을 때" 끝나요(실패하면 그 오류)
let stScript = null;
if (typeof window !== 'undefined') import('/script.js').then(m => { stScript = m; }).catch(() => { /* (못 읽으면 기다리지 않고 저장해요) */ });
let saving = null, savingNext = null;
const saveNow = async () => {
    for (let i = 0; i < 200 && stScript?.isChatSaving; i++) await new Promise(r => setTimeout(r, 100));
    await ctx().saveMetadata();
};
export function saveMeta() {
    if (savingNext) return savingNext;   // (다음 저장이 이미 줄 서 있어요: 같이 써요)
    if (!saving) return (saving = saveNow().finally(() => { saving = null; }));
    return (savingNext = saving.catch(() => {}).then(() => { savingNext = null; return saveMeta(); }));
}

export const HISTORY_MAX = 30;

// Which "##" sections were added, removed or edited between two archive texts.
export function sectionChanges(a, b) {
    const map = t => {
        const o = new Map();
        for (const s of parseSections(t)) if (!s.group) o.set(s.title, t.slice(s.start, s.end).trim());
        return o;
    };
    const A = map(a), B = map(b);
    let added = [...B.keys()].filter(k => !A.has(k));
    let removed = [...A.keys()].filter(k => !B.has(k));
    // same "#from–#to" on both sides = the title was edited, not a new section
    const rangeOf = t => (t.match(/#\d+\s*[–—~-]\s*#?\d+/) || [])[0];
    const renamed = [];
    for (const r of [...removed]) {
        const key = rangeOf(r);
        const hit = key && added.find(x => rangeOf(x) === key);
        if (hit) { renamed.push(`${r} → ${hit}`); removed = removed.filter(x => x !== r); added = added.filter(x => x !== hit); }
    }
    return { added, removed, renamed, changed: [...B.keys()].filter(k => A.has(k) && A.get(k) !== B.get(k)) };
}

export function pushSnapshot(m, reason) {
    if (!m.text.trim()) return false;
    const top = m.snapshots[0];
    if (top && top.text === m.text && top.boundary === m.boundary) return false;
    m.snapshots.unshift({ at: Date.now(), reason, text: m.text, boundary: m.boundary });
    m.snapshots.length = Math.min(m.snapshots.length, SNAPSHOT_MAX);
    let total = 0;
    m.snapshots = m.snapshots.filter((s, i) => (total += s.text.length) <= SNAPSHOT_MAX_CHARS || i === 0);
    return true;
}

// Every change to the archive text goes through here: snapshot, save, re-inject, refresh UI.
export async function commitText(text, reason, { boundary } = {}) {
    const m = getMeta();
    const next = String(text).replace(/\r\n/g, '\n');
    if (next === m.text && (boundary === undefined || boundary === m.boundary)) return false;
    const snapped = pushSnapshot(m, reason);
    if (next !== m.text) {
        const ch = sectionChanges(m.text, next);
        m.history.unshift({ at: Date.now(), reason: reason.replace(/ 전(?=$|:)/, ''), ...ch, delta: next.length - m.text.length, snapAt: snapped ? m.snapshots[0].at : null });
        m.history.length = Math.min(m.history.length, HISTORY_MAX);
        m.sinceBackup = (Number(m.sinceBackup) || 0) + 1;
        if (m.backupEvery > 0 && m.sinceBackup === m.backupEvery) toastr.info(`백업 뒤로 ${m.sinceBackup}번 바뀌었어요. 도구 탭에서 .json 백업을 받아 두세요.`, '서사 아카이브');
    }
    m.text = next;
    if (boundary !== undefined) m.boundary = boundary;
    else syncTrackedBoundary(m);
    await saveMeta();
    applyInjection();
    syncPanel();
    return true;
}

// Defaults shipped by earlier versions, recognised by hash so their text isn't carried here.
export const textHash = t => { let x = 5381; for (let i = 0; i < t.length; i++) x = ((x * 33) ^ t.charCodeAt(i)) >>> 0; return x.toString(36); };

export const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// 범위 직접 고르기: the end the user picked on the compress card, while the boundary it was picked at still holds
export function pickedTo(m, from, last) {
    if (!globalSettings().pickRange) return null;
    const p = m.cpTo, t = Number(p?.to);
    return p && p.b === m.boundary && Number.isFinite(t) ? Math.min(last, Math.max(from, t)) : null;
}

export function globalSettings() {
    const es = ctx().extensionSettings;
    // an install that already had settings is someone who used the extension before: 시작하기 never shows for them
    const fresh = !es[MODULE] || typeof es[MODULE] !== 'object' || !Object.keys(es[MODULE]).length;
    if (!es[MODULE] || typeof es[MODULE] !== 'object') es[MODULE] = {};
    const g = es[MODULE];
    // (a 3.97.0–3.97.4 install that already looked through its chats keeps what it found)
    if (g.startDone === undefined && !g.startScanned) g.startDone = !fresh;
    const defaults = { usePrompt: false, skipHidden: true, aiProfile: '', aiMaxTokens: 8192 };
    for (const [k, v] of Object.entries(defaults)) if (!Object.hasOwn(g, k)) g[k] = v;
    // 2단계 was taken out in 3.87.3: its setting goes, and a chat set to it compresses from the raw log
    delete g.eventsModel;
    delete g.chunkTok; // 나눠 보내기 is fixed at about 20,000 tokens since 3.87.4
    // 3.87.8: no hand-written tag list any more (태그 지우기 is on unless turned off), and the count check always runs
    delete g.stripCustom; delete g.countCheck;
    delete g.sceneModel; delete g.stateModel; // 장면별 uses the draft model for both since 3.87.15
    if (g.compressMode === 'events') g.compressMode = 'raw';
    // prompt library: [{ id, name, text, fav }], led by the built-in 기본(추천) (id 'short')
    if (g.aiMaxTokens === 4096 && !g.aiMaxSet) g.aiMaxTokens = 8192; // the old default, never changed by hand
    // 규칙은 시스템 메시지로: off for a new install (some relays drop the system part); a setup from before 3.87.5,
    // which had it on without asking, keeps it on
    if (g.rulesInSystem === undefined) g.rulesInSystem = Array.isArray(g.prompts);
    if (!Array.isArray(g.prompts)) {
        g.prompts = [];
        const old = typeof g.prompt === 'string' ? g.prompt : '';
        if (old.trim() && old !== OLD_BASIC && old !== PREV_BASIC && !OLD_BASIC_HASHES.has(textHash(old)) && !OLD_DEFAULTS.has(textHash(old))) {
            g.prompts.push({ id: newId(), name: '내 지시문', text: old, fav: true });
        }
        // a new install starts on 기본 (the short one, added below); an old hand-written prompt stays picked
        g.activePrompt = g.prompts.length ? g.prompts[g.prompts.length - 1].id : 'short';
        delete g.prompt;
    }
    if (!g.prompts.some(p => p.id === 'short')) g.prompts.unshift({ id: 'short', name: '기본(추천)', text: SHORT_PROMPT, fav: true });
    const short = g.prompts.find(p => p.id === 'short');
    if (OLD_SHORT_HASHES.has(textHash(short.text))) short.text = SHORT_PROMPT;
    short.name = '기본(추천)';
    g.prompts = [short, ...g.prompts.filter(p => p !== short)];
    // 1.0.5: 상세 (id 'basic') is gone. An untouched copy is taken out and a setup that had it picked moves to 기본(추천);
    // one the user edited stays as their own prompt
    const basic = g.prompts.find(p => p.id === 'basic');
    if (basic) {
        const untouched = basic.text === PREV_BASIC || basic.text === OLD_BASIC || OLD_BASIC_HASHES.has(textHash(basic.text));
        const picked = g.activePrompt === 'basic';
        if (untouched) g.prompts = g.prompts.filter(p => p !== basic);
        else Object.assign(basic, { id: newId(), name: '상세 · 고친 것' });
        if (picked) g.activePrompt = untouched ? 'short' : basic.id;
    }
    // 3.87.0: 기본 (정리본) became 기본 itself. An untouched copy goes; one the user edited stays as their own prompt
    const tidy = g.prompts.find(p => p.id === 'tidy');
    if (tidy) {
        const untouched = OLD_TIDY_HASHES.has(textHash(tidy.text));
        if (untouched) g.prompts = g.prompts.filter(p => p !== tidy);
        else Object.assign(tidy, { id: newId(), name: '기본 (정리본) · 고친 것' });
        if (g.activePrompt === 'tidy') g.activePrompt = untouched ? 'short' : tidy.id;
    }
    if (!g.prompts.some(p => p.id === g.activePrompt)) g.activePrompt = g.prompts[0].id;
    // 1.0.10: the wizard's copy starts on 형식 안내 once, also for a setup that had 원문만 or 기본(추천) picked there
    // (both copied the raw log alone). A prompt of the user's own stays picked, and so does a later choice.
    // 기본(추천) moves only while it is the instruction in use, because 한 번에 and 작업실 read this pick too
    if (!g.wizGuideOnce) {
        if (g.wizPrompt === '__none' || (g.wizPrompt === 'short' && g.activePrompt === 'short')) g.wizPrompt = '__format';
        g.wizGuideOnce = true;
    }
    return g;
}
export const saveGlobal = () => ctx().saveSettingsDebounced?.();
