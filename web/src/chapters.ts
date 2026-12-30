// Chapter layer: Busuu's chapter order and the checkpoint gate.
//
// Every unit is a chapter. A chapter opens only when the chapter before it has
// passed its checkpoint, and the checkpoint is a test drawn from that chapter's
// own items. The gate is computed from stored course state, so it survives a
// force-close and a fresh session.
import { COURSE, unitTest } from './course';
import type { Cefr, CourseState, CourseUnit } from './course';
import type { Scenario } from './content';

/** Busuu's A1 chapter sequence, mapped onto our topics. Our topics are coarser
 *  than Busuu's chapters, so several chapters land on one topic; a topic takes
 *  the position of the first chapter it answers to. Topics Busuu's A1 never
 *  covers (work, health, money) come after the 37th chapter rather than being
 *  forced into it. */
const A1_CHAPTER_OF: Partial<Record<Scenario, number>> = {
    basics: 1, // Introductions
    smalltalk: 2, // Greetings
    travel: 8, // New places
    study: 11, // Study goals
    food: 12, // At the table
    phone: 16, // On the phone
    numbers: 18, // Personal details
    time: 19, // Time
    daily: 21, // Routines
    hobbies: 23, // Hobbies
    restaurant: 25, // At a café
    shopping: 26, // Shopping
    directions: 29, // Places around town
    weather: 30, // The weather
    family: 32, // My family
    home: 34, // My home
    appointments: 37, // Appointments
};

const AFTER_CHAPTERS = 100;

function orderIndex(unit: CourseUnit): number {
    const mapped = A1_CHAPTER_OF[unit.sc];
    return mapped === undefined ? AFTER_CHAPTERS : mapped;
}

/** Units of a level in teaching order. A1 follows Busuu's chapter sequence;
 *  every other level keeps its existing order. */
export function orderedUnits(level: Cefr): CourseUnit[] {
    const units = COURSE.filter((u) => u.level === level);
    if (level !== 'A1') return units;
    return units
        .map((u, i) => ({ u, i }))
        .sort((a, b) => orderIndex(a.u) - orderIndex(b.u) || a.i - b.i)
        .map((x) => x.u);
}

export function gateId(unitId: string): string {
    return `gate-${unitId}`;
}

export function gatePassed(state: CourseState, unitId: string): boolean {
    return Boolean((state.checkpoints || {})[gateId(unitId)]);
}

/** The chapter that has to be passed before this one opens, if any. */
export function previousUnit(level: Cefr, unitId: string): CourseUnit | undefined {
    const units = orderedUnits(level);
    const i = units.findIndex((u) => u.id === unitId);
    if (i <= 0) return undefined;
    return units[i - 1];
}

/** A chapter is open when it is the first of its level, when its own gate is
 *  already passed, or when the chapter before it has been passed. Content that
 *  was already completed before gates existed stays open. */
export function unitOpen(state: CourseState, level: Cefr, unitId: string): boolean {
    if (gatePassed(state, unitId)) return true;
    if (state.units[unitId]) return true;
    const prev = previousUnit(level, unitId);
    if (!prev) return true;
    return gatePassed(state, prev.id) || Boolean(state.units[prev.id]);
}

export function unitIndex(level: Cefr, unitId: string): number {
    return orderedUnits(level).findIndex((u) => u.id === unitId) + 1;
}

export function unitTotal(level: Cefr): number {
    return orderedUnits(level).length;
}

/** The items a chapter's checkpoint asks about. */
export function gateItems(unit: CourseUnit, seed: number = 1): string[] {
    return unitTest(unit, seed);
}

export type GateRecord = { score: number; at: string };

/** Clear one level and only that level: its units, lessons, gates, checkpoints,
 *  grammar, speaking and fluency records, and its certificate. Streak, stars,
 *  daily stats and the review schedule are untouched. */
export function resetLevel(state: CourseState, level: Cefr): CourseState {
    const units = COURSE.filter((u) => u.level === level);
    const unitIds = new Set(units.map((u) => u.id));
    const lessonIds = new Set(units.flatMap((u) => u.lessons.map((l) => l.id)));
    const keep = <T,>(rec?: Record<string, T>): Record<string, T> => {
        const out: Record<string, T> = {};
        for (const [k, v] of Object.entries(rec || {})) {
            if (unitIds.has(k) || unitIds.has(k.replace(/^gate-/, '')) || lessonIds.has(k)) continue;
            if (k.startsWith(`cp-${level}-`)) continue;
            out[k] = v as T;
        }
        return out;
    };
    const certs = { ...state.certs };
    delete certs[level];
    return {
        ...state,
        units: keep(state.units),
        lessons: keep(state.lessons),
        checkpoints: keep(state.checkpoints),
        grammar: keep(state.grammar),
        speaking: keep(state.speaking),
        fluency: keep(state.fluency),
        certs,
    };
}

/** How many items of a level are cleared, for the reset confirmation line. */
export function levelItemCount(level: Cefr): number {
    return COURSE.filter((u) => u.level === level).reduce((n, u) => n + u.items.length, 0);
}
