// The course ladder: CEFR levels -> units -> short lessons, plus checkpoints,
// a level test, a placement test and certificates. Built from the same item pool
// the daily session draws on, so a lesson and a session teach the same things.
import { SCENARIO_HINTS, SCENARIO_ORDER, SCENARIOS, SENTENCES, WORDS } from './content';
import { t } from './chrome';
import type { Scenario } from './content';
import { ar } from './numbers';
import { CONVOS, composeConvo, convoItems } from './convos';
import type { Convo } from './convos';
import { dayKey } from './engine';
import type { Stats } from './engine';

export type Cefr = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export const CEFR: { key: Cefr; lv: number | null; label: string; labelEn: string; canDo: string; canDoEn: string }[] = [
    { key: 'A1', lv: 1, labelEn: 'A1 · Beginner', label: 'A1 · مبتدئ', canDo: 'تعريف بنفسك، تحيات، أرقام، أسئلة قصيرة.', canDoEn: 'Introducing yourself, greetings, numbers, short questions.' },
    { key: 'A2', lv: 2, labelEn: 'A2 · Elementary', label: 'A2 · أساسي', canDo: 'مواقف يومية، إيميلات قصيرة، وكلام شغل بسيط.', canDoEn: 'Everyday situations, short emails, and simple work talk.' },
    { key: 'B1', lv: 3, labelEn: 'B1 · Intermediate', label: 'B1 · متوسط', canDo: 'اجتماعات، رأي ومناقشة، ومواقف مش متوقعة.', canDoEn: 'Meetings, opinions and discussion, and unexpected situations.' },
    { key: 'B2', lv: 4, labelEn: 'B2 · Upper intermediate', label: 'B2 · فوق المتوسط', canDo: 'مناقشة، إقناع، ونصوص أطول بدقة.', canDoEn: 'Discussion, persuasion, and longer texts with accuracy.' },
    { key: 'C1', lv: 5, labelEn: 'C1 · Advanced', label: 'C1 · متقدم', canDo: 'تعبير دقيق، نص رسمي، ونقاش من غير تحضير.', canDoEn: 'Precise expression, formal writing, and discussion without preparation.' },
    { key: 'C2', lv: 6, labelEn: 'C2 · Mastery', label: 'C2 · إتقان', canDo: 'فروق دقيقة في المعنى، أسلوب، وتعابير اصطلاحية.', canDoEn: 'Fine differences in meaning, style, and idioms.' },
];

export type Lesson = { id: string; title: string; titleEn: string; preview: string; items: string[] };
export type CourseUnit = {
    id: string;
    level: Cefr;
    sc: Scenario;
    title: string;
    titleEn: string;
    canDo: string;
    canDoEn: string;
    lessons: Lesson[];
    items: string[];
};

const LEVEL_OF_LV: Record<number, Cefr> = { 1: 'A1', 2: 'A2', 3: 'B1', 4: 'B2', 5: 'C1', 6: 'C2' };

/** The profile stores a 1–6 level; every screen that names a level shows CEFR. */
export function cefrOfLevel(lv: number): Cefr {
    return LEVEL_OF_LV[lv] || 'A1';
}
/** The line under a topic at a given level: never the A1 wording on a B1 row. */
export function hintFor(sc: Scenario, lv: number): string {
    return SCENARIO_HINTS[lv]?.[sc] || SCENARIOS[sc].hint;
}

const LESSON_SIZE = 6;

