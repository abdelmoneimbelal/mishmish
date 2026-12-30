// Pronunciation feedback that is honest about what it can know.
//
// The phone's speech recognizer hears the sentence and returns words. This file
// compares those words with the sentence the learner was asked to say and names
// the word that did not come through. It is not a phoneme score, and it never
// invents one: when the recognizer cannot work here, the app says why.
import { stopSequence } from './speech';

export type AsrResult = { ok: true; text: string } | { ok: false; reason: string };

export type Verdict =
    | { kind: 'clear' }
    | { kind: 'word'; word: string }
    | { kind: 'two'; first: string; second: string }
    | { kind: 'unclear' }
    | { kind: 'cannot'; reason: string };

const nativeAsr = typeof window !== 'undefined' ? (window as any).AndroidASR : null;

export const canJudge = Boolean(nativeAsr && (() => {
    try {
        return nativeAsr.canListen();
    } catch {
        return false;
    }
})());

/** Ask the phone's recognizer to hear one sentence. */
export function listenOnce(timeoutMs = 12000): Promise<AsrResult> {
    if (!nativeAsr) return Promise.resolve({ ok: false, reason: 'unsupported' });
    return new Promise<AsrResult>((resolve) => {
        let settled = false;
        const w = window as any;
        const finish = (r: AsrResult) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            w.__asrOnText = null;
            w.__asrOnError = null;
            resolve(r);
        };
        const timer = setTimeout(() => finish({ ok: false, reason: 'timeout' }), timeoutMs);
        w.__asrOnText = (text: string) => finish({ ok: true, text: String(text || '') });
        w.__asrOnError = (code: string) => finish({ ok: false, reason: String(code || 'unknown') });
        stopSequence();
        try {
            nativeAsr.listen();
        } catch {
            finish({ ok: false, reason: 'unavailable' });
        }
    });
}

const SKIP = new Set(['a', 'an', 'the']);

function words(text: string): string[] {
    return String(text || '')
        .toLowerCase()
        .replace(/[^a-z0-9' ]+/g, ' ')
        .split(/\s+/)
        .filter(Boolean);
}

function distance(a: string, b: string): number {
    const m = a.length;
    const n = b.length;
    if (!m) return n;
    if (!n) return m;
    let prev = new Array(n + 1).fill(0).map((_, j) => j);
    for (let i = 1; i <= m; i++) {
        const cur = [i];
        for (let j = 1; j <= n; j++) {
            cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
        prev = cur;
    }
    return prev[n];
}

/** Which words of the target the recognizer did not catch. */
export function missingWords(target: string, heard: string): string[] {
    const targetWords = words(target);
    const heardWords = words(heard);
    const used = new Array(heardWords.length).fill(false);
    const missing: string[] = [];
    for (const want of targetWords) {
        let hit = -1;
        for (let i = 0; i < heardWords.length; i++) {
            if (used[i]) continue;
            const got = heardWords[i];
            const allowed = want.length >= 5 ? 1 : 0;
            if (got === want || (allowed > 0 && distance(got, want) <= allowed)) {
                hit = i;
                break;
            }
        }
        if (hit >= 0) {
            used[hit] = true;
            continue;
        }
        if (SKIP.has(want)) continue;
        missing.push(want);
    }
    return missing;
}

export function judge(target: string, heard: string): Verdict {
    const missing = missingWords(target, heard);
    if (!missing.length) return { kind: 'clear' };
    if (missing.length === 1) return { kind: 'word', word: missing[0] };
    if (missing.length === 2) return { kind: 'two', first: missing[0], second: missing[1] };
    return { kind: 'unclear' };
}

/** One short line, and nothing else. */
function show(word: string): string {
    return word.length === 1 ? word.toUpperCase() : word;
}

export function verdictLine(v: Verdict): string {
    if (v.kind === 'clear') return 'سمعتها كلها، كده تمام.';
    if (v.kind === 'word') return `كلمة "${show(v.word)}" مش واضحة.`;
    if (v.kind === 'two') return `كلمتين مش واضحين: "${show(v.first)}" و"${show(v.second)}".`;
    if (v.kind === 'unclear') return 'أغلب الجملة مش واضحة. اسمعها تاني وقولها أبطأ.';
    return cannotLine(v.reason);
}

/** When it cannot judge, say why and what he can do about it. */
export function cannotLine(reason: string): string {
    if (reason === 'no_match' || reason === 'no_speech' || reason === 'timeout') {
        return 'مسموعتش الجملة. قرّب الموبايل من بقك وجرّب تاني.';
    }
    if (reason === 'denied') return 'التطبيق مش مسموح له بالميكروفون. افتح إعدادات الموبايل واسمح له.';
    if (reason === 'language_unavailable' || reason === 'network' || reason === 'server' || reason === 'unavailable') {
        return 'مش قادر أحكم: نزّل باك الإنجليزي من إعدادات الجهاز ← اللغة والإدخال ← النطق بالكتابة.';
    }
    return 'مش قادر أحكم دلوقتي. جرّب تاني بعد شوية.';
}

export function verdictTone(v: Verdict): 'ok' | 'no' | 'warn' {
    if (v.kind === 'clear') return 'ok';
    if (v.kind === 'cannot') return 'warn';
    return 'no';
}
