import { PLANS, SCENARIOS, SENTENCES, WORDS, sentenceById, wordById } from './content';
import type { Level, Purpose, Scenario, Sentence, Word } from './content';
import { CEFR_ORDER, unitsOfLevel } from './course';
import { ar } from './numbers';
import type { Cefr, CourseState } from './course';

/** What the plan stands on: the goal he picked and the level he is at. */
export type Profile = { level: Level; purpose: Purpose; time: string; minutes?: number; startedOn: string };
export type SrsEntry = { b: number; due: string; ok: number; no: number; last?: Kind };
export type Srs = Record<string, SrsEntry>;
export type DayRec = { n: number; c: number; min: number };
export type Stats = {
    days: Record<string, DayRec>;
    streak: number;
    lastDay: string;
    sessions: number;
    freezes?: number;
};

export type Item = { t: 's' | 'w'; id: string; sc: Scenario };
export type Kind = 'word' | 'sentence' | 'listen' | 'meaning' | 'reply' | 'gap' | 'build' | 'say' | 'type' | 'ear';
export type Step = { kind: Kind; item: Item; options: string[]; answer: string };
export type Session = { mode: 'first' | 'normal' | 'return' | 'extra'; theme: Scenario; steps: Step[] };

const INTERVALS = [0, 1, 3, 7, 16, 35];
export const MAX_FREEZES = 2;

export function dayKey(d: Date = new Date()): string {
    const y = d.getFullYear();
    const m = `${d.getMonth() + 1}`.padStart(2, '0');
    const day = `${d.getDate()}`.padStart(2, '0');
    return `${y}-${m}-${day}`;
}

export function addDays(key: string, n: number): string {
    const d = new Date(`${key}T12:00:00`);
    d.setDate(d.getDate() + n);
    return dayKey(d);
}

export function daysBetween(from: string, to: string): number {
    const a = new Date(`${from}T12:00:00`).getTime();
    const b = new Date(`${to}T12:00:00`).getTime();
    return Math.round((b - a) / 86400000);
}

export function isWordId(id: string): boolean {
    return wordById.has(id);
}

export function itemOf(id: string): Item {
    if (isWordId(id)) {
        const w = wordById.get(id) as Word;
        return { t: 'w', id, sc: w.sc };
    }
    const s = sentenceById.get(id) as Sentence;
    return { t: 's', id, sc: s.sc };
}

function hash(text: string): number {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
        h ^= text.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
}

function rotate<T>(list: T[], by: number): T[] {
    if (!list.length) return list;
    const k = by % list.length;
    return [...list.slice(k), ...list.slice(0, k)];
}

export function englishOf(id: string): string {
    return isWordId(id) ? (wordById.get(id) as Word).w : (sentenceById.get(id) as Sentence).en;
}

export function arabicOf(id: string): string {
    return isWordId(id) ? (wordById.get(id) as Word).ar : (sentenceById.get(id) as Sentence).ar;
}

export function exampleOf(id: string): string {
    return isWordId(id) ? (wordById.get(id) as Word).ex : (sentenceById.get(id) as Sentence).en;
}

export function exampleArabicOf(id: string): string {
    return isWordId(id) ? (wordById.get(id) as Word).exAr : (sentenceById.get(id) as Sentence).ar;
}

/** Sentence the audio button reads for an item. */
export function audioTextOf(id: string): string {
    return exampleOf(id);
}

/** Distractors for "pick the meaning" must be the same kind of thing as the
 *  answer: a sentence is weighed against other sentences, a word against other
 *  words. Mixing the two hands him a full Arabic sentence next to two single
 *  words, which is no choice at all. */
function arabicPool(item: Item): string[] {
    const same: { id: string; sc: Scenario }[] = isWordId(item.id) ? WORDS : SENTENCES;
    const usable = (e: { id: string }) => e.id !== item.id && arabicOf(e.id) !== arabicOf(item.id);
    const local = same.filter((e) => e.sc === item.sc && usable(e)).map((e) => e.id);
    if (local.length >= 2) return local;
    return same.filter(usable).map((e) => e.id);
}

