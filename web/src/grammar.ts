// The grammar spine: one small point per unit, with two or three drills that are
// cut from the sentences that unit actually teaches. The drills are made by
// taking a word out of a taught sentence and offering it back with look-alikes,
// so the answer is always the sentence's own word.
import { sentenceById } from './content';
import type { CourseUnit } from './course';

export type GrammarStructure = {
    id: string;
    title: string;
    explain: string;
    test: (en: string) => boolean;
};

export type Drill = { prompt: string; options: string[]; answer: string; note: string };
export type GrammarPoint = { unitId: string; structure: GrammarStructure; drills: Drill[] };

const BE = ['am', 'is', 'are', 'was', 'were'];
const DO = ['do', 'does', 'did'];
const HAVE = ['have', 'has', 'had'];
const MODAL = ['can', 'could', 'should', 'must', 'will', 'would'];
const ARTICLE = ['a', 'an', 'the'];
const PREP = ['in', 'on', 'at', 'for', 'to', 'with', 'by', 'from'];
const REL = ['which', 'that', 'who', 'whose'];

export const STRUCTURES: GrammarStructure[] = [
    {
        id: 'conditionals',
        title: 'الشرط',
        explain: 'would للكلام المشروط أو المهذب، وif + الشرط لما الحاجة مش حقيقية.',
        test: (en) => /\bwould\b/i.test(en) || (/\bif\b/i.test(en) && /\b(will|had|were)\b/i.test(en)),
    },
    {
        id: 'passive',
        title: 'المبني للمجهول',
        explain: 'be + التصريف التالت: الحاجة نفسها هي المهمة مش اللي عملها.',
        test: (en) => /\b(is|are|was|were|been|be)\s+\w+(ed|en|t)\b/i.test(en),
    },
    {
        id: 'relative',
        title: 'الجملة الوصلية',
        explain: 'which / that / who بتربط جملتين وتوصف الاسم اللي قبلها.',
        test: (en) => /\b(which|that|who|whose)\b/i.test(en),
    },
    {
        id: 'perfect',
        title: 'المضارع التام',
        explain: 'have/has + التصريف التالت: حاجة بدأت وليها أثر دلوقتي.',
        test: (en) => /\b(have|has)\s+(been|\w+ed|done|made|sent|seen|gone|taken|given|written)\b/i.test(en),
    },
    {
        id: 'continuous',
        title: 'المضارع المستمر',
        explain: 'am/is/are + الفعل + ing: حاجة بتحصل دلوقتي أو قريبة.',
        test: (en) => /\b(am|is|are)\s+\w+ing\b/i.test(en),
    },
    {
        id: 'future',
        title: 'المستقبل',
        explain: 'will + الفعل زي ما هو، من غير to ومن غير s.',
        test: (en) => /\bwill\b/i.test(en),
    },
    {
        id: 'modal',
        title: 'الأفعال المساعدة',
        explain: 'can / could / should / must + الفعل زي ما هو، من غير to.',
        test: (en) => /\b(can|could|should|must)\b/i.test(en),
    },
    {
        id: 'past',
        title: 'الماضي البسيط',
        explain: 'حاجة خلصت: الفعل العادي بنزود ed، وفيه أفعال شاذة زي went وsaw.',
        test: (en) =>
            /\b(was|were)\b/i.test(en) ||
            /\b\w{3,}ed\b/i.test(en.replace(/\b(need|feed|speed|seed|red|bed|hundred|indeed|proceed|succeed|weed|bleed)\b/gi, '')) ||
            /\b(went|saw|got|took|made|said|told|came|found|left)\b/i.test(en),
    },
    {
        id: 'questions',
        title: 'السؤال',
        explain: 'do / does / did في الأول، والفعل يرجع زي ما هو من غير s.',
        test: (en) => /\?\s*$/.test(en) && /^(do|does|did|are|is|was|were|have|has|can|could|will|would|what|where|when|who|how|why|which)\b/i.test(en.trim()),
    },
    {
        id: 'be',
        title: 'فعل يكون',
        explain: 'am مع I، is مع هو/هي، are مع انت/احنا/هم.',
        test: (en) => /\b(am|is|are)\b/i.test(en),
    },
    {
        id: 'prepositions',
        title: 'حروف المكان والزمان',
        explain: 'in للشهر والسنة، on لليوم، at للساعة، to للاتجاه.',
        test: (en) => /\b(in|on|at|to|from|with|by)\b/i.test(en),
    },
    {
        id: 'articles',
        title: 'أدوات التعريف',
        explain: 'a/an لحاجة بنكرها أول مرة، the للحاجة المعروفة.',
        test: (en) => /\b(a|an|the)\b/i.test(en),
    },
    {
        id: 'present',
        title: 'المضارع البسيط',
        explain: 'حاجة بتحصل كل يوم. مع he/she/it بنزود s على الفعل.',
        test: () => true,
    },
];

function pick<T>(list: T[], seed: number): T {
    return list[Math.abs(seed) % list.length];
}

function hash(text: string): number {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
        h ^= text.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
}

