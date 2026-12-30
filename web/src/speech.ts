type Rate = 1 | 0.6;
import { autoReads, rateFactor } from './audio';
import { hasRecordings, voiceFile } from './voice';

let chosen: SpeechSynthesisVoice | null = null;
let primed = false;

const native = typeof window !== 'undefined' ? (window as any).AndroidTTS : null;

export const speechSupported =
    Boolean(native) || (typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined');

function pickVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;
    const english = voices.filter((v) => /^en(-|_|$)/i.test(v.lang));
    const pool = english.length ? english : voices;
    const preferred = ['samantha', 'alex', 'daniel', 'karen', 'moira', 'google us english', 'google uk english female', 'microsoft aria'];
    for (const name of preferred) {
        const hit = pool.find((v) => v.name.toLowerCase().includes(name));
        if (hit) return hit;
    }
    const us = pool.find((v) => /^en[-_]US/i.test(v.lang));
    return us || pool[0] || null;
}

export function primeSpeech() {
    if (native || typeof window === 'undefined' || !('speechSynthesis' in window) || primed) return;
    primed = true;
    chosen = pickVoice();
    if (!chosen) {
        window.speechSynthesis.onvoiceschanged = () => {
            chosen = pickVoice();
        };
    }
}

export function stopSpeech() {
    stopRecorded();
    if (native) {
        try {
            native.stop();
        } catch {
            /* nothing playing */
        }
        return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
        window.speechSynthesis.cancel();
    } catch {
        /* nothing to stop */
    }
}

/** True only when the sound can actually come out: the phone's TTS engine is up,
 *  or the browser has speech synthesis. A speaker icon with no voice behind it is
 *  worse than no speaker icon. */
export function speechReady(): boolean {
    // A recorded line plays from the app itself, so the voice is there even when
    // the phone has no engine at all.
    if (hasRecordings()) return true;
    if (native) {
        try {
            return typeof native.ready === 'function' ? Boolean(native.ready()) : true;
        } catch {
            return false;
        }
    }
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

// One recorded line at a time. The player is module-level so a new line stops
// the old one instead of talking over it.
let recorded: HTMLAudioElement | null = null;

function playRecorded(file: string, rate: number): boolean {
    try {
        if (recorded) {
            recorded.pause();
            recorded = null;
        }
        const el = new Audio(`voice/${file}.mp3`);
        el.playbackRate = rate;
        el.preservesPitch = true;
        recorded = el;
        const p = el.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        return true;
    } catch {
        return false;
    }
}

export function stopRecorded() {
    try {
        if (recorded) {
            recorded.pause();
            recorded.currentTime = 0;
            recorded = null;
        }
    } catch {
        /* nothing playing */
    }
}

// Speaks one English line. Rate 1 is natural, 0.62 is the slow pass.
// A recorded line wins; otherwise the phone speaks. Returns false when nothing
// was spoken, so a listening step can say so.
export function speak(text: string, rate: Rate = 1, manual = false): boolean {
    // Without a tap, the app only speaks when he asked it to.
    if (!manual && !autoReads()) return false;
    rate = (rate * rateFactor()) as Rate;
    const file = voiceFile(text);
    if (file) {
        stopSpeech();
        return playRecorded(file, rate);
    }
    if (native) {
        try {
            return typeof native.speak === 'function' ? Boolean(native.speak(text, String(rate))) : false;
        } catch {
            /* the phone refused to speak; the sentence stays on screen */
            return false;
        }
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
    primeSpeech();
    try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        if (!chosen) chosen = pickVoice();
        if (chosen) u.voice = chosen;
        u.lang = chosen ? chosen.lang : 'en-US';
        u.rate = rate;
        u.pitch = 1;
        u.volume = 1;
        window.speechSynthesis.speak(u);
        return true;
    } catch {
        /* the phone refused to speak */
        return false;
    }
}

// Reads a whole dialogue: one line after another at natural speed, so the
// learner hears a conversation rather than a stack of single sentences.
let seqToken = 0;

export function stopSequence() {
    seqToken += 1;
}

export function speakSequence(lines: string[], rate: Rate = 1, onDone?: () => void, manual = false) {
    if (!manual && !autoReads()) return;
    rate = (rate * rateFactor()) as Rate;
    seqToken += 1;
    const token = seqToken;
    stopSpeech();
    if (native) {
        let i = 0;
        const next = () => {
            if (token !== seqToken) return;
            if (i >= lines.length) {
                onDone?.();
                return;
            }
            const text = lines[i++];
            try {
                native.speak(text, String(rate));
            } catch {
                /* nothing to say */
            }
            const words = Math.max(2, text.split(/\s+/).length);
            const ms = Math.max(1100, ((words / 2.3) * 1000) / rate + 420);
            setTimeout(next, ms);
        };
        next();
        return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        onDone?.();
        return;
    }
    primeSpeech();
    let i = 0;
    const next = () => {
        if (token !== seqToken) return;
        if (i >= lines.length) {
            onDone?.();
            return;
        }
        const text = lines[i++];
        try {
            const u = new SpeechSynthesisUtterance(text);
            if (!chosen) chosen = pickVoice();
            if (chosen) u.voice = chosen;
            u.lang = chosen ? chosen.lang : 'en-US';
            u.rate = rate;
            u.onend = () => next();
            u.onerror = () => next();
            window.speechSynthesis.speak(u);
        } catch {
            next();
        }
    };
    next();
}