function englishPool(item: Item): string[] {
    const pool = SENTENCES.filter((s) => s.sc === item.sc).map((s) => s.id).filter((id) => id !== item.id);
    return pool.filter((id) => englishOf(id) !== englishOf(item.id));
}

export function meaningStep(kind: Kind, item: Item): Step {
    const wrong = rotate(arabicPool(item), hash(item.id + kind)).slice(0, 2).map(arabicOf);
    const answer = arabicOf(item.id);
    return { kind, item, options: rotate([answer, ...wrong], hash(item.id + kind + 'x')), answer };
}

function replyStep(item: Item): Step {
    const wrong = rotate(englishPool(item), hash(item.id + 'r')).slice(0, 2).map(englishOf);
    const answer = englishOf(item.id);
    return { kind: 'reply', item, options: rotate([answer, ...wrong], hash(item.id + 'r2')), answer };
}

/** The word exactly as it stands in its own example, or null when the example
 *  uses an inflected form ("scored" for "score"). A typed step is only fair when
 *  the learner can see the exact form he is asked to write. */
function exactForm(ex: string, w: string): string | null {
    const re = new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
    const m = ex.match(re);
    return m ? m[0] : null;
}

function typeStep(item: Item): Step {
    const w = wordById.get(item.id) as Word;
    const form = exactForm(w.ex, w.w);
    if (!form) return gapStep(item);
    return { kind: 'type', item, options: [], answer: form };
}

function gapStep(item: Item): Step {
    const w = wordById.get(item.id) as Word;
    const esc = w.w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // the form the example actually uses: "score" in "He scored twice" is "scored"
    const found = w.ex.match(new RegExp('\\b' + esc + '[a-z]*\\b', 'i'));
    const form = found ? found[0] : w.w;
    const wrong = wrongWords(item, 'g').filter((x) => x.toLowerCase() !== form.toLowerCase());
    return { kind: 'gap', item, options: rotate([form, ...wrong], hash(item.id + 'g2')), answer: form };
}

function buildStep(item: Item): Step {
    const sentence = sentenceById.get(item.id) as Sentence;
    const tokens = sentence.en.split(' ').filter(Boolean);
    const lower = tokens.map((t) => t.toLowerCase());
    const extras = WORDS.filter((w) => !lower.includes(w.w.toLowerCase()) && w.sc === sentence.sc)
        .map((w) => w.w)
        .slice(0, 4);
    const fillers = extras.length >= 2 ? extras : ['the', 'to', 'we', 'please'];
    const chips = rotate([...tokens, ...fillers.slice(0, 2)], hash(item.id + 'b'));
    return { kind: 'build', item, options: chips, answer: tokens.join(' ') };
}

function sayStep(item: Item): Step {
    return { kind: 'say', item, options: [], answer: '' };
}

/** He hears the sentence with no text on screen and picks the word that was in it.
 *  This is the step that trains the ear; the text only appears after he answers. */
/** Two different wrong words, never the same text twice: two entries in the same
 *  topic can carry the same headword. */
function wrongWords(item: Item, salt: string, count = 2): string[] {
    const target = isWordId(item.id) ? (wordById.get(item.id) as Word).w.toLowerCase() : '';
    const pool = rotate(
        [...new Set(WORDS.filter((x) => x.sc === item.sc && x.id !== item.id).map((x) => x.w))],
        hash(item.id + salt)
    );
    const out: string[] = [];
    for (const w of pool) {
        if (w.toLowerCase() === target || out.some((o) => o.toLowerCase() === w.toLowerCase())) continue;
        out.push(w);
        if (out.length >= count) break;
    }
    return out;
}

function earStep(item: Item): Step {
    const w = wordById.get(item.id) as Word;
    return { kind: 'ear', item, options: rotate([w.w, ...wrongWords(item, 'ear')], hash(item.id + 'ear2')), answer: w.w };
}

/** A word never comes back in the same shape twice in a row. The rotation is what
 *  keeps review from training one skill and calling it English: typing (production
 *  from memory), the ear (the sentence plays, the text stays hidden), the gap choice
 *  (the easy pass on a bad day) and saying it out loud. */