function groupOf(word: string): { group: string[]; note: string } | null {
    const w = word.toLowerCase();
    if (BE.includes(w)) return { group: BE, note: 'فعل يكون بيتغير مع الفاعل.' };
    if (DO.includes(w)) return { group: DO, note: 'do مع I/we/you/they، وdoes مع he/she/it.' };
    if (HAVE.includes(w)) return { group: HAVE, note: 'have مع I/we/you/they، وhas مع he/she/it.' };
    if (MODAL.includes(w)) return { group: MODAL, note: 'الفعل بعد الفعل المساعد بييجي زي ما هو.' };
    if (REL.includes(w)) return { group: REL, note: 'which/that للحاجة، وwho/whose للشخص.' };
    if (ARTICLE.includes(w)) return { group: ARTICLE, note: 'a/an/the حسب إذا كان الاسم معروف ولا لأ.' };
    if (PREP.includes(w)) return { group: PREP, note: 'الحرف بيتحدد بالمعنى: مكان، وقت، أو اتجاه.' };
    return null;
}

function blankSentence(en: string, word: string): string {
    const re = new RegExp(`(^|\\s)${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$|[.,!?])`, 'i');
    return en.replace(re, (_m, a, b) => `${a}____${b === ' ' ? ' ' : b}`);
}

const PREFERS: Record<string, (w: string) => boolean> = {
    be: (w) => BE.includes(w),
    modal: (w) => MODAL.includes(w),
    future: (w) => w === 'will',
    perfect: (w) => HAVE.includes(w),
    continuous: (w) => ['am', 'is', 'are'].includes(w),
    past: (w) => ['was', 'were'].includes(w) || /ed$/.test(w),
    questions: (w) => DO.includes(w) || BE.includes(w) || MODAL.includes(w) || HAVE.includes(w),
    conditionals: (w) => w === 'would' || w === 'if' || w === 'will',
    passive: (w) => BE.includes(w),
    relative: (w) => REL.includes(w),
    articles: (w) => ARTICLE.includes(w),
    prepositions: (w) => PREP.includes(w),
    present: (w) => BE.includes(w) || DO.includes(w) || HAVE.includes(w),
};

/** Sentences of a unit that actually show the structure, so a drill never comes
 *  from a sentence that is not an example of the point being taught. */
function fitting(ids: string[], st: GrammarStructure): string[] {
    return ids.filter((id) => {
        const s = sentenceById.get(id);
        return s ? st.test(s.en) : false;
    });
}

function drillsFor(ids: string[], seed: number, structureId: string): Drill[] {
    const prefers = PREFERS[structureId] || (() => true);
    const all = buildDrills(ids, seed, prefers);
    if (all.length >= 2) return all;
    // a unit with no sentence of that shape still gets drills, from any word the
    // sentence can give up
    return buildDrills(ids, seed, () => true);
}

function buildDrills(ids: string[], seed: number, prefers: (w: string) => boolean): Drill[] {
    const out: Drill[] = [];
    for (const id of ids) {
        const s = sentenceById.get(id);
        if (!s) continue;
        const tokens = s.en.split(/\s+/);
        for (const raw of tokens) {
            const clean = raw.replace(/[.,!?]/g, '');
            const found = groupOf(clean);
            if (!found) continue;
            if (!prefers(clean.toLowerCase())) continue;
            const wrongs = found.group.filter((w) => w !== clean.toLowerCase());
            const distractors: string[] = [];
            for (let k = 0; k < 2 && wrongs.length; k++) {
                const w = pick(wrongs, hash(id + clean + k));
                if (!distractors.includes(w)) distractors.push(w);
            }
            if (!distractors.length) continue;
            const options = [clean.toLowerCase(), ...distractors];
            const rotated = [...options.slice(seed % options.length), ...options.slice(0, seed % options.length)];
            out.push({
                prompt: blankSentence(s.en, clean),
                options: rotated,
                answer: clean.toLowerCase(),
                note: found.note,
            });
            break;
        }
        if (out.length >= 3) break;
    }
    return out;
}

export function grammarForUnit(unit: CourseUnit): GrammarPoint {
    const ids = unit.items.filter((id) => sentenceById.has(id));
    const sentences = ids.map((id) => (sentenceById.get(id) as any).en as string);
    const WEIGHT: Record<string, number> = {
        conditionals: 6, passive: 5, relative: 4, perfect: 4, continuous: 4, future: 3, modal: 3, past: 3,
        questions: 3, be: 2, articles: 1, prepositions: 1,
    };
    const seed = hash(unit.id);
    // rank the structures this unit actually shows, best first, then take the
    // first one that can also give two drills from its own sentences
    const advanced = unit.level === 'C1' || unit.level === 'C2';
    const ranked = STRUCTURES.filter((st) => st.id !== 'present' && !(advanced && st.id === 'be'))
        .map((st) => {
            const hits = sentences.filter((en) => st.test(en)).length;
            return { st, hits, score: hits * (WEIGHT[st.id] || 1) };
        })
        .filter((r) => r.hits > 0)
        .sort((a, b) => (b.score - a.score) || (b.hits - a.hits));
    for (const r of ranked) {
        const fittingIds = fitting(ids, r.st);
        if (fittingIds.length < 2) continue;
        const drills = drillsFor(fittingIds, seed, r.st.id);
        if (drills.length >= 2) return { unitId: unit.id, structure: r.st, drills };
    }
    const plain = STRUCTURES[STRUCTURES.length - 1];
    return { unitId: unit.id, structure: plain, drills: drillsFor(ids, seed, plain.id) };
}
