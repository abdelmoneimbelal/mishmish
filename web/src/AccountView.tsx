/** Account: who the learner is, on this phone only. No sign-in, no server —
 *  the details the app already holds, plus the way into settings. */
import React from 'react';
import { Icon, PageBar } from './ui';
import { ar, count } from './numbers';
import { t } from './chrome';
import { CEFR, currentLevel, levelProgress } from './course';
import type { CourseState, Cefr } from './course';
import { knownSentences, learnedWords } from './engine';
import type { Profile, Srs, Stats } from './engine';
import { PURPOSES, DAILY, TIMES } from './content';
import { appVersion, dateLabel } from './chrome';

export function AccountView(props: {
    profile: Profile;
    srs: Srs;
    stats: Stats;
    course: CourseState;
    onSettings: () => void;
    onCourse: () => void;
}) {
    const here: Cefr = currentLevel(props.course);
    const levelRow = CEFR.find((l) => l.key === here);
    const levelName = t((levelRow?.label || here).split('·')[1]?.trim() || here, (levelRow?.labelEn || here).split('·')[1]?.trim() || here);
    const purpose = PURPOSES.find((p) => p.value === props.profile.purpose);
    const time = TIMES.find((x) => x.value === props.profile.time);
    const daily = DAILY.find((d) => d.value === String(props.profile.minutes));
    const words = learnedWords(props.srs);
    const sentences = knownSentences(props.srs);
    const progress = levelProgress(props.course, here);

    const details: { label: string; value: string }[] = [
        { label: t('المستوى', 'Level'), value: `${here} · ${levelName}` },
        { label: t('هدفك', 'Your goal'), value: purpose ? t(purpose.label, purpose.labelEn) : t('حاجة عامة', 'General') },
        {
            label: t('وقت الجلسة', 'Session time'),
            value: time ? t(time.label, time.label === 'الصبح' ? 'Morning' : time.label === 'بعد الضهر' ? 'Afternoon' : 'Evening') : '',
        },
        { label: t('كل يوم', 'Every day'), value: daily ? t(daily.label, daily.labelEn) : t(`${ar(props.profile.minutes || 10)} دقايق`, `${props.profile.minutes || 10} minutes`) },
        { label: t('بدأت في', 'Started on'), value: props.profile.startedOn ? dateLabel(props.profile.startedOn) : '' },
        { label: t('كلمات عرفتها', 'Words learned'), value: ar(words) },
        { label: t('جمل تقولها', 'Sentences you can say'), value: ar(sentences) },
        { label: t('فصول خلصتها في المستوى ده', 'Chapters done at this level'), value: `${ar(progress.done)} / ${ar(progress.total)}` },
        { label: t('أيام متواصلة', 'Day streak'), value: props.stats.streak > 0 ? ar(props.stats.streak) : t('لسه', 'none yet') },
    ];

    return (
        <div className="ls-screen p2-screen">
            <PageBar kicker={t('حسابك', 'Account')} title={t('بياناتك على الموبايل', 'Your details, on this phone')} />

            <div className="p2-acct-top">
                <span className="p2-acct-avatar" aria-hidden="true">
                    {here}
                </span>
                <div>
                    <div className="p2-acct-name">{t('متعلّم إنجليزي', 'English learner')}</div>
                    <div className="p2-acct-sub">
                        {t(
                            `${count(props.stats.sessions || 0, 'جلسة واحدة', 'جلستين', 'جلسات', 'جلسة')} من ${props.profile.startedOn ? dateLabel(props.profile.startedOn) : '—'}`,
                            `${props.stats.sessions || 0} session${(props.stats.sessions || 0) === 1 ? '' : 's'} since ${props.profile.startedOn ? dateLabel(props.profile.startedOn) : '—'}`
                        )}
                    </div>
                </div>
            </div>

            <div className="p2-sec">
                <div className="p2-sec-head">
                    <h2 className="p2-sec-title">{t('التفاصيل', 'Details')}</h2>
                    <span className="p2-sec-meta">{t('على الموبايل ده بس', 'this phone only')}</span>
                </div>
                <div className="p2-rows">
                    {details.map((d) => (
                        <div key={d.label} className="p2-row" style={{ cursor: 'default' }}>
                            <span className="p2-rem-body">
                                <span className="p2-rem-t">{d.label}</span>
                            </span>
                            <span className="p2-sec-meta">{d.value}</span>
                        </div>
                    ))}
                </div>
                <p className="p2-plan-note">{t('مشمش مش فيه حساب ولا تسجيل دخول. كل حاجة محفوظة على الموبايل، والتطبيق مش بيبعت حاجة لحد.', 'Mishmish has no account and no sign-in. Everything stays on the phone, and the app sends nothing anywhere.')}</p>
            </div>

            <div className="p2-rows">
                <button type="button" className="p2-row" onClick={props.onSettings}>
                    {t('الإعدادات', 'Settings')}
                    <span className="p2-row-go">
                        <Icon name="chevron" size={16} />
                    </span>
                </button>
                <button type="button" className="p2-row" onClick={props.onCourse}>
                    {t('المنهج', 'Course')}
                    <span className="p2-row-go">
                        <Icon name="chevron" size={16} />
                    </span>
                </button>
            </div>

            <p className="p2-plan-note">{t(`الإصدار ${appVersion()}`, `Version ${appVersion()}`)}</p>
        </div>
    );
}
