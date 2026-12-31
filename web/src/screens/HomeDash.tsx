/** Home: what today asks of him, in one screen. */
import React from 'react';
import { dayKey, weekStrip } from '../engine';
import type { Profile, Session, Srs, Stats } from '../engine';
import { Mascot, StreakPill, levelOf, useGame } from '../mishmish';
import { currentLevel } from '../course';
import type { CourseState } from '../course';
import { dueToday } from '../ReviewView';
import { ar } from '../numbers';
import { t } from '../chrome';
import { Bar, Btn, Card, Chip, Screen } from '../ds/ui';

function Ring(props: { value: number; max: number; size: number }) {
    const r = props.size / 2 - 4;
    const c = 2 * Math.PI * r;
    const pct = props.max > 0 ? Math.max(0, Math.min(1, props.value / props.max)) : 0;
    return (
        <svg width={props.size} height={props.size} viewBox={`0 0 ${props.size} ${props.size}`} aria-hidden="true">
            <circle cx={props.size / 2} cy={props.size / 2} r={r} fill="none" stroke="rgba(255,255,255,.22)" strokeWidth="5" />
            <circle
                cx={props.size / 2}
                cy={props.size / 2}
                r={r}
                fill="none"
                stroke="var(--ds-mint)"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={`${c * pct} ${c}`}
                transform={`rotate(-90 ${props.size / 2} ${props.size / 2})`}
            />
            <text x="50%" y="54%" textAnchor="middle" dominantBaseline="middle" fontSize="13" fontWeight="800" fill="#fff">
                {Math.round(pct * 100)}%
            </text>
        </svg>
    );
}

export function HomeDash(props: {
    profile: Profile;
    srs: Srs;
    stats: Stats;
    course: CourseState;
    session: Session;
    onStart: () => void;
    onCourse: () => void;
    onReview: () => void;
    onProgress: () => void;
}) {
    const today = dayKey();
    const game = useGame();
    const week = weekStrip(props.stats, today);
    const lvl = levelOf(game.xp);
    const here = currentLevel(props.course);
    const due = dueToday(props.srs, today).length;
    const doneToday = props.stats.lastDay === today;
    const hour = new Date().getHours();
    const hello = hour >= 5 && hour < 12 ? t('صباح الخير', 'Good morning') : t('مساء الخير', 'Good evening');
    const line = doneToday
        ? t('خلصت النهاردة. لو عايز زيادة، المراجعة مستنياك.', 'Today is done. If you want more, review is waiting.')
        : t('مشمش مستنيك. درس واحد صغير وكفاية.', 'Mishmish is waiting. One short lesson is enough.');

    return (
        <Screen>
            <Card hero>
                <div className="ds-row">
                    <div className="ds-grow">
                        <div style={{ fontSize: 13, color: '#9fb4d6', fontWeight: 700 }}>{hello}</div>
                        <h1 className="ds-h1" style={{ color: '#fff', marginTop: 4 }}>
                            {t('خطوتك النهاردة', "Today's step")}
                        </h1>
                        <p style={{ color: '#c9d8f0', margin: '8px 0 0', fontSize: 14, lineHeight: 1.6 }}>{line}</p>
                    </div>
                    <Mascot mood={doneToday ? 'happy' : 'idle'} size={92} />
                </div>
                <div className="ds-row" style={{ marginTop: 16, justifyContent: 'space-between' }}>
                    <div className="ds-row" style={{ gap: 8 }}>
                        <span className="ds-chip" style={{ background: 'rgba(255,255,255,.14)', color: '#fff' }}>
                            {t('مستوى', 'Level')} {ar(lvl.level)}
                        </span>
                        <StreakPill days={props.stats.streak} />
                    </div>
                    <Ring value={game.todayXp} max={game.goal} size={54} />
                </div>
                <div style={{ marginTop: 16 }}>
                    <Btn block onClick={props.onStart}>
                        {doneToday ? t('كمّل درس تاني', 'One more lesson') : t('ابدأ درس النهاردة', "Start today's lesson")}
                    </Btn>
                </div>
            </Card>

            <div style={{ height: 12 }} />
            <Card>
                <div className="ds-row" style={{ justifyContent: 'space-between' }}>
                    <span className="ds-kicker">{t('مسار الأسبوع', "This week's path")}</span>
                    <span className="ds-small">
                        {t('أيام الهدف', 'goal days')} <b style={{ color: 'var(--ds-ink)' }}>{ar(week.filter((w) => w.done).length)}</b>
                    </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginTop: 12 }}>
                    {week.map((d) => (
                        <div key={d.key} style={{ display: 'grid', placeItems: 'center', gap: 6, minWidth: 0 }}>
                            <span
                                style={{
                                    width: 32,
                                    height: 32,
                                    borderRadius: 999,
                                    display: 'grid',
                                    placeItems: 'center',
                                    background: d.done ? 'var(--ds-mint)' : d.isToday ? 'var(--ds-accent)' : 'transparent',
                                    border: d.done || d.isToday ? '0' : '2px solid var(--ds-border-strong)',
                                    color: '#04120c',
                                    fontWeight: 800,
                                }}
                            >
                                {d.done ? (
                                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                                        <path d="M5 13l4 4 10-10" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                                    </svg>
                                 ) : d.isToday ? (
                                    <span style={{ width: 8, height: 8, borderRadius: 999, background: '#fff' }} />
                                ) : (
                                    <span style={{ width: 6, height: 6, borderRadius: 999, background: 'var(--ds-border-strong)' }} />
                                )}
                            </span>
                            <span className="ds-small" style={{ fontSize: 11 }}>
                                {d.label}
                            </span>
                        </div>
                    ))}
                </div>
            </Card>

            <div style={{ height: 12 }} />
            <Card>
                <div className="ds-row" style={{ justifyContent: 'space-between' }}>
                    <div>
                        <div className="ds-kicker">{t('المستوى الحالي', 'Current level')}</div>
                        <div className="ds-h2" style={{ marginTop: 4 }}>
                            {here}
                        </div>
                    </div>
                    <Chip tone="accent">{t('المسار', 'Path')}</Chip>
                </div>
                <div style={{ marginTop: 12 }}>
                    <Bar value={lvl.into} max={lvl.need} />
                    <div className="ds-small" style={{ marginTop: 6 }}>
                        {t('نقاط', 'XP')} {ar(lvl.into)} / {ar(lvl.need)}
                    </div>
                </div>
                <div className="ds-row" style={{ marginTop: 14, gap: 10 }}>
                    <Btn variant="ghost" onClick={props.onCourse} className="ds-grow">
                        {t('افتح المسار', 'Open the path')}
                    </Btn>
                    <Btn variant="ghost" onClick={props.onReview} className="ds-grow" disabled={due === 0}>
                        {due > 0 ? t(`راجع ${ar(due)}`, `Review ${ar(due)}`) : t('مفيش مراجعة', 'Nothing to review')}
                    </Btn>
                </div>
            </Card>
        </Screen>
    );
}
