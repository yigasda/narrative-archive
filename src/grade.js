// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// 중요도로 버전 정하기: the draft model reads the whole archive and grades each numbered section (A · B · C);
// the code then fits the archive to the user's token target, shortening C first, then B, never A.
// This file is pure (no host imports): the prompt, reading the answer, and the fit. The window is in gradeui.js.

export const AI_SYS_GRADE = `GOAL
Grade every numbered section of a story archive by how much the story loses if the section is shortened.
The grades decide which sections stay word for word when the archive must fit a size limit.

YOU GET
- ARCHIVE: the whole archive: numbered sections (## #from–#to — title), then STATE and OPEN.
- SKIP (sometimes): sections already settled. Read them as story, do not grade them.

WHY FIRST
- Read the whole archive before grading. A section's weight shows in what comes after it.
- For each section, write "why" before "grade": what later parts of the story still rest on from this section,
  or that nothing later rests on it.

GRADES
- "A" stays word for word. The story would be told wrong without its detail: a character changes here
  (a cold man first softens, a belief breaks), a bond turns (first trust, a betrayal, a confession, a break),
  something STATE or OPEN still holds starts here, or later sections come back to this scene, its objects or its lines.
- "B" may be shortened to its facts. It matters, but how it happened can be told in fewer words.
- "C" may shrink to a few lines. It carries the story from one place to the next: travel, daily routine,
  a scene whose outcome a later section repeats.
- A slow change counts: when a character changes over many sections, each section where a step shows is "A", not only the last one.
- "A" is for sections the story cannot be told without. A section that is only good is "B".
- Grade by the story, not by age or length. An early section can be "A"; a recent one can be "C".

JSON (one object, nothing before or after it)
{"sections":[{"n":"#318–#322","why":"…","grade":"A"}]}
- One entry per section that is not in SKIP, in archive order. "n" is the section's title up to the long dash.
- "why": one short line in Korean.`;

// the most archive sent in one request (tokens); past it, sections already at their gist go in as the gist
export const GRADE_INPUT_MAX = 35000;
export const GRADES = ['A', 'B', 'C'];

// "Y1 #318–#322 — Unbekannt (…)" → "y1#318-#322": what "n" is matched on
export const gradeName = t => { const x = String(t || '').replace(/^#{1,6}\s+/, ''); return (x.match(/^.*?#\d+\s*[–—~-]\s*#?\d+/)?.[0] ?? x.split(/\s+—\s+/)[0]).replace(/[–—~]/g, '-').replace(/\s+/g, '').toLowerCase(); };

// the model's answer → Map(name → { grade, why }). Entries that can't be read are left out
export function parseGrades(out) {
    const got = new Map();
    const text = String(out || '');
    const take = e => {
        const g = String(e?.grade || '').trim().toUpperCase();
        const n = gradeName(e?.n);
        if (n && GRADES.includes(g) && !got.has(n)) got.set(n, { grade: g, why: String(e?.why || '').replace(/\s+/g, ' ').trim() });
    };
    const a = text.indexOf('{'), b = text.lastIndexOf('}');
    try { const j = JSON.parse(text.slice(a, b + 1)); (Array.isArray(j) ? j : j.sections || []).forEach(take); } catch { /* cut short or wrapped: read entry by entry */ }
    if (!got.size) for (const mt of text.matchAll(/\{[^{}]*\}/g)) { try { take(JSON.parse(mt[0])); } catch { /* not an entry */ } }
    return got;
}

// a short version this small is not taken down to the gist (same floor as the forgetting curve)
const GIST_FLOOR = 200;

// rows: numbered sections oldest first — { k, grade ('A'|'B'|'C'|''), fixed ('' | the version it is held at), tok: { long, short, line } }
// base: tokens of everything else in the archive. target: 0 = no limit.
// → { want: Map(k → 'long'|'short'|'line'), total, floor, fits }
//   floor = the smallest the archive can get (A whole, the rest at their gist); fits = total ≤ target
export function fitGrades(rows, target, base = 0) {
    const want = new Map(rows.map(r => [r.k, r.fixed || 'long']));
    const sum = () => base + rows.reduce((a, r) => a + (r.tok[want.get(r.k)] || 0), 0);
    const least = r => (r.tok.short <= GIST_FLOOR ? 'short' : 'line');
    const floor = base + rows.reduce((a, r) => a + (r.tok[r.fixed || (r.grade === 'B' || r.grade === 'C' ? least(r) : 'long')] || 0), 0);
    let total = sum();
    target = Math.max(0, Number(target) || 0);
    if (target) {
        // the least important go first, and each goes a step at a time: every C to its short version, then to its gist, then B the same way
        fit: for (const g of ['C', 'B']) for (const step of ['short', 'line']) for (const r of rows) {
            if (total <= target) break fit;
            if (r.fixed || r.grade !== g) continue;
            const cur = want.get(r.k);
            if (step === 'short' ? cur !== 'long' : cur !== 'short' || least(r) !== 'line') continue;
            if (r.tok[step] >= r.tok[cur]) continue;
            total -= r.tok[cur] - r.tok[step];
            want.set(r.k, step);
        }
    }
    return { want, total, floor, fits: !target || total <= target };
}
