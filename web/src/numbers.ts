import { currentLang } from './chrome';

/** Arabic-Indic digits everywhere in Arabic chrome: one function, used by every screen.
 *  A screen that mixes ٢٩ and 29 reads as unfinished, so no component is
 *  allowed to print a bare number. */
const DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** Arabic-Indic digits in Arabic chrome, Western digits in English chrome: the
 *  numbers follow the language of the words around them. */
export function ar(v: number | string): string {
    const text = String(v);
    if (currentLang() === 'en') return text;
    return text.replace(/[0-9]/g, (d) => DIGITS[Number(d)]);
}

/** Egyptian counting: «درسين», «٧ دروس», «١١ درس» — never «٢ دروس».
 *  One helper for every screen, so a counted noun agrees the same way everywhere. */
export function count(n: number, one: string, two: string, few: string, many: string): string {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return `${ar(n)} ${few}`;
    return `${ar(n)} ${many}`;
}

/** English counting: «1 lesson», «6 lessons». Same idea as count(), other language. */
export function plural(n: number, one: string, many: string): string {
    return `${n} ${n === 1 ? one : many}`;
}
