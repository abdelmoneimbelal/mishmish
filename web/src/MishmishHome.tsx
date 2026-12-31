/** مشمش's own home: one screen the cat owns. The day's number, the cat with
 *  something to say, the path he is walking, and one big button. Not a list of
 *  cards with a header on top — the shape is part of the identity. */
import React from 'react';
import { SCENARIOS } from './content';
import { dayKey, knownSentences, learnedWords, weekStrip } from './engine';
import type { Profile, Session, Srs, Stats } from './engine';
import { ar, count } from './numbers';
import { dayShort, t, weekOrder } from './chrome';
import { GoalRing, LevelBar, Mascot, StreakPill, useGame } from './mishmish';

const DAY_NAMES = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];

function greeting(now: Date): string {
    // Two plain greetings, nothing else: the warm words live in مشمش's bubble.
    const h = now.getHours();
    if (h >= 5 && h < 12) return t('صباح الخير', 'Good morning');
    return t('مساء الخير', 'Good evening');
}

export function MishmishHome(props: {
    profile: Profile;
    srs: Srs;
    stats: Stats;
    session: Session;
    onStart: () => void;
    onProgress: () => void;
    onCourse: () => void;
    onSettings: () => void;
}) {
    const now = new Date();
    const today = dayKey(now);
    const doneToday = props.stats.lastDay === today;
    const game = useGame();
    const week = weekStrip(props.stats, today);
    const words = learnedWords(props.srs);
    const due = Object.keys(props.srs).filter((id) => props.srs[id].due <= today).length;
    const fresh = props.session.steps.filter((s) => s.kind === 'word').length;
    const theme = SCENARIOS[props.session.theme];
    const minutes = props.profile.minutes || 10;
    const days = game.doneDays.length;

    const line = doneToday
        ? t('خلصنا النهاردة. لو عايز زيادة أنا هنا.', "Done for today. I'm here if you want more.")
        : due > 0
          ? t('مشمش مستنيك.', 'Mishmish is waiting for you.')
          : t('يلا نخلّص النهاردة.', "Let's finish today.");

    // The path: the week's own rhythm, drawn as steps rather than a bar chart.
    // أسماء الأيام بالكامل مش بتقعد تحت دايرة ٤٠px: «اتنين» و«خميس» كانوا
    // بيتلاقوا مع اللي جنبهم. الشكل القصير المصري بيدخل في المسافة.
    const path = weekOrder(week).map((d) => ({ key: d.key, done: d.done, today: d.isToday, label: dayShort(d.label) }));

    return (
        <div className="mmh">
            <div className="mmh-top">
                <span className="mmh-hi">{greeting(now)}</span>
                <StreakPill days={props.stats.streak} />
            </div>

            <div className="mmh-hero">
                <Mascot mood={doneToday ? 'happy' : 'idle'} size={132} />
                <div className="mmh-bubble">
                    <b>{t('مشمش', 'Mishmish')}</b>
                    <span>{line}</span>
                </div>
            </div>

            <div className="mmh-level">
                <div className="mmh-level-top">
                    <span className="mmh-level-k">{t('مستواك', 'Your level')}</span>
                    <span className="mmh-goal-cap">
                        {t(`هدف النهاردة ${ar(game.todayXp)} من ${ar(game.goal)}`, `${game.todayXp} of ${game.goal} today`)}
                    </span>
                    <GoalRing today={game.todayXp} goal={game.goal} size={54} />
                </div>
                <LevelBar xp={game.xp} />
            </div>

            <div className="mmh-path">
                <div className="mmh-path-top">
                    <span className="mmh-path-k">{t('مسار الأسبوع', "This week's path")}</span>
                    <span className="mmh-path-n">
                        {t('أيام الهدف', 'goal days')} <b>{ar(days)}</b>
                    </span>
                </div>
                <div className="mmh-nodes">
                    {path.map((d) => (
                        <div key={d.key} className="mmh-node-wrap">
                            <span className={`mmh-node${d.done ? ' mmh-node-on' : ''}${d.today ? ' mmh-node-today' : ''}`}>
                                {d.done ? (
                                    <svg viewBox="0 0 24 24" width="18" height="18">
                                        <path d="M5 13l4 4 10-10" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                                    </svg>
                                ) : (
                                    <span className="mmh-node-dot" />
                                )}
                            </span>
                            <span className="mmh-node-lbl">{d.label}</span>
                        </div>
                    ))}
                </div>
            </div>

            <div className="mmh-today">
                <span className="mmh-today-k">{doneToday ? t('جلسة زيادة', 'Extra session') : t('جلسة النهاردة', "Today's session")}</span>
                <span className="mmh-today-t">{t(theme.ar, theme.en)}</span>
                <span className="mmh-today-m">
                    {fresh > 0 ? t(count(fresh, 'كلمة جديدة', 'كلمتين جداد', 'كلمات جديدة', 'كلمة جديدة'), `${fresh} new`) : null}
                    {fresh > 0 && due > 0 ? ' · ' : null}
                    {due > 0 ? t(count(due, 'مراجعة', 'مراجعتين', 'مراجعات', 'مراجعة'), `${due} review`) : null}
                    {fresh === 0 && due === 0 ? t('كل حاجة اتراجعت', 'All reviewed') : null}
                    {' · '}
                    {t(count(minutes, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة'), `${minutes} min`)}
                </span>
            </div>

            <div className="mmh-words">
                <span>
                    <b>{ar(words)}</b> {t('كلمة', 'words')}
                </span>
                <i />
                <span>
                    <b>{ar(knownSentences(props.srs))}</b> {t('جملة', 'sentences')}
                </span>
            </div>

            <div className="mmh-foot-gap" />
        </div>
    );
}
