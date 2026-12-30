import React from 'react';
import { ar } from './numbers';
import { SCENARIOS } from './content';
import type { Profile } from './content';
import { Btn, Icon, Wordmark } from './ui';
import { planTopics, purposeOf } from './planning';

export { planTopics, planLine, purposeOf } from './planning';

export function Plan(props: {
    profile: Profile;
    onStart: () => void;
    onEdit: () => void;
    onBack?: () => void;
    fresh: boolean;
}) {
    const purpose = purposeOf(props.profile.purpose);
    const topics = planTopics(props.profile);

    return (
        <div className="ls-screen">
            <div className="ls-top">
                {props.onBack ? (
                    <button type="button" className="ls-iconbtn" onClick={props.onBack} aria-label="رجوع">
                        <Icon name="back" size={16} />
                    </button>
                ) : (
                    <span />
                )}
                <Wordmark />
            </div>

            <div className="ls-ask">
                <span className="ls-label">{props.fresh ? 'خطتك جاهزة' : 'خطتك'}</span>
                <h1 className="ls-display">{purpose.label}</h1>
                <p className="ls-lead">{purpose.canDo}</p>
            </div>

            <div className="ls-well" style={{ gap: 14 }}>
                <div>
                    <span className="ls-label">إزاي بنيت الخطة</span>
                    <p className="ls-lead" style={{ marginTop: 6, color: 'var(--ink)' }}>
                        {`اخترت «${purpose.label}»، فالمواضيع اللي بتفرق فيه بتيجي الأول.`}
                    </p>
                    <p className="ls-lead" style={{ marginTop: 6 }}>{`جلسة واحدة كل يوم، ${props.profile.minutes || 10} دقايق، واللي تغلط فيه بيرجعلك.`}</p>
                </div>

                <div>
                    <span className="ls-label">أول ٣ مواضيع</span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                        {topics.map((t, i) => (
                            <div key={t} className="ls-topic" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
                                <span className="ls-topic-name">{`${ar(i + 1)}. ${SCENARIOS[t].ar}`}</span>
                                <span className="ls-note">{SCENARIOS[t].hint}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <Btn wide onClick={props.onStart}>
                {props.fresh ? 'يلا نبدأ' : 'ابدأ جلسة'}
            </Btn>
            <Btn kind="plain" onClick={props.onEdit}>
                غيّر إجاباتي
            </Btn>
        </div>
    );
}
