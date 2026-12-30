// Placement -> plan, and the plan standing without interests.
// Runs on the real course data and the real session builder, no mocks.
//   node test/run.mjs   (or see web/test/run.sh)
import {
    CEFR_ORDER,
    EMPTY_COURSE,
    PLACEMENT_PER_LEVEL,
    certificateReady,
    currentLevel,
    levelOfItem,
    levelProgress,
    migrateCourse,
    placedPast,
    placementScore,
    placementTest,
    unitsOfLevel,
    withPlacement,
} from '../src/course';
import type { CourseState, Cefr } from '../src/course';
import { buildSession } from '../src/engine';
import type { Profile, Stats } from '../src/engine';
import { PURPOSES } from '../src/content';
import { planLine, planTopics } from '../src/planning';

let pass = 0;
const failures: string[] = [];
const log: string[] = [];
function ok(name: string, cond: boolean, detail = '') {
    if (cond) {
        pass += 1;
        log.push(`PASS  ${name}`);
    } else {
        failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
        log.push(`FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
    }
}
function eq(name: string, got: unknown, want: unknown) {
    ok(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
}

const STATS0: Stats = { days: {}, streak: 0, lastDay: '', sessions: 0 };
const STATS1: Stats = { days: { '2026-12-25': { n: 6, c: 5, min: 8 } }, streak: 1, lastDay: '2026-12-25', sessions: 1 };
const NOW = new Date('2026-12-26T10:00:00');
const profile = (level: number, purpose: Profile['purpose'] = 'work'): Profile => ({
    level: level as Profile['level'],
    purpose,
    time: 'evening',
    minutes: 10,
    startedOn: '2026-12-01',
});
const itemLevel = (id: string) => levelOfItem(id);
/** 1..6 for the level an item belongs to, 0 when it belongs to none. */
const itemRank = (id: string) => {
    const lv = levelOfItem(id);
    return lv ? CEFR_ORDER.indexOf(lv) + 1 : 0;
};

// 1 — the test itself
const ids = placementTest(12345);
const perLevel: Record<string, number> = {};
for (const id of ids) {
    const lv = itemLevel(id) || 'none';
    perLevel[lv] = (perLevel[lv] || 0) + 1;
}
eq('placement asks items from all six levels', CEFR_ORDER.filter((l) => perLevel[l]).length, 6);
eq('placement asks the same count at every level', CEFR_ORDER.map((l) => perLevel[l]), CEFR_ORDER.map(() => PLACEMENT_PER_LEVEL));
eq('placement size', ids.length, CEFR_ORDER.length * PLACEMENT_PER_LEVEL);
ok('placement has no duplicates', new Set(ids).size === ids.length);

// 2 — scoring walks up from A1 and stops at the first level he fails
const answers = (right: Partial<Record<Cefr, number>>) => {
    const out: { item: string; correct: boolean }[] = [];
    for (const level of CEFR_ORDER) {
        const items = ids.filter((id) => itemLevel(id) === level);
        const rightHere = right[level] ?? items.length;
        items.forEach((item, i) => out.push({ item, correct: i < rightHere }));
    }
    return out;
};
eq('all right places at C2', placementScore(answers({})).level, 'C2');
eq('one slip at C2 still places at C1', placementScore(answers({ C2: 1 })).level, 'C1');
eq('A1+A2 cleared, B1 failed places at A2', placementScore(answers({ B1: 1 })).level, 'A2');
eq('only A1 cleared places at A1', placementScore(answers({ A2: 1 })).level, 'A1');
eq('failing A2 but acing B2 cannot skip a level', placementScore(answers({ A2: 0, B1: 3, B2: 3, C1: 3, C2: 3 })).level, 'A1');
const scored = placementScore(answers({ C2: 1 }));
eq('score is the percentage of items right', scored.score, Math.round(((ids.length - 2) / ids.length) * 100));
eq('byLevel is kept for every level asked', Object.keys(scored.byLevel).sort(), [...CEFR_ORDER].sort());

// 3 — the record, and nothing stamped as finished
for (const level of CEFR_ORDER) {
    const state = withPlacement(EMPTY_COURSE, { level, score: 80, byLevel: {} });
    eq(`placed at ${level}: no chapter is marked done`, Object.keys(state.units).length, 0);
    eq(`placed at ${level}: the ladder starts there`, currentLevel(state), level);
    eq(`placed at ${level}: the record is durable`, state.placement?.level, level);
    const below = CEFR_ORDER.slice(0, CEFR_ORDER.indexOf(level));
    ok(
        `placed at ${level}: no certificate offered for skipped levels`,
        below.every((l) => !certificateReady(state, l)),
        below.filter((l) => certificateReady(state, l)).join(',')
    );
    ok(
        `placed at ${level}: skipped levels read as placed past`,
        below.every((l) => placedPast(state, l)) && !placedPast(state, level)
    );
}

// 4 — old builds stamped skipped chapters as done; loading drops them
const legacy: CourseState = {
    units: { 'A1-email': { score: 100, at: '2026-01-01', skipped: true }, 'A1-smalltalk': { score: 78, at: '2026-01-02' } },
    lessons: {},
    certs: {},
};
const cleaned = migrateCourse(legacy);
eq('migration drops chapters a placement stamped as done', Object.keys(cleaned.units), ['A1-smalltalk']);
eq('migration keeps real progress', cleaned.units['A1-smalltalk'].score, 78);

// 5 — the first session after the test is chapter one of the placed level
for (const level of CEFR_ORDER) {
    const state = withPlacement(EMPTY_COURSE, { level, score: 80, byLevel: {} });
    const chapter = unitsOfLevel(level)[0];
    const session = buildSession(profile(1), {}, STATS0, NOW, state);
    ok(`placed at ${level}: first session is not empty`, session.steps.length >= 4, `${session.steps.length} steps`);
    eq(`placed at ${level}: first session runs in first-chapter mode`, session.mode, 'first');
    ok(
        `placed at ${level}: first session opens chapter one`,
        chapter.items.includes(session.steps[0].item.id),
        session.steps[0].item.id
    );
    ok(
        `placed at ${level}: first session stays inside the placed level`,
        session.steps.every((s) => itemRank(s.item.id) >= CEFR_ORDER.indexOf(level) + 1),
        session.steps.map((s) => `${s.item.id}:${itemLevel(s.item.id)}`).join(' ')
    );
    eq(`placed at ${level}: first session takes the chapter's topic`, session.theme, chapter.sc);
}

// 6 — every later session stays at or above the placed level
for (const level of CEFR_ORDER) {
    const state = withPlacement(EMPTY_COURSE, { level, score: 80, byLevel: {} });
    const session = buildSession(profile(1), {}, STATS1, NOW, state);
    const floor = CEFR_ORDER.indexOf(level) + 1;
    ok(
        `placed at ${level}: a normal session draws nothing below the level`,
        session.steps.every((s) => (itemLevel(s.item.id) ? CEFR_ORDER.indexOf(itemLevel(s.item.id)!) + 1 >= floor : true)),
        session.steps.map((s) => `${s.item.id}:${itemLevel(s.item.id)}`).join(' ')
    );
    ok(`placed at ${level}: a normal session is still a session`, session.steps.length >= 4, `${session.steps.length} steps`);
}

// 7 — abandoned halfway changes nothing
const before = withPlacement(EMPTY_COURSE, { level: 'B1', score: 80, byLevel: {} });
const afterAbandon = migrateCourse(before);
eq('abandoning the test leaves the record as it was', afterAbandon.placement?.level, 'B1');
eq('abandoning the test adds no chapters', Object.keys(afterAbandon.units).length, 0);
eq('a fresh install has no placement at all', EMPTY_COURSE.placement, undefined);

// 8 — the plan stands on goal + level alone, with no interests anywhere
for (const p of PURPOSES) {
    const prof = profile(3, p.value);
    ok(`plan for ${p.value}: has three opening topics`, planTopics(prof).length === 3, `${planTopics(prof).length}`);
    ok(`plan for ${p.value}: says what it starts with`, planLine(prof).includes('بنبدأ'), planLine(prof));
    const session = buildSession(prof, {}, STATS0, NOW, withPlacement(EMPTY_COURSE, { level: 'B1', score: 80, byLevel: {} }));
    ok(`plan for ${p.value}: first session is built`, session.steps.length >= 4, `${session.steps.length} steps`);
    ok(`plan for ${p.value}: nothing on the profile mentions interests`, !('interests' in (prof as object)));
}
const distinct = new Set(PURPOSES.map((p) => planTopics(profile(3, p.value)).join('>')));
ok('the plan differs by goal, not by a generic default', distinct.size >= 4, `${distinct.size} distinct plans`);

// 9 — the level alone moves the plan
const atA1 = buildSession(profile(1), {}, STATS1, NOW);
const atC1 = buildSession(profile(5), {}, STATS1, NOW);
const avg = (s: typeof atA1) =>
    s.steps.reduce((n, st) => n + itemRank(st.item.id), 0) / Math.max(1, s.steps.length);
ok('a C1 profile gets harder content than an A1 profile', avg(atC1) > avg(atA1), `${avg(atC1).toFixed(2)} vs ${avg(atA1).toFixed(2)}`);

// 10 — placed at the bottom keeps the app usable
const bottom = withPlacement(EMPTY_COURSE, placementScore(answers({ A2: 0 })));
eq('worst score places at A1', bottom.placement?.level, 'A1');
eq('A1 placement leaves the ladder at A1', currentLevel(bottom), 'A1');
eq('A1 placement marks nothing as past', CEFR_ORDER.filter((l) => placedPast(bottom, l)).length, 0);
const firstAtA1 = buildSession(profile(1), {}, STATS0, NOW, bottom);
ok('A1 placement still yields a first session', firstAtA1.steps.length >= 4, `${firstAtA1.steps.length} steps`);
eq('A1 placement reports A1 progress as untouched', levelProgress(bottom, 'A1').done, 0);

// 11 — placed at the top does not empty the pool
const top = withPlacement(EMPTY_COURSE, placementScore(answers({})));
eq('best score places at C2', top.placement?.level, 'C2');
const atTop = buildSession(profile(6), {}, STATS1, NOW, top);
ok('C2 placement still yields a session', atTop.steps.length >= 4, `${atTop.steps.length} steps`);
ok(
    'C2 placement draws C2 items',
    atTop.steps.every((s) => itemLevel(s.item.id) === 'C2'),
    atTop.steps.map((s) => `${s.item.id}:${itemLevel(s.item.id)}`).join(' ')
);

console.log(log.join('\n'));
console.log(`\n${pass} passed, ${failures.length} failed`);
if (failures.length) {
    console.log('failed checks:');
    for (const f of failures) console.log('  - ' + f);
    process.exit(1);
}
