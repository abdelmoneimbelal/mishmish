import React from 'react';
import { SCENARIOS, UNITS } from './content';
import { buildSession, dayKey, daysBetween, learnedWords, knownSentences, minutesPhrase, sessionMinutes, weekGoalOf, weekStrip } from './engine';
import type { Profile, Session, Srs, Stats } from './engine';
import { Btn, Wordmark } from './ui';
import { ar } from './numbers';
import { weekProgress } from './course';

const DAY_NAMES = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];

function greeting(now: Date): string {
    const h = now.getHours();
    if (h < 5) return 'لسه صاحي؟';
    if (h < 12) return 'صباح الخير';
    if (h < 17) return 'نهارك سعيد';
    return 'مساء الخير';
}

function unitOf(topic: keyof typeof SCENARIOS): { ar: string; index: number } {
    const index = UNITS.findIndex((u) => u.topics.includes(topic as any));
    return { ar: index >= 0 ? UNITS[index].ar : 'المنهج', index: index >= 0 ? index + 1 : 1 };
}

export function Home(props: {
    profile: Profile;
    srs: Srs;
    stats: Stats;
    onStart: () => void;
    onProgress: () => void;
    onCourse: () => void;
    onPlan: () => void;
}) {
    const now = new Date();
    const today = dayKey(now);
    const session: Session = buildSession(props.profile, props.srs, props.stats, now);
    const doneToday = props.stats.lastDay === today;
    const gap = props.stats.lastDay ? daysBetween(props.stats.lastDay, today) : 0;
    const theme = SCENARIOS[session.theme];
    const unit = unitOf(session.theme);
    const week = weekStrip(props.stats, today);
    const words = learnedWords(props.srs);
    const sentences = knownSentences(props.srs);
    const freezes = props.stats.freezes ?? 2;
    const goal = weekProgress(props.stats, weekGoalOf(props.profile), today);

    const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    const dateLine = `${DAY_NAMES[now.getDay()]} ${now.getDate()} ${months[now.getMonth()]}`;
    const sub = doneToday
        ? 'شغل النهاردة خلص. جلسة زيادة موجودة لو حبيت.'
        : gap >= 2
          ? 'مش هنبدأ من الأول. مراجعة قصيرة ترجّعك.'
          : `${theme.hint} · ${unit.ar}`;

    return (
        <div className="ls-screen">
            <div className="ls-top">
                <Wordmark />
                <span className="ls-streak">
                    <span className="ls-streak-dot" />
                    {props.stats.streak > 0 ? `${ar(props.stats.streak)} ${props.stats.streak === 1 ? 'يوم' : 'أيام'}` : 'لسه مبدأش'}
                </span>
            </div>

            <div className="ls-greet">
                <span className="ls-greet-line">{dateLine}</span>
                <h1 className="ls-display">{greeting(now)}</h1>
                <p className="ls-lead">{sub}</p>
            </div>

            <div className="ls-hero ls-hero-ink">
                <div className="ls-hero-top">
                    <span className="ls-label">{doneToday ? 'خلصت النهاردة' : 'جلسة النهاردة'}</span>
                    <span className="ls-pill">{session.steps.length} تمارين</span>
                </div>
                <p className="ls-hero-title">{doneToday ? 'جلسة زيادة؟' : theme.ar}</p>
                <p className="ls-hero-sub">{doneToday ? 'لو عندك دقايق زيادة، في جلسة صغيرة على نفس الموضوع.' : 'كلمة جديدة، جملة جديدة، ومراجعة للي عدّى.'}</p>
                <div className="ls-hero-meta">
                    <span className="ls-pill">{minutesPhrase(sessionMinutes(session))}</span>
                    <span className="ls-pill">{unit.ar}</span>
                    <span className="ls-pill">{`الأسبوع ${goal.done}/${goal.goal}`}</span>
                </div>
                <Btn wide onClick={props.onStart}>
                    {doneToday ? 'جلسة زيادة، لو تحب' : 'يلا نبدأ'}
                </Btn>
            </div>

            <div className="ls-week">
                {week.map((d) => (
                    <div key={d.key} className="ls-day">
                        <span className={`ls-day-dot${d.done ? ' ls-day-dot-on' : ''}${d.isToday ? ' ls-day-dot-today' : ''}`}>{d.done ? '✓' : ''}</span>
                        <span className="ls-day-label">{d.label}</span>
                    </div>
                ))}
            </div>

            <div className="ls-stats-plain">
                <button type="button" className="ls-stat-plain" onClick={props.onProgress}>
                    <span className="ls-stat-num">{ar(props.stats.streak)}</span>
                    <span className="ls-stat-label">أيام متواصلة</span>
                </button>
                <button type="button" className="ls-stat-plain" onClick={props.onProgress}>
                    <span className="ls-stat-num">{words}</span>
                    <span className="ls-stat-label">كلمة عرفتها</span>
                </button>
                <button type="button" className="ls-stat-plain" onClick={props.onProgress}>
                    <span className="ls-stat-num">{sentences}</span>
                    <span className="ls-stat-label">جملة بتستخدمها</span>
                </button>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
                <Btn kind="soft" wide onClick={props.onPlan}>
                    خطتي
                </Btn>
                <Btn kind="ghost" wide onClick={props.onCourse}>
                    المنهج
                </Btn>
                <Btn kind="ghost" wide onClick={props.onProgress}>
                    تقدّمي
                </Btn>
            </div>

            <p className="ls-foot">
                {props.stats.streak > 0 && freezes < 2
                    ? 'الاستريک مسامح غياب يوم واحد، استخدمته.'
                    : 'الاستريک مسامح غياب يوم، من غير ما يبدأ من الأول.'}
            </p>
        </div>
    );
}
