import React from 'react';
import { SCENARIOS } from './content';
import type { Profile } from './content';
import { COURSE, cefrOfLevel, unitBlurb, unitBlurbEn } from './course';
import { Icon, PageBar } from './ui';
import { purposeOf, planTopics } from './planning';
import { ar } from './numbers';
import { t } from './chrome';
import { plural } from './numbers';

/** The plan, on design system v2: the promise, how it was built, then the chapters it opens with. */
export function PlanView(props: {
    profile: Profile;
    onStart: () => void;
    onEdit: () => void;
    onBack?: () => void;
    fresh: boolean;
}) {
    const purpose = purposeOf(props.profile.purpose);
    const topics = planTopics(props.profile);
    // A profile saved before the minutes question existed has no number: the plan
    // still promises a session, so it falls back to ten rather than «٠ دقايق».
    const minutes = Number(props.profile.minutes) > 0 ? Number(props.profile.minutes) : 10;
    const level = cefrOfLevel(props.profile.level);
    const first = COURSE.filter((u) => u.level === level).slice(0, 3);

    return (
        <div className="ls-screen p2-screen">
            <PageBar onBack={props.onBack} kicker={props.fresh ? t('خطتك جاهزة', 'Your plan is ready') : t('خطتك', 'Your plan')} title={t(purpose.label, purpose.labelEn)} />

            <div className="p2-chap-hero">
                <span className="p2-chap-kicker">{t('الخطة في سطر', 'The plan in a line')}</span>
                <div className="p2-chap-h1">{t(purpose.canDo, purpose.canDoEn)}</div>
                <div className="p2-plan-facts">
                    <span>{t('جلسة واحدة كل يوم', 'one session a day')}</span>
                    <span>{t(`${ar(minutes)} دقايق`, `${minutes} minutes`)}</span>
                    <span>{t(`تبدأ من ${level}`, `starts at ${level}`)}</span>
                </div>
            </div>

            <div className="p2-sec">
                <div className="p2-sec-head">
                    <h2 className="p2-sec-title">{t('إزاي بنيت الخطة', 'How the plan was built')}</h2>
                </div>
                <div className="p2-plan-rows">
                    <div className="p2-plan-row">
                        <span className="p2-plan-k">{t('الهدف', 'Goal')}</span>
                        <span className="p2-plan-v">{t(`اخترت «${purpose.label}»، فالمواضيع اللي بتفرق فيه بتيجي الأول.`, `You chose «${purpose.labelEn}», so the topics that matter there come first.`)}</span>
                    </div>
                    <div className="p2-plan-row">
                        <span className="p2-plan-k">{t('الوقت', 'Time')}</span>
                        <span className="p2-plan-v">{t(`${ar(minutes)} دقايق في اليوم، واللي تغلط فيه بيرجعلك في جلسة تانية.`, `${minutes} minutes a day, and whatever you get wrong comes back in another session.`)}</span>
                    </div>
                </div>
            </div>

            <div className="p2-sec">
                <div className="p2-sec-head">
                    <h2 className="p2-sec-title">{t('أول ٣ فصول', 'The first 3 chapters')}</h2>
                    <span className="p2-sec-meta">{t(`المستوى ${level}`, `Level ${level}`)}</span>
                </div>
                {first.map((u, i) => (
                    <div key={u.id} className="p2-chap p2-chap-static">
                        <span className="p2-chap-num">{ar(i + 1)}</span>
                        <span className="p2-chap-body">
                            <span className="p2-chap-title">{t(u.title, u.titleEn)}</span>
                            <span className="p2-chap-meta">
                                <span className="p2-chap-what">{t(unitBlurb(u), unitBlurbEn(u))}</span>
                            </span>
                        </span>
                    </div>
                ))}
                {topics.length ? <p className="p2-plan-note">{t(`المواضيع اللي بتبدأ بيها: ${topics.map((x) => SCENARIOS[x].ar).join('، ')}.`, `Topics you start with: ${topics.map((x) => SCENARIOS[x].en).join(', ')}.`)}</p> : null}
            </div>

            <button type="button" className="p2-cta" onClick={props.onStart}>
                <Icon name="play" size={16} />
                {props.fresh ? t('يلا نبدأ أول جلسة', "Let's start the first session") : t('ابدأ جلسة النهاردة', "Start today's session")}
            </button>
            <button type="button" className="p2-link" onClick={props.onEdit}>
                {t('تعديل الخطة', 'Edit the plan')}
            </button>
        </div>
    );
}
