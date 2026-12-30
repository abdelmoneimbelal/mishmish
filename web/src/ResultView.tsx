import React, { useEffect, useRef, useState } from 'react';
import { dayKey, weekStrip } from './engine';
import type { Stats } from './engine';
import { Icon, PageBar } from './ui';
import { ar } from './numbers';
import { dayShort, t, weekOrder } from './chrome';
import { Celebration, POINTS, announce, award, chime } from './mishmish';

/** The figure is already printed above the label, so the label carries the word only. */
function plural(n: number, one: string, two: string, few: string, many: string): string {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return few;
    return many;
}

/** After a session: what happened, and when the next one is. */
export function ResultView(props: {
    answered: number;
    correct: number;
    steps: number;
    minutes: number;
    newWords: number;
    stats: Stats;
    onDone: () => void;
    onCourse: () => void;
}) {
    const today = dayKey();
    // The lesson's points land once, when the result first appears. The guard is
    // per result instance: leaving and coming back to a new session scores anew.
    const scored = useRef(false);
    const [earned, setEarned] = useState(0);
    const [party, setParty] = useState(false);
    useEffect(() => {
        if (scored.current) return;
        scored.current = true;
        const points =
            props.correct * POINTS.right +
            Math.max(0, props.answered - props.correct) * POINTS.wrong +
            props.newWords * POINTS.newWord +
            POINTS.session;
        const r = award(points);
        announce();
        setEarned(points);
        setParty(true);
        chime(r.levelled ? 'level' : 'finish');
    }, []);
    const accuracy = props.answered > 0 ? props.correct / props.answered : 1;
    const pct = Math.round(accuracy * 100);
    const week = weekStrip(props.stats, today);
    const size = 148;
    const r = size / 2 - 10;
    const c = 2 * Math.PI * r;

    return (
        <div className="ls-screen p2-screen">
            {party ? <Celebration xp={earned} onDone={() => setParty(false)} /> : null}
            <PageBar
                brand
                right={
                    props.stats.streak > 0 ? (
                        <span className="p2-streak-chip">
                            <b className="p2-streak-num">{ar(props.stats.streak)}</b>
                            <i className="p2-streak-rule" />
                            <span>{t('يوم متواصل', 'day streak')}</span>
                        </span>
                    ) : null
                }
            />

            <div className="p2-res-hero">
                <div style={{ position: 'relative', width: size, height: size, margin: '0 auto' }}>
                    <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
                        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--mm-ring-bg)" strokeWidth={2} fill="none" />
                        <circle
                            cx={size / 2}
                            cy={size / 2}
                            r={r}
                            stroke="var(--mm-terra)"
                            strokeWidth={2}
                            strokeLinecap="butt"
                            fill="none"
                            strokeDasharray={`${c * accuracy} ${c}`}
                        />
                    </svg>
                    <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
                        <div style={{ textAlign: 'center' }}>
                            <div className="p2-ring-num" style={{ color: 'var(--ink)', fontSize: 34 }}>{`${ar(pct)}%`}</div>
                            <div className="p2-ring-cap" style={{ color: 'var(--ink-3)' }}>{t('إجابات صح', 'correct')}</div>
                        </div>
                    </div>
                </div>
                <div className="p2-res-title" style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 8 }}>
                    <span dir="ltr" style={{ font: '900 22px/1 var(--font-ar)', color: 'var(--mm-terra)' }}>{`+${ar(earned)} XP`}</span>
                </div>
                <h1 className="p2-res-title">{t('خلصت النهاردة', "You're done for today")}</h1>
                <p className="p2-res-sub">{pct >= 80 ? t('جلسة نظيفة. كمّل كده.', 'A clean session. Keep going.') : t('اللي غلطت فيه هيرجعلك في الجلسة الجاية.', 'What you missed comes back in the next session.')}</p>
            </div>

            <div className="p2-card">
                <div className="p2-res-stats" style={{ marginTop: 0, paddingTop: 0, borderTop: 0 }}>
                    {[
                        { n: props.minutes, lbl: t(plural(props.minutes, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة'), props.minutes === 1 ? 'minute' : 'minutes') },
                        { n: props.newWords, lbl: t(plural(props.newWords, 'كلمة جديدة', 'كلمتين جداد', 'كلمات جديدة', 'كلمة جديدة'), props.newWords === 1 ? 'new word' : 'new words') },
                        { n: props.steps, lbl: t(plural(props.steps, 'تمرين', 'تمرينين', 'تمارين', 'تمرين'), props.steps === 1 ? 'exercise' : 'exercises') },
                    ]
                        .filter((s) => s.n > 0)
                        .map((s) => (
                            <div key={s.lbl} className="p2-res-stat">
                                <span className="p2-res-num">{ar(s.n)}</span>
                                <span className="p2-res-lbl">{s.lbl}</span>
                            </div>
                        ))}
                </div>
            </div>

            <div className="p2-week" style={{ marginTop: 16 }}>
                {weekOrder(week).map((d) => (
                    <div key={d.key} className="p2-week-day">
                        <span className={`p2-week-dot${d.done ? ' p2-week-on' : ''}${d.isToday ? ' p2-week-today' : ''}`} />
                        <span className="p2-week-lbl">{dayShort(d.label)}</span>
                    </div>
                ))}
            </div>

            <div className="p2-sess-foot">
                <button type="button" className="p2-cta" style={{ marginTop: 16 }} onClick={props.onDone}>
                    {t('تمام', 'Done')}
                </button>
                <button type="button" className="p2-link" style={{ display: 'block', margin: '8px auto 0' }} onClick={props.onCourse}>
                    {t('افتح المنهج', 'Open the course')}
                </button>
            </div>
        </div>
    );
}
