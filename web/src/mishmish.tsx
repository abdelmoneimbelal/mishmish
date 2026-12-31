/** مشمش: the character, the points, and the small sounds of doing well.
 *
 *  This module is the game layer only. It knows nothing about lessons or words:
 *  screens tell it what happened (a right answer, a finished session) and it
 *  answers with the number, the mood, and the line. Everything it stores lives
 *  under its own key so it never touches the learning data. */
import React, { useEffect, useRef, useState } from 'react';
import { dayKey } from './engine';
import { ar } from './numbers';
import { t } from './chrome';

export type Mood = 'idle' | 'happy' | 'cheer' | 'sad';

/** مشمش himself, four moods. The paths are the character's own drawing, kept as
 *  markup so every screen shows the same cat instead of a second-hand copy. */
const FACE: Record<Mood, string> = {
    idle: '<g class="mm-bob"><path d="M96 92 q16 2 12 -16 q-2 -8 -8 -6" fill="none" stroke="#E08F4C" stroke-width="9" stroke-linecap="round"></path><path d="M26 46 L19 12 L52 32 Z" fill="#F3A15C" stroke="#F3A15C" stroke-width="7" stroke-linejoin="round"></path><path d="M94 46 L101 12 L68 32 Z" fill="#F3A15C" stroke="#F3A15C" stroke-width="7" stroke-linejoin="round"></path><path d="M29 42 L25 23 L44 34 Z" fill="#F8C6A5"></path><path d="M91 42 L95 23 L76 34 Z" fill="#F8C6A5"></path><ellipse cx="60" cy="64" rx="41" ry="37" fill="#F3A15C"></ellipse><ellipse cx="33" cy="74" rx="8" ry="5" fill="#EE7F5A" opacity="0.28"></ellipse><ellipse cx="87" cy="74" rx="8" ry="5" fill="#EE7F5A" opacity="0.28"></ellipse><ellipse cx="60" cy="77" rx="20" ry="14" fill="#FCE3CB"></ellipse><g class="mm-blink"><circle cx="46" cy="62" r="5.4" fill="#3B2417"></circle><circle cx="74" cy="62" r="5.4" fill="#3B2417"></circle><circle cx="47.8" cy="60" r="1.7" fill="#fff"></circle><circle cx="75.8" cy="60" r="1.7" fill="#fff"></circle></g><path d="M56.5 72 h7 l-3.5 4.2 z" fill="#C9603C"></path><path d="M60 76 v4 M60 80 q-6 5 -11 1 M60 80 q6 5 11 1" fill="none" stroke="#8A5330" stroke-width="2.6" stroke-linecap="round"></path><g stroke="#C98A5A" stroke-width="2" stroke-linecap="round" opacity="0.85"><path d="M22 66 h-9 M22 72 h-8 M98 66 h9 M98 72 h8"></path></g></g>',
    happy: '<g class="mm-bob"><path d="M96 92 q16 2 12 -16 q-2 -8 -8 -6" fill="none" stroke="#E08F4C" stroke-width="9" stroke-linecap="round"></path><path d="M26 46 L19 12 L52 32 Z" fill="#F3A15C" stroke="#F3A15C" stroke-width="7" stroke-linejoin="round"></path><path d="M94 46 L101 12 L68 32 Z" fill="#F3A15C" stroke="#F3A15C" stroke-width="7" stroke-linejoin="round"></path><path d="M29 42 L25 23 L44 34 Z" fill="#F8C6A5"></path><path d="M91 42 L95 23 L76 34 Z" fill="#F8C6A5"></path><ellipse cx="60" cy="64" rx="41" ry="37" fill="#F3A15C"></ellipse><ellipse cx="33" cy="74" rx="8" ry="5" fill="#EE7F5A" opacity="0.28"></ellipse><ellipse cx="87" cy="74" rx="8" ry="5" fill="#EE7F5A" opacity="0.28"></ellipse><ellipse cx="60" cy="77" rx="20" ry="14" fill="#FCE3CB"></ellipse><g fill="none" stroke="#3B2417" stroke-width="3.6" stroke-linecap="round"><path d="M40 62 q6 -8 12 0"></path><path d="M68 62 q6 -8 12 0"></path></g><path d="M56.5 72 h7 l-3.5 4.2 z" fill="#C9603C"></path><g><path d="M49 79 q11 14 22 0 q-11 6 -22 0 z" fill="#B4472B"></path><path d="M55 86 q5 4 10 0 q-5 2 -10 0 z" fill="#F58F8F"></path></g><g stroke="#C98A5A" stroke-width="2" stroke-linecap="round" opacity="0.85"><path d="M22 66 h-9 M22 72 h-8 M98 66 h9 M98 72 h8"></path></g></g>',
    cheer: '<g class="mm-bob"><path d="M96 92 q16 2 12 -16 q-2 -8 -8 -6" fill="none" stroke="#E08F4C" stroke-width="9" stroke-linecap="round"></path><path d="M26 46 L19 12 L52 32 Z" fill="#F3A15C" stroke="#F3A15C" stroke-width="7" stroke-linejoin="round"></path><path d="M94 46 L101 12 L68 32 Z" fill="#F3A15C" stroke="#F3A15C" stroke-width="7" stroke-linejoin="round"></path><path d="M29 42 L25 23 L44 34 Z" fill="#F8C6A5"></path><path d="M91 42 L95 23 L76 34 Z" fill="#F8C6A5"></path><ellipse cx="60" cy="64" rx="41" ry="37" fill="#F3A15C"></ellipse><ellipse cx="33" cy="74" rx="8" ry="5" fill="#EE7F5A" opacity="0.28"></ellipse><ellipse cx="87" cy="74" rx="8" ry="5" fill="#EE7F5A" opacity="0.28"></ellipse><ellipse cx="60" cy="77" rx="20" ry="14" fill="#FCE3CB"></ellipse><g fill="none" stroke="#3B2417" stroke-width="3.6" stroke-linecap="round"><path d="M40 62 q6 -8 12 0"></path><path d="M68 62 q6 -8 12 0"></path></g><path d="M56.5 72 h7 l-3.5 4.2 z" fill="#C9603C"></path><g><path d="M49 79 q11 14 22 0 q-11 6 -22 0 z" fill="#B4472B"></path><path d="M55 86 q5 4 10 0 q-5 2 -10 0 z" fill="#F58F8F"></path></g><g class="mm-sparks" fill="#F7B32B"><path d="M18 26 l2.6 5.6 5.9 0.6 -4.4 4 1.2 5.8 -5.3 -3 -5.3 3 1.2 -5.8 -4.4 -4 5.9 -0.6 z"></path><path d="M100 20 l2 4.4 4.6 0.5 -3.5 3.1 1 4.6 -4.1 -2.4 -4.1 2.4 1 -4.6 -3.5 -3.1 4.6 -0.5 z"></path><path d="M104 84 l1.8 3.8 4 0.4 -3 2.7 0.8 4 -3.6 -2.1 -3.6 2.1 0.8 -4 -3 -2.7 4 -0.4 z"></path></g></g>',
    sad: '<g class="mm-bob"><path d="M96 92 q16 2 12 -16 q-2 -8 -8 -6" fill="none" stroke="#E08F4C" stroke-width="9" stroke-linecap="round"></path><path d="M26 46 L19 12 L52 32 Z" fill="#F3A15C" stroke="#F3A15C" stroke-width="7" stroke-linejoin="round"></path><path d="M94 46 L101 12 L68 32 Z" fill="#F3A15C" stroke="#F3A15C" stroke-width="7" stroke-linejoin="round"></path><path d="M29 42 L25 23 L44 34 Z" fill="#F8C6A5"></path><path d="M91 42 L95 23 L76 34 Z" fill="#F8C6A5"></path><ellipse cx="60" cy="64" rx="41" ry="37" fill="#F3A15C"></ellipse><ellipse cx="33" cy="74" rx="8" ry="5" fill="#EE7F5A" opacity="0.28"></ellipse><ellipse cx="87" cy="74" rx="8" ry="5" fill="#EE7F5A" opacity="0.28"></ellipse><ellipse cx="60" cy="77" rx="20" ry="14" fill="#FCE3CB"></ellipse><g><ellipse cx="46" cy="63" rx="4.6" ry="5.4" fill="#3B2417"></ellipse><ellipse cx="74" cy="63" rx="4.6" ry="5.4" fill="#3B2417"></ellipse><circle cx="47.5" cy="61" r="1.5" fill="#fff"></circle><circle cx="75.5" cy="61" r="1.5" fill="#fff"></circle><g stroke="#3B2417" stroke-width="3" stroke-linecap="round" opacity="0.75"><path d="M39 51 l12 4"></path><path d="M81 51 l-12 4"></path></g></g><path d="M56.5 72 h7 l-3.5 4.2 z" fill="#C9603C"></path><path d="M53 84 q7 -4 14 0" fill="none" stroke="#8A5330" stroke-width="2.6" stroke-linecap="round"></path><g stroke="#C98A5A" stroke-width="2" stroke-linecap="round" opacity="0.85"><path d="M22 66 h-9 M22 72 h-8 M98 66 h9 M98 72 h8"></path></g></g>',
};

