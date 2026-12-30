/** How the app sounds. Three preferences, no engine of our own: the rate is the
 *  one the existing speech calls already accept, and nothing here changes a voice. */
import { useEffect, useState } from 'react';

export type Rate = 'normal' | 'slower' | 'faster';
export type AudioPrefs = { sound: boolean; rate: Rate; auto: boolean };

const KEY = 'mishmish:de.audio.v1';
const DEFAULTS: AudioPrefs = { sound: true, rate: 'normal', auto: true };

let current: AudioPrefs = DEFAULTS;
const listeners = new Set<() => void>();

export function loadAudio(): AudioPrefs {
    try {
        const raw = window.localStorage.getItem(KEY);
        if (!raw) return DEFAULTS;
        const parsed = JSON.parse(raw) as Partial<AudioPrefs>;
        return {
            sound: parsed.sound !== false,
            rate: parsed.rate === 'slower' || parsed.rate === 'faster' ? parsed.rate : 'normal',
            auto: parsed.auto !== false,
        };
    } catch {
        return DEFAULTS;
    }
}

export function applyAudio(next: AudioPrefs) {
    current = next;
    listeners.forEach((f) => f());
}

export function saveAudio(next: AudioPrefs) {
    try {
        window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
        /* storage full or blocked */
    }
    applyAudio(next);
}

export function audioPrefs(): AudioPrefs {
    return current;
}

/** The multiplier handed to the speech calls that already take a rate. */
export function rateFactor(): number {
    return current.rate === 'slower' ? 0.75 : current.rate === 'faster' ? 1.25 : 1;
}

/** Should the app read something out on its own, without a tap? */
export function autoReads(): boolean {
    return current.sound && current.auto;
}

export function useAudio(): AudioPrefs {
    const [value, setValue] = useState(current);
    useEffect(() => {
        const f = () => setValue(current);
        listeners.add(f);
        return () => {
            listeners.delete(f);
        };
    }, []);
    return value;
}
