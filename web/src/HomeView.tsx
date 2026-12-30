import React from 'react';
import { SCENARIOS } from './content';
import { dayKey, knownSentences, learnedWords, weekStrip } from './engine';
import type { Profile, Session, Srs, Stats } from './engine';
import { Icon, PageBar } from './ui';
import { ar, count } from './numbers';
import { dayShort, t, weekOrder } from './chrome';
import { GameBand, useGame } from './mishmish';

const DAY_NAMES = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const DAY_NAMES_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function greeting(now: Date): string {
    const h = now.getHours();
    if (h < 5) return t('لسه صاحي؟', 'Still up?');
    if (h < 12) return t('صباح الخير', 'Good morning');
    if (h < 17) return t('نهارك سعيد', 'Good afternoon');
    return t('مساء الخير', 'Good evening');
}

/** The screen he opens: today's session, the week, and the way in. */
export function HomeView(props: {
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
    const game = useGame();
    const doneToday = props.stats.lastDay === today;
    const week = weekStrip(props.stats, today);
    const words = learnedWords(props.srs);
    const due = Object.keys(props.srs).filter((id) => props.srs[id].due <= today).length;
    const fresh = props.session.steps.filter((s) => s.kind === 'word').length;
    const theme = SCENARIOS[props.session.theme];
    const minutes = props.profile.minutes || 10;

    return (
        <div className="ls-screen p2-screen">
            <PageBar brand />

            <GameBand
                game={game}
                streak={props.stats.streak}
                mood={doneToday ? 'happy' : 'idle'}
                line={
                    doneToday
                        ? t('جلسة النهاردة خلصت. جامد.', "Today's session is done.")
                        : due > 0
                          ? t(`عندك ${ar(due)} للمراجعة`, `${due} to review`)
                          : t('يلا نبدأ، أنا مستني', "Let's start")
                }
            />

            <span className="p2-home-date">{t(`${DAY_NAMES[now.getDay()]} ${ar(now.getDate())} ${MONTHS[now.getMonth()]}`, `${DAY_NAMES_EN[now.getDay()]} ${now.getDate()} ${MONTHS_EN[now.getMonth()]}`)}</span>
            <h1 className="p2-home-greet">{greeting(now)}</h1>
            <p className="p2-home-sub">
                {doneToday ? t('جلسة النهاردة خلصت. لو حابب، فيه جلسة زيادة.', "Today's session is done. An extra one is here if you want it.") : t(`جلسة واحدة النهاردة، ${count(minutes, 'دقيقة واحدة', 'دقيقتين', 'دقايق', 'دقيقة')}.`, `One session today, ${minutes} minutes.`)}
            </p>

            <div className="p2-home-hero">
                <span className="p2-home-kicker">{doneToday ? t('جلسة زيادة', 'Extra session') : t('جلسة النهاردة', "Today's session")}</span>
                <div className="p2-home-theme">{t(theme.ar, theme.en)}</div>
                <div className="p2-home-mix">
                    {fresh > 0 ? <span>{t(count(fresh, 'كلمة جديدة', 'كلمتين جداد', 'كلمات جديدة', 'كلمة جديدة'), `${fresh} new word${fresh === 1 ? '' : 's'}`)}</span> : null}
                    {due > 0 ? <span>{t(count(due, 'مراجعة واحدة', 'مراجعتين', 'مراجعات', 'مراجعة'), `${due} to review`)}</span> : null}
                    {fresh === 0 && due === 0 ? <span>{t('كل حاجة اتراجعت', 'Everything is reviewed')}</span> : null}
                </div>
                <button type="button" className="p2-home-cta" onClick={props.onStart}>
                    <Icon name="play" size={16} />
                    {doneToday ? t('ابدأ جلسة زيادة', 'Start an extra session') : t('ابدأ الجلسة', 'Start the session')}
                </button>
                <div className="p2-week">
                    {weekOrder(week).map((d) => (
                        <div key={d.key} className="p2-week-day">
                            <span className={`p2-week-dot${d.done ? ' p2-week-on' : ''}${d.isToday ? ' p2-week-today' : ''}`}>
                                <Icon name="check" size={11} />
                            </span>
                            <span className="p2-week-lbl">{dayShort(d.label)}</span>
                        </div>
                    ))}
                </div>
            </div>

            <button type="button" className="p2-rowcard" onClick={props.onCourse} style={{ marginTop: 16 }}>
                <Icon name="calendar" size={16} />
                <span style={{ flex: 1 }}>
                    <span className="p2-rowcard-t">{t('المنهج', 'Course')}</span>
                    <span className="p2-rowcard-m">{t('الفصول، المستويات، والدروس', 'Chapters, levels and lessons')}</span>
                </span>
                <span className="p2-row-go">
                    <Icon name="chevron" size={16} />
                </span>
            </button>

            <button type="button" className="p2-rowcard" onClick={props.onProgress}>
                <Icon name="check" size={16} />
                <span style={{ flex: 1 }}>
                    <span className="p2-rowcard-t">{t('تقدّمك', 'Your progress')}</span>
                    <span className="p2-rowcard-m">
                        {words === 0 && knownSentences(props.srs) === 0
                            ? t('لسه مفيش حاجة محفوظة، أول جلسة تبدأ العدّ', 'Nothing saved yet; the first session starts the count')
                            : t(`${ar(words)} كلمة عرفتهم · ${count(knownSentences(props.srs), 'جملة واحدة', 'جملتين', 'جمل', 'جملة')}`, `${words} words learned · ${knownSentences(props.srs)} sentences`)}
                    </span>
                </span>
                <span className="p2-row-go">
                    <Icon name="chevron" size={16} />
                </span>
            </button>
            <button type="button" className="p2-rowcard" onClick={props.onSettings}>
                <Icon name="settings" size={16} />
                <span style={{ flex: 1 }}>
                    <span className="p2-rowcard-t">{t('الإعدادات', 'Settings')}</span>
                    <span className="p2-rowcard-m">{t('اللغة، المظهر، والتذكير', 'Language, appearance, and the reminder')}</span>
                </span>
                <span className="p2-row-go">
                    <Icon name="chevron" size={16} />
                </span>
            </button>
        </div>
    );
}