function build(): CourseUnit[] {
    const out: CourseUnit[] = [];
    for (const lv of [1, 2, 3, 4, 5, 6]) {
        const level = LEVEL_OF_LV[lv];
        const byScenario = new Map<Scenario, string[]>();
        for (const s of SENTENCES) if (s.lv === lv) byScenario.set(s.sc, [...(byScenario.get(s.sc) || []), s.id]);
        for (const w of WORDS) if (w.lv === lv) byScenario.set(w.sc, [...(byScenario.get(w.sc) || []), w.id]);
        // B2 has fewer items per topic, so two topics share a unit instead of
        // leaving twelve units of three exercises each.
        const rank = (sc: Scenario) => {
            const i = SCENARIO_ORDER.indexOf(sc);
            return i === -1 ? 99 : i;
        };
        const groups: { scs: Scenario[]; ids: string[] }[] = [];
        if (lv === 4) {
            // pair the biggest topic with the smallest so every unit lands at a
            // similar size instead of one fat unit and one three-item unit
            const entries = [...byScenario.entries()].sort((a, b) => b[1].length - a[1].length);
            const left: typeof entries = [];
            const right: typeof entries = [];
            entries.forEach((e, i) => (i % 2 === 0 ? left : right).push(e));
            const pairs = Math.max(left.length, right.length);
            for (let i = 0; i < pairs; i++) {
                const pair = [left[i], right[right.length - 1 - i]].filter(Boolean) as typeof entries;
                groups.push({ scs: pair.map((e) => e[0]), ids: pair.flatMap((e) => e[1]) });
            }
        } else {
            const entries = [...byScenario.entries()].sort((a, b) => rank(a[0]) - rank(b[0]));
            for (const [sc, ids] of entries) groups.push({ scs: [sc], ids });
        }
        // a two-item unit is a stub, not a lesson: fold it into the unit before it
        if (lv !== 4) {
            for (let i = groups.length - 1; i > 0; i--) {
                if (groups[i].ids.length < 6) {
                    groups[i - 1].ids = [...groups[i - 1].ids, ...groups[i].ids];
                    groups[i - 1].scs = [...groups[i - 1].scs, ...groups[i].scs];
                    groups.splice(i, 1);
                }
            }
        }
        for (const { scs, ids } of groups) {
            const sc = scs[0];
            // words first in a lesson reads badly; interleave so each lesson has both
            const sentences = ids.filter((id) => SENTENCES.some((s) => s.id === id));
            const words = ids.filter((id) => WORDS.some((w) => w.id === id));
            const mixed: string[] = [];
            let i = 0;
            let j = 0;
            while (i < sentences.length || j < words.length) {
                for (let k = 0; k < 2 && i < sentences.length; k++) mixed.push(sentences[i++]);
                if (j < words.length) mixed.push(words[j++]);
            }
            const lessons: Lesson[] = [];
            for (let k = 0; k < mixed.length; k += LESSON_SIZE) {
                const items = mixed.slice(k, k + LESSON_SIZE);
                const firstSentence = items.find((id) => SENTENCES.some((s) => s.id === id));
                const preview = firstSentence ? (SENTENCES.find((s) => s.id === firstSentence) as any).ar : `كلمات ${SCENARIOS[sc].ar}`;
                lessons.push({
                    id: `${level}-${sc}-l${lessons.length + 1}`,
                    title: `الدرس ${ar(lessons.length + 1)}`,
                    titleEn: `Lesson ${lessons.length + 1}`,
                    preview: String(preview).length > 46 ? `${String(preview).slice(0, 46)}…` : String(preview),
                    items,
                });
            }
            // a one-item lesson reads as a mistake; fold short tails into the lesson before
            if (lessons.length > 1 && lessons[lessons.length - 1].items.length < 3) {
                const tail = lessons.pop() as Lesson;
                const prev = lessons[lessons.length - 1];
                prev.items = [...prev.items, ...tail.items];
            }
            out.push({
                id: `${level}-${sc}`,
                level,
                sc,
                title: scs.map((x) => SCENARIOS[x].ar).join(' و'),
                titleEn: scs.map((x) => SCENARIOS[x].en).join(' and '),
                canDo: hintFor(sc, lv),
                canDoEn: SCENARIOS[sc].hintEn,
                lessons,
                items: mixed,
            });
        }
    }
    return out;
}

/** What a chapter row says under its title. The scenario hint was written for
 *  A1 ("your name, where you are from"), so above A1 it would promise beginner
 *  content over B1 items. Above A1 the line is the chapter's own first sentence
 *  instead: real material, not a label that guesses. */
export function unitBlurb(u: CourseUnit): string {
    return u.canDo;
}

export function unitBlurbEn(u: CourseUnit): string {
    return u.canDoEn;
}

const MAX_LESSONS = 6;

/** A chapter is at most six lessons and about 36 items. It splits at a lesson boundary,
 *  never mid-lesson, and each part is named as a part of the chapter it came from. */