/** The next shape after the one he just saw, walking a ring so every skill comes
 *  round in turn instead of two of them taking turns. */
function nextInRing(ring: Kind[], prev: Kind | undefined): Kind[] {
    const last = prev ? ring.indexOf(prev) : ring.length - 1;
    const at = last < 0 ? ring.length - 1 : last;
    return ring.map((_, i) => ring[(at + i + 1) % ring.length]);
}

function wordReviewStep(item: Item, entry: SrsEntry, gentle: boolean): Step {
    const ring: Kind[] = gentle || entry.b <= 1 ? ['type', 'gap', 'ear', 'say'] : ['type', 'ear', 'gap', 'say'];
    for (const kind of nextInRing(ring, entry.last)) {
        const step = kind === 'type' ? typeStep(item) : kind === 'ear' ? earStep(item) : kind === 'say' ? sayStep(item) : gapStep(item);
        if (step.kind === kind) return step;
    }
    return gapStep(item);
}

function sentenceReviewStep(item: Item, entry: SrsEntry, gentle: boolean): Step {
    const ring: Kind[] = gentle || entry.b <= 1 ? ['listen', 'meaning', 'build', 'reply'] : ['build', 'reply', 'listen', 'meaning'];
    for (const kind of nextInRing(ring, entry.last)) {
        const step =
            kind === 'build' ? buildStep(item) : kind === 'reply' ? replyStep(item) : kind === 'meaning' ? meaningStep('meaning', item) : meaningStep('listen', item);
        if (step.kind === kind) return step;
    }
    return meaningStep('meaning', item);
}

function introSteps(item: Item, entry: SrsEntry, gentle: boolean): Step[] {
    if (item.t === 'w') return [wordReviewStep(item, entry, gentle)];
    return [sentenceReviewStep(item, entry, gentle)];
}

function wordStep(item: Item): Step {
    return { kind: 'word', item, options: [], answer: '' };
}

function sentenceStep(item: Item): Step {
    return { kind: 'sentence', item, options: [], answer: '' };
}

/** The first session after a placement opens chapter one of the placed level, and
 *  only walks on to chapter two if chapter one cannot fill a session. */
function firstFromChapter(level: Cefr, srs: Srs, MAX: number): Session {
    const chapters = unitsOfLevel(level);
    const steps: Step[] = [];
    const add = (list: Step[]) => {
        for (const s of list) {
            if (steps.length >= MAX) return;
            steps.push(s);
        }
    };
    for (const chapter of chapters) {
        const fresh = chapter.items.filter((id) => !srs[id]);
        const words = fresh.filter((id) => isWordId(id));
        const sents = fresh.filter((id) => !isWordId(id));
        if (words[0]) add([wordStep(itemOf(words[0])), typeStep(itemOf(words[0]))]);
        if (sents[0]) add([sentenceStep(itemOf(sents[0])), meaningStep('listen', itemOf(sents[0]))]);
        if (words[1]) add([wordStep(itemOf(words[1])), typeStep(itemOf(words[1]))]);
        if (sents[1]) add([sentenceStep(itemOf(sents[1]))]);
        if (words[0]) add([sayStep(itemOf(words[0]))]);
        if (steps.length >= MAX) break;
    }
    return { mode: 'first', theme: chapters[0] ? chapters[0].sc : 'daily', steps: steps.slice(0, MAX) };
}

