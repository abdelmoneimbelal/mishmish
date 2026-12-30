// Every "pick the meaning" step must offer the same kind of thing as its answer.
//   bash test/run.sh   (after swapping the entry point) or esbuild + node directly
import { SENTENCES, WORDS } from '../src/content';
import { arabicOf, englishOf, itemOf, meaningStep } from '../src/engine';

let fails = 0;
const bad = (msg: string) => {
    fails++;
    console.log('FAIL ' + msg);
};

const sentenceArabic = new Set(SENTENCES.map((s) => s.ar));
const wordArabic = new Set(WORDS.map((w) => w.ar));

// 1. the real builder: a sentence item offers sentence meanings, a word item word meanings
let sentenceSteps = 0;
let wordSteps = 0;
for (const s of SENTENCES) {
    for (const kind of ['listen', 'meaning'] as const) {
        const step = meaningStep(kind, itemOf(s.id));
        sentenceSteps++;
        if (step.options.length !== 3) bad(`${s.id} ${kind}: ${step.options.length} options`);
        if (!step.options.includes(step.answer)) bad(`${s.id} ${kind}: answer missing from options`);
        if (new Set(step.options).size !== step.options.length) bad(`${s.id} ${kind}: repeated option`);
        for (const o of step.options) {
            if (!sentenceArabic.has(o)) bad(`${s.id} ${kind}: option "${o}" is not a sentence meaning`);
        }
        if (step.answer !== arabicOf(s.id)) bad(`${s.id} ${kind}: answer is not its own Arabic`);
    }
}
for (const w of WORDS) {
    for (const kind of ['listen', 'meaning'] as const) {
        const step = meaningStep(kind, itemOf(w.id));
        wordSteps++;
        for (const o of step.options) {
            if (!wordArabic.has(o)) bad(`${w.id} ${kind}: option "${o}" is not a word meaning`);
        }
    }
}

// 2. how the old pool behaved, for the record: it drew from sentences and words together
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
let oldMixedSentences = 0;
let oldMixedWords = 0;
let oldSentenceSteps = 0;
let oldWordSteps = 0;
for (const kind of ['listen', 'meaning']) {
    for (const s of SENTENCES) {
        const pool = [
            ...SENTENCES.filter((x) => x.sc === s.sc).map((x) => x.id),
            ...WORDS.filter((x) => x.sc === s.sc).map((x) => x.id),
        ].filter((id) => id !== s.id && arabicOf(id) !== arabicOf(s.id));
        const wrong = rotate(pool, hash(s.id + kind)).slice(0, 2).map(arabicOf);
        oldSentenceSteps++;
        if (wrong.some((o) => !sentenceArabic.has(o))) oldMixedSentences++;
    }
    for (const w of WORDS) {
        const pool = [
            ...SENTENCES.filter((x) => x.sc === w.sc).map((x) => x.id),
            ...WORDS.filter((x) => x.sc === w.sc).map((x) => x.id),
        ].filter((id) => id !== w.id && arabicOf(id) !== arabicOf(w.id));
        const wrong = rotate(pool, hash(w.id + kind)).slice(0, 2).map(arabicOf);
        oldWordSteps++;
        if (wrong.some((o) => !wordArabic.has(o))) oldMixedWords++;
    }
}

console.log(`sentence meaning steps checked: ${sentenceSteps}`);
console.log(`word meaning steps checked: ${wordSteps}`);
console.log(`old pool mixed a word meaning into a sentence step: ${oldMixedSentences} of ${oldSentenceSteps}`);
console.log(`old pool mixed a sentence meaning into a word step: ${oldMixedWords} of ${oldWordSteps}`);
console.log(fails === 0 ? 'ALL PASS' : `${fails} FAILURES`);
process.exit(fails === 0 ? 0 : 1);