function splitUnit(u: CourseUnit): CourseUnit[] {
    if (u.lessons.length <= MAX_LESSONS) return [u];
    const parts = Math.ceil(u.lessons.length / MAX_LESSONS);
    const out: CourseUnit[] = [];
    for (let p = 0; p < parts; p++) {
        const slice = u.lessons.slice(p * MAX_LESSONS, (p + 1) * MAX_LESSONS);
        const id = `${u.id}-p${p + 1}`;
        const items = slice.flatMap((l) => l.items);
        // each part shows something it actually contains, not the whole chapter's promise
        const sample = SENTENCES.find((x) => items.includes(x.id));
        // كلمة واحدة نضيفة، مش عبارة ولا جملة: العربي في النص ما ينفعش يبقى فيه
        // «effect. enormous» من غير أقواس. لو مفيش كلمة مفردة ناخد اللي عندنا.
        const picked = WORDS.filter((x) => items.includes(x.id)).map((x) => x.w);
        const single = picked.filter((w) => /^[A-Za-z][A-Za-z'-]*$/.test(w));
        const sampleWords = (single.length ? single : picked).slice(0, 2);
        out.push({
            ...u,
            id,
            canDo: sample
                ? `تقول جمل زي «${sample.ar}»`
                : sampleWords.length
                    ? `كلمات زي ${sampleWords.map((w) => `«${w}»`).join(' و')}`
                    : u.canDo,
            title: `${u.title} · الجزء ${ar(p + 1)} من ${ar(parts)}`,
            titleEn: `${u.titleEn} · part ${p + 1} of ${parts}`,
            lessons: slice.map((l, i) => ({ ...l, id: `${id}-l${i + 1}` })),
            items,
        });
    }
    return out;
}

export const COURSE: CourseUnit[] = build().flatMap(splitUnit);

/** Old chapter ids that were split keep their progress on the first new part:
 *  a layout decision must never quietly reset someone's work. */
export function migrateCourse(state: CourseState): CourseState {
    const ids = new Set(COURSE.map((u) => u.id));
    const units = { ...state.units };
    let changed = false;
    for (const [id, value] of Object.entries(state.units)) {
        if (!ids.has(id) && ids.has(`${id}-p1`)) {
            units[`${id}-p1`] = value;
            delete units[id];
            changed = true;
            continue;
        }
        // Builds before this one stamped every chapter below the placement as
        // 100% done. Those were never studied, so drop them and keep the record.
        if ((value as { skipped?: boolean }).skipped) {
            delete units[id];
            changed = true;
        }
    }
    return changed ? { ...state, units } : state;
}

export function lessonsPhrase(n: number): string {
    if (n === 1) return t('درس واحد', 'one lesson');
    if (n === 2) return t('درسان', 'two lessons');
    return t(`${ar(n)} دروس`, `${n} lessons`);
}

export function drillsPhrase(n: number): string {
    if (n === 1) return t('تدريب واحد', 'one drill');
    if (n === 2) return t('تدريبان', 'two drills');
    return t(`${ar(n)} تدريبات`, `${n} drills`);
}

export function unitsOfLevel(level: Cefr): CourseUnit[] {
    return COURSE.filter((u) => u.level === level);
}

export function unitById(id: string): CourseUnit | undefined {
    return COURSE.find((u) => u.id === id);
}

export function levelItems(level: Cefr): string[] {
    return COURSE.filter((u) => u.level === level).flatMap((u) => u.items);
}

/** A conversation checkpoint: after every three lessons, a dialogue that reuses
 *  the items those three lessons taught, comprehension questions on it, and one
 *  line the learner says out loud. */
export type Checkpoint = {
    id: string;
    level: Cefr;
    unitId: string;
    lessonIds: string[];
    items: string[];
    convo: Convo;
    written: boolean;
};

const CHECKPOINT_EVERY = 3;

function buildCheckpoints(): Checkpoint[] {
    const out: Checkpoint[] = [];
    for (const level of ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as Cefr[]) {
        const units = COURSE.filter((u) => u.level === level);
        const flat: { unitId: string; lesson: Lesson }[] = [];
        for (const u of units) for (const l of u.lessons) flat.push({ unitId: u.id, lesson: l });
        let n = 0;
        for (let i = 0; i < flat.length; i += CHECKPOINT_EVERY) {
            const group = flat.slice(i, i + CHECKPOINT_EVERY);
            // a one-lesson checkpoint at the end of a level is thin: fold it back
            if (group.length === 1 && flat.length > 1) {
                const prev = out[out.length - 1];
                if (prev && prev.level === level) {
                    prev.lessonIds = [...prev.lessonIds, group[0].lesson.id];
                    prev.items = [...prev.items, ...group[0].lesson.items];
                    prev.unitId = group[0].unitId;
                }
                continue;
            }
            const items = group.flatMap((g) => g.lesson.items);
            const scs = group.map((g) => g.lesson.id.split('-')[1] as Scenario);
            const best = pickConvo(items, level, scs);
            out.push({
                id: `cp-${level}-${++n}`,
                level,
                unitId: group[group.length - 1].unitId,
                lessonIds: group.map((g) => g.lesson.id),
                items,
                convo: best.convo,
                written: best.written,
            });
        }
    }
    return out;
}

/** The written dialogue that best matches what these lessons taught; if none has
 *  enough overlap, build one from the lessons themselves. */
function pickConvo(items: string[], level: Cefr, scs: Scenario[]): { convo: Convo; written: boolean } {
    const lv = (['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as Cefr[]).indexOf(level) + 1;
    const set = new Set(items);
    let best: Convo | null = null;
    let bestScore = 0;
    for (const c of CONVOS) {
        if (c.level !== lv) continue;
        if (!scs.includes(c.sc)) continue;
        const score = convoItems(c).filter((id) => set.has(id)).length;
        if (score > bestScore) {
            best = c;
            bestScore = score;
        }
    }
    if (best && bestScore >= 2) return { convo: best, written: true };
    return { convo: composeConvo(items, lv as 1 | 2 | 3 | 4, scs[0] || 'daily'), written: false };
}

export const CHECKPOINTS: Checkpoint[] = buildCheckpoints();

export function checkpointsOfLevel(level: Cefr): Checkpoint[] {
    return CHECKPOINTS.filter((c) => c.level === level);
}

export function checkpointDone(state: CourseState, id: string): boolean {
    return Boolean((state.checkpoints || {})[id]);
}

export type CourseState = {
    units: Record<string, { score: number; at: string; skipped?: boolean }>;
    lessons?: Record<string, string>;
    certs: Partial<Record<Cefr, { score: number; at: string }>>;
    placement?: { level: Cefr; score: number; at: string; byLevel?: Record<string, { correct: number; total: number }> };
    checkpoints?: Record<string, { score: number; at: string }>;
    grammar?: Record<string, { score: number; at: string }>;
    /** Per-chapter speaking practice, keyed by unit id. */
    speaking?: Record<string, { score: number; at: string }>;
    /** Per-chapter developing-fluency round, keyed by unit id. */
    fluency?: Record<string, { score: number; at: string }>;
};

export const EMPTY_COURSE: CourseState = { units: {}, lessons: {}, certs: {}, checkpoints: {} };

/** One place to change the certificate wording. */
export const CERT_TITLE = 'شهادة إتمام المستوى';
export const CERT_TITLE_EN = 'Level completion certificate';
export const CERT_ISSUER = 'لِسان — الإنجليزية كل يوم';

export function unitDone(state: CourseState, unitId: string): boolean {
    return Boolean(state.units[unitId]);
}

export function levelProgress(state: CourseState, level: Cefr): { done: number; total: number } {
    const units = unitsOfLevel(level);
    return { done: units.filter((u) => state.units[u.id]).length, total: units.length };
}

/** Where the ladder marks "you are here": the first level at or after the
 *  placement that still has chapters left. */
export function currentLevel(state: CourseState): Cefr {
    const from = state.placement ? CEFR_ORDER.indexOf(state.placement.level) : 0;
    for (let i = Math.max(0, from); i < CEFR_ORDER.length; i++) {
        const p = levelProgress(state, CEFR_ORDER[i]);
        if (p.total > 0 && p.done < p.total) return CEFR_ORDER[i];
    }
    return 'C2';
}

/** A certificate needs real chapters, so a level the placement skipped past
 *  never offers one. */
export function certificateReady(state: CourseState, level: Cefr): boolean {
    if (placedPast(state, level)) return false;
    const p = levelProgress(state, level);
    return p.total > 0 && p.done === p.total;
}

/** Deterministic-ish sample so a test does not repeat the same order every time. */
function sample(ids: string[], count: number, seed: number): string[] {
    const pool = [...ids];
    let s = seed;
    const out: string[] = [];
    while (out.length < count && pool.length) {
        s = (s * 1103515245 + 12345) % 2147483648;
        const idx = s % pool.length;
        out.push(pool.splice(idx, 1)[0]);
    }
    return out;
}

export function unitTest(unit: CourseUnit, seed: number = Date.now()): string[] {
    return sample(unit.items, Math.min(10, unit.items.length), seed);
}

export function levelTest(level: Cefr, seed: number = Date.now()): string[] {
    return sample(levelItems(level), Math.min(16, levelItems(level).length), seed);
}

/** A level test or a unit test is cleared at four fifths right. One rule, in one place. */
export const TEST_PASS = 0.8;

export function passesTest(correct: number, answered: number): boolean {
    if (answered <= 0) return false;
    return correct / answered >= TEST_PASS;
}

export const CEFR_ORDER: Cefr[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/** How many items the placement asks at each level. The same count everywhere,
 *  so the result can reach C2 instead of stopping at B1. */
export const PLACEMENT_PER_LEVEL = 3;

/** A level counts as cleared when two thirds of its own items are right. */
export const PLACEMENT_FLOOR = 2 / 3;

/** Placement asks the same number of items from every level, easiest first. */
export function placementTest(seed: number = Date.now()): string[] {
    return CEFR_ORDER.flatMap((level, i) => sample(levelItems(level), PLACEMENT_PER_LEVEL, seed + i * 17));
}

export type PlacementScore = {
    level: Cefr;
    score: number;
    byLevel: Record<string, { correct: number; total: number }>;
};

/** Which level an item belongs to, read from the pool it lives in. */
export function levelOfItem(id: string): Cefr | null {
    for (const level of CEFR_ORDER) {
        if (levelItems(level).includes(id)) return level;
    }
    return null;
}

/** Score the run level by level and walk up from A1, stopping at the first level
 *  he does not clear: one lucky answer at C2 cannot lift him over a failed B1. */
export function placementScore(log: { item: string; correct: boolean }[]): PlacementScore {
    const byLevel: Record<string, { correct: number; total: number }> = {};
    const seen = new Set<string>();
    let right = 0;
    let answered = 0;
    for (const entry of log) {
        if (seen.has(entry.item)) continue;
        seen.add(entry.item);
        const level = levelOfItem(entry.item);
        if (!level) continue;
        const row = byLevel[level] || { correct: 0, total: 0 };
        row.total += 1;
        if (entry.correct) {
            row.correct += 1;
            right += 1;
        }
        byLevel[level] = row;
        answered += 1;
    }
    let placed: Cefr = 'A1';
    for (const level of CEFR_ORDER) {
        const row = byLevel[level];
        if (!row || row.total === 0) break;
        if (row.correct / row.total < PLACEMENT_FLOOR) break;
        placed = level;
    }
    return { level: placed, score: answered > 0 ? Math.round((right / answered) * 100) : 0, byLevel };
}

/** Record where the placement put him. Chapters below it are levels he skipped,
 *  not work he finished, so they are left alone and the app says so. */
export function withPlacement(state: CourseState, result: PlacementScore): CourseState {
    return {
        ...state,
        placement: { level: result.level, score: result.score, at: dayKey(), byLevel: result.byLevel },
    };
}

/** A level the placement skipped past: he starts above it. */
export function placedPast(state: CourseState, level: Cefr): boolean {
    if (!state.placement) return false;
    return CEFR_ORDER.indexOf(level) < CEFR_ORDER.indexOf(state.placement.level);
}

/** The level the plan starts at: the placement when there is one. */
export function startLevel(state: CourseState): Cefr | null {
    return state.placement ? state.placement.level : null;
}

/** Sessions finished since Monday, against a weekly goal. */
export function weekProgress(stats: Stats, goal: number, today: string = dayKey()): { done: number; goal: number } {
    const d = new Date(`${today}T12:00:00`);
    const dow = (d.getDay() + 6) % 7; // Monday = 0
    let done = 0;
    for (let i = 0; i <= dow; i++) {
        const day = new Date(d.getTime() - i * 86400000);
        const key = dayKey(day);
        if (stats.days[key]) done++;
    }
    return { done, goal };
}