export function buildSession(
    profile: Profile,
    srs: Srs,
    stats: Stats,
    now: Date = new Date(),
    course?: CourseState
): Session {
    const today = dayKey(now);
    const order = PLANS[profile.purpose] || PLANS.general;
    const theme = order[stats.sessions % order.length];
    const isFirst = stats.sessions === 0;
    const gap = stats.lastDay ? daysBetween(stats.lastDay, today) : 0;
    const mode: Session['mode'] = isFirst ? 'first' : gap >= 2 ? 'return' : stats.lastDay === today ? 'extra' : 'normal';
    const gentle = mode === 'return' || mode === 'extra';
    // his daily answer sets how long a session runs
    const MAX = profile.minutes === 5 ? 5 : profile.minutes === 15 ? 10 : 7;

    // A placement decides where the plan starts: chapter one of the placed
    // level, not a sample of the whole pool.
    const placed = course?.placement ? course.placement.level : null;
    if (isFirst && placed) {
        const session = firstFromChapter(placed, srs, MAX);
        if (session.steps.length) return session;
    }
    // Everything new comes from the placed level and up. The profile level is the
    // fallback when there is no placement.
    const floor = placed ? CEFR_ORDER.indexOf(placed) + 1 : profile.level;

    const seen = Object.keys(srs).filter((id) => sentenceById.has(id) || wordById.has(id));
    const due = seen
        .filter((id) => srs[id].due <= today)
        .sort((a, b) => (srs[a].due < srs[b].due ? -1 : srs[a].due > srs[b].due ? 1 : srs[a].b - srs[b].b));

    const unseenAll = [...SENTENCES, ...WORDS].filter((entry) => !srs[entry.id]);
    // If the level above the placement has nothing left unseen, widen instead of
    // handing him an empty session.
    const atLevel = unseenAll.filter((entry) => entry.lv >= floor);
    const unseen = (atLevel.length ? atLevel : unseenAll)
        .sort((a, b) => {
            const nearA = a.sc === theme ? 0 : 1;
            const nearB = b.sc === theme ? 0 : 1;
            if (nearA !== nearB) return nearA - nearB;
            const fitA = Math.abs(a.lv - (profile.level + 0.2));
            const fitB = Math.abs(b.lv - (profile.level + 0.2));
            if (fitA !== fitB) return fitA - fitB;
            return a.id.localeCompare(b.id);
        });

    const freshWords = unseen.filter((e) => WORDS.some((w) => w.id === e.id)).map((e) => e.id);
    const freshSentences = unseen.filter((e) => SENTENCES.some((s) => s.id === e.id)).map((e) => e.id);

    const steps: Step[] = [];
    const add = (list: Step[]) => {
        for (const s of list) {
            if (steps.length >= MAX) return;
            steps.push(s);
        }
    };

    if (mode === 'first') {
        if (freshWords[0]) add([wordStep(itemOf(freshWords[0])), typeStep(itemOf(freshWords[0]))]);
        if (freshSentences[0]) add([sentenceStep(itemOf(freshSentences[0])), meaningStep('listen', itemOf(freshSentences[0]))]);
        if (freshSentences[1]) add([sentenceStep(itemOf(freshSentences[1]))]);
        if (freshSentences[0]) add([sayStep(itemOf(freshSentences[0]))]);
        return { mode, theme, steps };
    }

    // Words are the spine of this app, so the session is budgeted around them and
    // sentences get what is left. Otherwise long sentences crowd the vocabulary out
    // and a word can sit in box 0 for weeks.
    const dueWords = due.filter((id) => isWordId(id));
    const dueSents = due.filter((id) => !isWordId(id));
    const wordBudget = MAX >= 9 ? 5 : MAX >= 7 ? 4 : 2;

    // 1. open with a word he already knows
    for (const id of dueWords.slice(0, Math.min(2, wordBudget))) add(introSteps(itemOf(id), srs[id], gentle));

    // 2. one or two new words: teach, then type
    const shaky = Object.entries(srs).filter(([id, e]) => isWordId(id) && e.b < 2).length;
    const wordCount = shaky >= 6 ? 0 : shaky >= 3 ? 1 : MAX >= 9 ? 2 : 1;
    if (freshWords[0] && (wordCount > 0 || mode === 'return')) {
        for (const id of freshWords.slice(0, Math.max(1, wordCount))) add([wordStep(itemOf(id)), typeStep(itemOf(id))]);
    }

    // 3. the rest of the word budget, before any new sentence gets a slot
    for (const id of dueWords.slice(2, wordBudget)) {
        if (steps.length >= MAX - 2) break;
        add(introSteps(itemOf(id), srs[id], gentle));
    }

    // 4. one or two new sentences, for context
    const takeSentences = mode === 'extra' || mode === 'return' ? 1 : MAX >= 9 ? 2 : 1;
    for (const id of freshSentences.slice(0, takeSentences)) {
        const item = itemOf(id);
        add([sentenceStep(item), gentle ? meaningStep('listen', item) : buildStep(item)]);
    }

    // 5. close the loop with sentences he already knows
    for (const id of dueSents) {
        if (steps.length >= MAX - 1) break;
        add(introSteps(itemOf(id), srs[id], gentle));
    }

    // 6. a short session is a bad session: top up with anything he has seen
    if (steps.length < 4) {
        const rest = [...seen].filter((id) => !due.includes(id) && isWordId(id));
        for (const id of rest) {
            if (steps.length >= Math.min(MAX, 6)) break;
            add(introSteps(itemOf(id), srs[id], true));
        }
    }

    return { mode, theme, steps: steps.slice(0, MAX) };
}