export function Mascot(props: { mood?: Mood; size?: number; className?: string }) {
    const mood = props.mood || 'idle';
    const size = props.size || 96;
    return (
        <span
            className={`mm-mascot mm-${mood}${props.className ? ' ' + props.className : ''}`}
            style={{ width: size, height: size }}
            aria-hidden="true"
            dangerouslySetInnerHTML={{
                __html: `<svg viewBox="0 0 120 120" width="${size}" height="${size}" style="display:block">${FACE[mood]}</svg>`,
            }}
        />
    );
}

/* ── the points ──────────────────────────────────────────────────────────── */

export type Game = { xp: number; day: string; todayXp: number; goal: number; doneDays: string[] };
const KEY = 'mishmish:game.v1';
const DEFAULT_GOAL = 60;

/** Points for one thing that happened. One table, so every screen agrees. */
export const POINTS = { right: 10, wrong: 2, newWord: 5, session: 20, review: 8 };

function fresh(day: string): Game {
    return { xp: 0, day, todayXp: 0, goal: DEFAULT_GOAL, doneDays: [] };
}

export function loadGame(): Game {
    const today = dayKey();
    let g: Game;
    try {
        const raw = window.localStorage.getItem(KEY);
        g = raw ? (JSON.parse(raw) as Game) : fresh(today);
    } catch {
        g = fresh(today);
    }
    if (!g || typeof g.xp !== 'number') g = fresh(today);
    if (g.day !== today) {
        // A new day: yesterday's points stay in the total, today starts at zero.
        g = { ...g, day: today, todayXp: 0 };
    }
    if (typeof g.goal !== 'number' || g.goal <= 0) g.goal = DEFAULT_GOAL;
    if (!Array.isArray(g.doneDays)) g.doneDays = [];
    return g;
}

