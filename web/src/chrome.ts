/** The chrome's language. Content stays Arabic — the words the app itself speaks
 *  (buttons, labels, section heads) follow this. Arabic is the source of truth and
 *  lives where it is used: t('تمام', 'Done'), so no key table can drift from the screen. */
import { useEffect, useState } from 'react';

export type Lang = 'ar' | 'en';

const KEY = 'mishmish:lang.v1';
let current: Lang = 'ar';
const listeners = new Set<() => void>();

/** The phone's language, as far as the app is concerned: Arabic if the phone is in
 *  Arabic, English if it is in English, and Arabic for anything else. */
export function deviceLang(): Lang {
    // مشمش is an Arabic app for Arabic speakers: the phone's language never
    // decides it. English stays a choice in the settings.
    return 'ar';
    try {
        const list = [navigator.language, ...(navigator.languages || [])]
            .filter(Boolean)
            .map((l) => String(l).toLowerCase());
        if (list.some((l) => l.indexOf('ar') === 0)) return 'ar';
        if (list.some((l) => l.indexOf('en') === 0)) return 'en';
        return 'ar';
    } catch {
        return 'ar';
    }
}

/** A saved choice wins; otherwise the phone decides. */
export function loadLang(): Lang {
    try {
        const saved = window.localStorage.getItem(KEY);
        if (saved === 'ar' || saved === 'en') return saved;
    } catch {
        /* storage blocked */
    }
    return deviceLang();
}

export function hasSavedLang(): boolean {
    try {
        const saved = window.localStorage.getItem(KEY);
        return saved === 'ar' || saved === 'en';
    } catch {
        return false;
    }
}

export function currentLang(): Lang {
    return current;
}

export function applyLang(lang: Lang) {
    current = lang;
    const el = document.documentElement;
    el.lang = lang === 'en' ? 'en' : 'ar';
    el.dir = lang === 'en' ? 'ltr' : 'rtl';
    listeners.forEach((f) => f());
}

/** Back to the phone's own language: the saved choice goes away, so a later change
 *  of the phone's language is followed again. */
export function clearLang() {
    try {
        window.localStorage.removeItem(KEY);
    } catch {
        /* storage blocked */
    }
    applyLang(deviceLang());
}

export function saveLang(lang: Lang) {
    try {
        window.localStorage.setItem(KEY, lang);
    } catch {
        /* storage full or blocked */
    }
    applyLang(lang);
}

/** The one place a screen asks for its words. */
export function t(ar: string, en: string): string {
    return current === 'en' ? en : ar;
}

/** Subscribe a screen to language changes. */
export function useLang(): Lang {
    const [lang, setLang] = useState<Lang>(current);
    useEffect(() => {
        const f = () => setLang(current);
        listeners.add(f);
        return () => {
            listeners.delete(f);
        };
    }, []);
    return lang;
}

/** Short weekday names: the engine hands over Arabic labels, the view prints them localized. */
export const DAY_SHORT_EN: Record<string, string> = {
    'حد': 'Sun',
    'اتنين': 'Mon',
    'تلات': 'Tue',
    'أربع': 'Wed',
    'خميس': 'Thu',
    'جمعة': 'Fri',
    'سبت': 'Sat',
};

export function dayShort(label: string): string {
    return t(label, DAY_SHORT_EN[label] || label);
}

/** A week strip reads oldest-first in English and newest-first in Arabic. */
export function weekOrder<T>(week: T[]): T[] {
    return currentLang() === 'en' ? week : [...week].reverse();
}

/** Speaker labels in a dialogue: the material names them in Arabic, the chrome prints them in the chosen language. */
const ROLE_EN: Record<string, string> = {
    'انت': 'you',
    'البيّاع': 'the shopkeeper',
    'الجمهور': 'the audience',
    'الدعم': 'support',
    'الدكتور': 'the doctor',
    'الزميل': 'the colleague',
    'زميل': 'a colleague',
    'الصيدلي': 'the pharmacist',
    'العميل': 'the client',
    'المحاور': 'the interviewer',
    'المدير': 'the manager',
    'مدير': 'a manager',
    'المشرف': 'the supervisor',
    'الموظف': 'the clerk',
    'الموظفة': 'the clerk',
    'موظف': 'a clerk',
    'الويتر': 'the waiter',
    'حد في الشارع': 'someone on the street',
    'حد في الطابور': 'someone in the queue',
    'حد من العيلة': 'a relative',
    'خدمة العملاء': 'customer service',
    'سارة': 'Sara',
    'صاحب الشقة': 'the landlord',
    'صاحبك': 'your friend',
    'قريب': 'a relative',
    'مدير المشروع': 'the project manager',
    'موظف الاستقبال': 'the receptionist',
    'موظف البنك': 'the bank clerk',
};

export function convoRole(label: string): string {
    return t(label, ROLE_EN[label] || label);
}

/** The app's real version, from the shell. Never a string typed into the page:
 *  a typed one drifts from the build the moment a new build ships. */
export function appVersion(): string {
    try {
        const shell = (window as unknown as { AndroidChrome?: { version?: () => string } }).AndroidChrome;
        const v = shell && shell.version ? shell.version() : '';
        return v || 'web';
    } catch {
        return 'web';
    }
}

const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Arabic-Indic digits without importing the counting helpers, which import this
 *  module: a cycle here would leave the digits undefined at first render. */
function digits(v: number): string {
    const plain = String(v);
    if (currentLang() === 'en') return plain;
    return plain.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

/** A stored day key, printed the way the chrome's language writes a date. */
export function dateLabel(key: string): string {
    const d = new Date(`${key}T12:00:00`);
    if (isNaN(d.getTime())) return key;
    if (currentLang() === 'en') return `${d.getDate()} ${MONTHS_EN[d.getMonth()]} ${d.getFullYear()}`;
    return `${digits(d.getDate())} ${MONTHS_AR[d.getMonth()]} ${digits(d.getFullYear())}`;
}