export function previewSteps(id: string): Step[] {
    const item = itemOf(id);
    return isWordId(id) ? [wordStep(item), typeStep(item)] : [sentenceStep(item)];
}

/** A step that is shown but not scored (the teach card, the say-it-out-loud step)
 *  still moves the rotation on, otherwise the same word gets the same shape forever
 *  and never climbs. It changes no box and no due date: nothing is flattered. */
export function markSeen(srs: Srs, id: string, today: string, kind?: Kind): Srs {
    const prev = srs[id] || { b: 0, due: today, ok: 0, no: 0 };
    return { ...srs, [id]: { ...prev, last: kind ?? prev.last } };
}

export function applyAnswer(srs: Srs, id: string, correct: boolean, today: string, kind?: Kind): Srs {
    const prev = srs[id] || { b: 0, due: today, ok: 0, no: 0 };
    const box = correct ? Math.min(prev.b + 1, INTERVALS.length - 1) : 0;
    return {
        ...srs,
        [id]: {
            b: box,
            due: addDays(today, INTERVALS[box]),
            ok: prev.ok + (correct ? 1 : 0),
            no: prev.no + (correct ? 0 : 1),
            last: kind ?? prev.last,
        },
    };
}

/** A missed day does not break the chain: it spends one freeze. */
export function finishSession(stats: Stats, answered: number, correct: number, minutes: number, today: string): Stats {
    const prev = stats.days[today] || { n: 0, c: 0, min: 0 };
    const freezes = stats.freezes ?? MAX_FREEZES;
    let streak = stats.streak;
    let nextFreezes = freezes;

    if (stats.lastDay === today) {
        streak = stats.streak || 1;
    } else if (stats.lastDay && daysBetween(stats.lastDay, today) === 2 && freezes > 0) {
        streak = stats.streak + 1;
        nextFreezes = freezes - 1;
    } else if (stats.lastDay && daysBetween(stats.lastDay, today) > 2) {
        streak = 1;
        nextFreezes = MAX_FREEZES;
    } else {
        streak = stats.streak + 1;
    }

    return {
        days: { ...stats.days, [today]: { n: prev.n + answered, c: prev.c + correct, min: prev.min + minutes } },
        streak: Math.max(1, streak),
        lastDay: today,
        sessions: stats.sessions + 1,
        freezes: nextFreezes,
    };
}

export function learnedWords(srs: Srs): number {
    return Object.entries(srs).filter(([id, e]) => isWordId(id) && e.b >= 1).length;
}

export function knownSentences(srs: Srs): number {
    return Object.entries(srs).filter(([id, e]) => !isWordId(id) && e.b >= 1).length;
}

export function weakCount(srs: Srs): number {
    return Object.values(srs).filter((e) => e.b < 2).length;
}

export function daysPhrase(n: number): string {
    if (n === 1) return 'يوم واحد';
    if (n === 2) return 'يومين';
    if (n >= 3 && n <= 10) return `${ar(n)} أيام`;
    return `${ar(n)} يوم`;
}

export function minutesPhrase(n: number): string {
    if (n <= 1) return 'دقيقة';
    if (n === 2) return 'دقيقتين';
    if (n <= 10) return `${ar(n)} دقايق`;
    return `${ar(n)} دقيقة`;
}