export function saveGame(g: Game): Game {
    try {
        window.localStorage.setItem(KEY, JSON.stringify(g));
    } catch {
        /* storage full or blocked */
    }
    return g;
}

/** The level curve: each level asks a little more than the one before it. */
export function levelOf(xp: number): { level: number; into: number; need: number } {
    let level = 1;
    let left = Math.max(0, Math.floor(xp));
    let need = 100;
    while (left >= need && level < 99) {
        left -= need;
        level += 1;
        need = 100 + (level - 1) * 40;
    }
    return { level, into: left, need };
}

export function goalReached(g: Game): boolean {
    return g.todayXp >= g.goal;
}

/** Add points, remember the day it happened, and say whether a level or the goal
 *  was crossed so the screen can celebrate the moment it happens. */
export function award(points: number): { game: Game; levelled: boolean; goalHit: boolean } {
    const before = loadGame();
    const levelledBefore = levelOf(before.xp).level;
    const reachedBefore = goalReached(before);
    const game = { ...before, xp: before.xp + points, todayXp: before.todayXp + points };
    if (game.todayXp >= game.goal && game.doneDays.indexOf(game.day) < 0) game.doneDays = [...game.doneDays, game.day];
    saveGame(game);
    return { game, levelled: levelOf(game.xp).level > levelledBefore, goalHit: !reachedBefore && goalReached(game) };
}