export function exercisesPhrase(n: number): string {
    if (n === 1) return 'تمرين واحد';
    if (n === 2) return 'تمرينين';
    if (n <= 10) return `${ar(n)} تمارين`;
    return `${ar(n)} تمرين`;
}

export function weekStrip(stats: Stats, today: string): { key: string; done: boolean; label: string; isToday: boolean }[] {
    const names = ['حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت'];
    const out: { key: string; done: boolean; label: string; isToday: boolean }[] = [];
    for (let i = 6; i >= 0; i--) {
        const key = addDays(today, -i);
        const d = new Date(`${key}T12:00:00`);
        out.push({ key, done: Boolean(stats.days[key]) || key === stats.lastDay, label: names[d.getDay()], isToday: i === 0 });
    }
    return out;
}

export function recentDays(stats: Stats, today: string, count: number): { key: string; done: boolean; isToday: boolean }[] {
    const out: { key: string; done: boolean; isToday: boolean }[] = [];
    for (let i = count - 1; i >= 0; i--) {
        const key = addDays(today, -i);
        out.push({ key, done: Boolean(stats.days[key]) || key === stats.lastDay, isToday: i === 0 });
    }
    return out;
}

/** How many sessions a week the ladder asks for, given his daily time. */
export function weekGoalOf(profile: Profile): number {
    return profile.minutes === 5 ? 4 : profile.minutes === 15 ? 6 : 5;
}

export function sessionMinutes(session: Session): number {
    return Math.max(3, Math.round((session.steps.length * 50) / 60));
}

export function themeLabel(theme: Scenario): string {
    return SCENARIOS[theme].ar;
}

export function scenarioOf(id: string): Scenario {
    return itemOf(id).sc;
}

export function nextDueLabel(srs: Srs): string {
    const dueDates = Object.values(srs).map((e) => e.due).sort();
    if (!dueDates.length) return 'بكرة';
    const today = dayKey();
    const next = dueDates.find((d) => d > today);
    if (!next) return 'بكرة';
    const gap = daysBetween(today, next);
    if (gap <= 1) return 'بكرة';
    if (gap === 2) return 'بعد يومين';
    return `بعد ${gap} أيام`;
}

/** A test or lesson built from a fixed list of items: no SRS ordering, no new material. */
export function quizSteps(ids: string[]): Step[] {
    const steps: Step[] = [];
    for (const id of ids) {
        const item = itemOf(id);
        if (item.t === 'w') {
            steps.push(gapStep(item));
        } else {
            const k = hash(id + 'q') % 3;
            steps.push(k === 0 ? meaningStep('listen', item) : k === 1 ? meaningStep('meaning', item) : buildStep(item));
        }
    }
    return steps;
}

/** A sentence built from word chips: the words keep their spaces, the punctuation sits against the word it follows. */
export function joinChips(tokens: string[]): string {
    return tokens
        .join(' ')
        .replace(/\s+([.,!?;:])/g, '$1')
        .trim();
}

export function quizSession(ids: string[], theme: Scenario): Session {
    return { mode: 'extra', theme, steps: quizSteps(ids) };
}

/** A lesson teaches before it tests: every item is introduced, then checked,
 *  and the lesson closes by saying one sentence out loud. */
export function lessonSteps(ids: string[]): Step[] {
    const steps: Step[] = [];
    let k = 0;
    for (const id of ids) {
        const item = itemOf(id);
        if (item.t === 'w') steps.push(wordStep(item), gapStep(item));
        else steps.push(sentenceStep(item), k++ % 2 === 0 ? meaningStep('listen', item) : buildStep(item));
    }
    const lastSentence = [...ids].reverse().find((id) => !isWordId(id));
    if (lastSentence) steps.push(sayStep(itemOf(lastSentence)));
    return steps.slice(0, 16);
}

export function lessonSession(ids: string[], theme: Scenario): Session {
    return { mode: 'extra', theme, steps: lessonSteps(ids) };
}