/* ── the sound of it ─────────────────────────────────────────────────────── */

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
    try {
        if (!ctx) {
            const Ctor = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
                || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (!Ctor) return null;
            ctx = new Ctor();
        }
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        return ctx;
    } catch {
        return null;
    }
}

function tone(freq: number, at: number, dur: number, gain = 0.06, type: OscillatorType = 'sine') {
    const a = audio();
    if (!a) return;
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const start = a.currentTime + at;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(a.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
}

/** Short, warm, and over before the next tap. No files, no downloads. */
export function chime(kind: 'right' | 'wrong' | 'level' | 'finish') {
    if (!soundOn()) return;
    if (kind === 'right') {
        tone(660, 0, 0.12);
        tone(990, 0.07, 0.16);
    } else if (kind === 'wrong') {
        tone(220, 0, 0.16, 0.05, 'triangle');
        tone(180, 0.09, 0.2, 0.04, 'triangle');
    } else if (kind === 'level') {
        [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.09, 0.2, 0.05, 'triangle'));
    } else {
        [523, 659, 784].forEach((f, i) => tone(f, i * 0.11, 0.24, 0.05));
    }
}

export function soundOn(): boolean {
    try {
        return window.localStorage.getItem('mishmish:sound.v1') !== 'off';
    } catch {
        return true;
    }
}

export function setSound(on: boolean) {
    try {
        window.localStorage.setItem('mishmish:sound.v1', on ? 'on' : 'off');
    } catch {
        /* storage blocked */
    }
}

/* ── what مشمش says ──────────────────────────────────────────────────────── */

const RIGHT_LINES = ['كده!', 'أيوه كده', 'تمام كده', 'عاش', 'صح يا معلم', 'ماشي حالك', 'برافو'];
const WRONG_LINES = ['قربت', 'لأ، تاني', 'خد بالك', 'مش هي، فكر تاني', 'قربت أوي'];

function pick(list: string[], seed: number): string {
    return list[Math.abs(seed) % list.length];
}

export function rightLine(seed: number): string {
    return t(pick(RIGHT_LINES, seed), 'Yes!');
}

export function wrongLine(seed: number): string {
    return t(pick(WRONG_LINES, seed), 'Almost.');
}

export function levelLine(level: number): string {
    return t(`مستوى ${ar(level)} خلاص!`, `Level ${level}!`);
}

export function goalLine(): string {
    return t('الهدف خلص النهاردة. جامد.', "Today's goal is done. Nice.");
}

/* ── the pieces a screen drops in ────────────────────────────────────────── */

export function useGame(): Game {
    const [g, setG] = useState<Game>(() => loadGame());
    useEffect(() => {
        const f = () => setG(loadGame());
        window.addEventListener('mishmish:game', f);
        window.addEventListener('storage', f);
        return () => {
            window.removeEventListener('mishmish:game', f);
            window.removeEventListener('storage', f);
        };
    }, []);
    return g;
}

/** Tell every open screen that the points moved. */
export function announce() {
    try {
        window.dispatchEvent(new Event('mishmish:game'));
    } catch {
        /* no window */
    }
}

export function StreakPill(props: { days: number }) {
    return (
        <span className="mm-streak" title={t('أيام متواصلة', 'day streak')}>
            <span className="mm-flame" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="15" height="15">
                    <path d="M12 2c1 4 4 5.5 4 9a4 4 0 0 1-8 0c0-1.6.7-2.6 1.4-3.6C10 9.6 11 8 12 2z" fill="currentColor" />
                    <path d="M12 21a5 5 0 0 0 5-5c0-1.4-.6-2.5-1.3-3.4-.4 2-1.6 3-2.7 3-1 0-1.7-.7-1.7-1.8 0-1 .5-1.8 1-2.6A6.9 6.9 0 0 0 7 16a5 5 0 0 0 5 5z" fill="currentColor" opacity="0.45" />
                </svg>
            </span>
            <b>{ar(props.days)}</b>
        </span>
    );
}

export function GoalRing(props: { today: number; goal: number; size?: number }) {
    const size = props.size || 62;
    const r = size / 2 - 5;
    const c = 2 * Math.PI * r;
    const pct = Math.min(1, props.goal > 0 ? props.today / props.goal : 0);
    return (
        <span className="mm-goal" style={{ width: size, height: size }}>
            <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
                <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--mm-ring-bg)" strokeWidth={6} fill="none" />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    stroke={pct >= 1 ? 'var(--mm-teal)' : 'var(--mm-terra)'}
                    strokeWidth={6}
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={`${c * pct} ${c}`}
                />
            </svg>
            <span className="mm-goal-txt">
                {pct >= 1 ? (
                    <svg viewBox="0 0 24 24" width="20" height="20">
                        <path d="M5 13l4 4 10-10" fill="none" stroke="var(--mm-teal)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                ) : (
                    <b>{ar(Math.round(props.today))}</b>
                )}
            </span>
        </span>
    );
}

export function LevelBar(props: { xp: number }) {
    const l = levelOf(props.xp);
    const pct = Math.min(1, l.into / l.need);
    return (
        <div className="mm-level">
            <div className="mm-level-top">
                <span className="mm-level-num">{t(`مستوى ${ar(l.level)}`, `Level ${l.level}`)}</span>
                {/* الشرطة المائلة في RTL كانت بتقلب الترتيب، فاللي على الشاشة
                    يتقرا ١٨٠/١٠٠٠ وهو أصلًا ١٠٠ من ١٨٠. كلام بدل الرمز. */}
                <span className="mm-level-xp">{t(`${ar(l.into)} من ${ar(l.need)} نقطة`, `${l.into} of ${l.need} XP`)}</span>
            </div>
            <div className="mm-level-track">
                <i style={{ width: `${pct * 100}%` }} />
            </div>
        </div>
    );
}

/** The band at the top of the day: who he is, how he is doing, and what is left. */
export function GameBand(props: { game: Game; streak: number; line: string; mood?: Mood }) {
    return (
        <div className="mm-band">
            <Mascot mood={props.mood || 'idle'} size={58} />
            <div className="mm-band-mid">
                <span className="mm-band-name">{t('مشمش', 'Mishmish')}</span>
                <span className="mm-band-line">{props.line}</span>
                <LevelBar xp={props.game.xp} />
            </div>
            <div className="mm-band-right">
                <GoalRing today={props.game.todayXp} goal={props.game.goal} />
                <StreakPill days={props.streak} />
            </div>
        </div>
    );
}

/** Confetti, a cheer, and the number. Shown once, over the lesson's result. */
export function Celebration(props: { xp: number; onDone?: () => void }) {
    const pieces = useRef<number[]>([]);
    if (!pieces.current.length) pieces.current = Array.from({ length: 26 }, (_, i) => i);
    const colors = ['#F1651F', '#F7B32B', '#0E9384', '#F3A15C', '#FFD9AE'];
    return (
        <div className="mm-celebrate" onClick={props.onDone}>
            <div className="mm-confetti" aria-hidden="true">
                {pieces.current.map((i) => (
                    <i
                        key={i}
                        style={{
                            left: `${(i * 37) % 100}%`,
                            background: colors[i % colors.length],
                            animationDelay: `${(i % 7) * 0.12}s`,
                            transform: `rotate(${(i * 53) % 360}deg)`,
                        }}
                    />
                ))}
            </div>
            <div className="mm-celebrate-card">
                <Mascot mood="cheer" size={120} />
                <div className="mm-celebrate-xp" dir="ltr">{`+${ar(props.xp)} XP`}</div>
                <div className="mm-celebrate-line">{t('شغل عالي يا معلم', 'Nice work')}</div>
            </div>
        </div>
    );
}
