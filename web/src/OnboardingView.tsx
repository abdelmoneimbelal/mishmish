import React, { useState } from 'react';
import { DAILY, LEVELS, PURPOSES } from './content';
import type { Level, Purpose } from './content';
import { Icon } from './ui';
import { ar } from './numbers';
import { t } from './chrome';
import { Mascot } from './mishmish';

const STEPS = 3;

/** What the first run remembers between screens, so a test he walks out of does
 *  not throw away the answers he already gave. */
export type OnboardingDraft = { purpose: Purpose | null; level: Level | null; step: number; levelsOpen: boolean };

/** First run, on design system v2: one question per screen, and the level comes
 *  from the short test unless he says he already knows it. */
export function OnboardingView(props: {
    initial?: { purpose: Purpose; level: Level; time: string } | null;
    /** Open on a later question: used when onboarding is resumed. */
    initialStep?: number;
    /** Answers already given in this run, kept across a detour into the test. */
    draft?: OnboardingDraft | null;
    /** The placement already on record, when there is one. */
    placement?: { level: string; score: number } | null;
    onDraft?: (draft: OnboardingDraft) => void;
    onPlacement: () => void;
    onFinish: (purpose: Purpose, level: Level, time: string) => void;
    onCancel?: () => void;
}) {
    const draft = props.draft || null;
    const startStep = props.initialStep != null ? props.initialStep : draft ? draft.step : 0;
    const [step, setStep] = useState(Math.min(Math.max(startStep, 0), STEPS - 1));
    const [purpose, setPurpose] = useState<Purpose | null>(draft?.purpose || (props.initial ? props.initial.purpose : null));
    const [level, setLevel] = useState<Level | null>(draft?.level || (props.initial ? props.initial.level : null));
    const [levelsOpen, setLevelsOpen] = useState(Boolean(draft?.levelsOpen));
    // a level tapped while a placement is on record waits here until he says yes
    const [overwrite, setOverwrite] = useState<Level | null>(null);

    const questions = [
        { title: t('بتتعلم إنجليزي ليه؟', 'Why are you learning English?'), lead: t('على أساسه بنرتّب المواضيع اللي تبدأ بيها.', 'It sets the topics you start with.') },
        { title: t('مستواك دلوقتي إيه؟', 'Where are you now?'), lead: t('اختبار قصير بيحدد منين تبدأ بالظبط، بدل التخمين.', 'A short test finds where to start, instead of guessing.') },
        { title: t('كام دقيقة في اليوم؟', 'How many minutes a day?'), lead: t('الجلسة بتتقاس على ده، وتقدر تغيّره بعدين.', 'The session is sized to it, and you can change it later.') },
    ];

    const keep = (next: Partial<OnboardingDraft>) => {
        props.onDraft?.({
            purpose: next.purpose !== undefined ? next.purpose : purpose,
            level: next.level !== undefined ? next.level : level,
            step: next.step !== undefined ? next.step : step,
            levelsOpen: next.levelsOpen !== undefined ? next.levelsOpen : levelsOpen,
        });
    };

    const go = (next: number) => {
        setStep(next);
        keep({ step: next });
    };

    const pickLevel = (value: Level) => {
        if (props.placement && !overwrite) {
            setOverwrite(value);
            return;
        }
        setLevel(value);
        setOverwrite(null);
        keep({ level: value, step: 2 });
        setStep(2);
    };

    const levelLabel = (value: Level) => (LEVELS.find((l) => l.value === value) || LEVELS[0]).label;
    const levelLabelEn = (value: Level) => (LEVELS.find((l) => l.value === value) || LEVELS[0]).labelEn;

    return (
        <div className="ls-screen p2-screen">
            <div className="p2-onb-top">
                <span className="p2-wordmark">مشمش</span>
                <span className="p2-onb-step">{t(`${ar(step + 1)} من ${ar(STEPS)}`, `${step + 1} of ${STEPS}`)}</span>
            </div>
            <div className="p2-onb-bar">
                <i style={{ width: `${((step + 1) / STEPS) * 100}%` }} />
            </div>

            <div className="mm-onb"><Mascot size={96} mood="idle" /></div>
            <h1 className="p2-onb-q">{questions[step].title}</h1>
            <p className="p2-onb-lead">{questions[step].lead}</p>

            {step === 0 ? (
                <div className="p2-onb-opts">
                    {PURPOSES.map((p) => (
                        <button
                            key={p.value}
                            type="button"
                            className={`p2-choice${purpose === p.value ? ' p2-choice-on' : ''}`}
                            onClick={() => {
                                setPurpose(p.value);
                                keep({ purpose: p.value, step: 1 });
                                setStep(1);
                            }}
                        >
                            <span>
                                <span className="p2-choice-t">{t(p.label, p.labelEn)}</span>
                                <span className="p2-choice-h">{t(p.hint, p.hintEn)}</span>
                            </span>
                            <span className="p2-choice-mark">
                                <Icon name="check" size={13} />
                            </span>
                        </button>
                    ))}
                </div>
            ) : null}

            {step === 1 ? (
                <div>
                    {props.placement ? (
                        <p className="p2-onb-placement">
                            {t('مستواك من الاختبار:', 'Your level from the test:')} <b>{props.placement.level}</b>
                        </p>
                    ) : null}

                    <button type="button" className="p2-cta" onClick={props.onPlacement}>
                        {t('حدد مستواك باختبار قصير', 'Find your level with a short test')}
                    </button>
                    <p className="p2-cta-sub">{t('١٨ سؤال، من الأسهل للأصعب، وبيوقف أول مستوى مش بتعديه.', '18 questions, easiest to hardest. It stops at the first level you do not pass.')}</p>

                    {!levelsOpen ? (
                        <div className="p2-onb-foot">
                            <button type="button" className="p2-link" onClick={() => { setLevelsOpen(true); keep({ levelsOpen: true }); }}>
                                {t('أنا عارف مستواي', 'I know my level')}
                            </button>
                            {props.onCancel ? (
                                <button type="button" className="p2-link" onClick={props.onCancel}>
                                    {t('رجوع', 'Back')}
                                </button>
                            ) : null}
                        </div>
                    ) : (
                        <div className="p2-onb-opts p2-onb-opts-open">
                            {LEVELS.map((l) => (
                                <button
                                    key={l.value}
                                    type="button"
                                    className={`p2-choice${level === l.value ? ' p2-choice-on' : ''}`}
                                    onClick={() => pickLevel(l.value)}
                                >
                                    <span>
                                        <span className="p2-choice-t">{t(l.label, l.labelEn)}</span>
                                        <span className="p2-choice-h">{t(l.hint, l.hintEn)}</span>
                                    </span>
                                    <span className="p2-choice-mark">
                                        <Icon name="check" size={13} />
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}

                    {overwrite ? (
                        <div className="p2-overwrite">
                            <p>
                                {t(`ده هيستبدل نتيجة الاختبار (${props.placement ? props.placement.level : ''}) ويخليك تبدأ من «${levelLabel(overwrite)}».`, `This replaces the test result (${props.placement ? props.placement.level : ''}) and starts you at "${levelLabelEn(overwrite)}".`)}
                            </p>
                            <div className="p2-onb-foot">
                                <button
                                    type="button"
                                    className="p2-cta p2-cta-tight"
                                    onClick={() => {
                                        setLevel(overwrite);
                                        setOverwrite(null);
                                        keep({ level: overwrite, step: 2 });
                                        setStep(2);
                                    }}
                                >
                                    {t('أيوه، غيّر مستواي', 'Yes, change my level')}
                                </button>
                                <button type="button" className="p2-link" onClick={() => setOverwrite(null)}>
                                    {t('لا، سيبها', 'No, leave it')}
                                </button>
                            </div>
                        </div>
                    ) : null}
                </div>
            ) : null}

            {step === 2 ? (
                <div className="p2-onb-opts">
                    {DAILY.map((d) => (
                        <button
                            key={d.value}
                            type="button"
                            className="p2-choice"
                            onClick={() => {
                                if (!purpose || !level) return;
                                props.onFinish(purpose, level, d.value);
                            }}
                        >
                            <span>
                                <span className="p2-choice-t">{t(d.label, d.labelEn)}</span>
                                <span className="p2-choice-h">{t(d.hint, d.hintEn)}</span>
                            </span>
                            <span className="p2-choice-go">
                                <Icon name="chevron" size={16} />
                            </span>
                        </button>
                    ))}
                </div>
            ) : null}

            {step === 0 || (step === 2 && props.onCancel) ? (
                <div className="p2-onb-foot">
                    {step === 0 && props.onCancel ? (
                        <button type="button" className="p2-link" onClick={props.onCancel}>
                            {t('رجوع', 'Back')}
                        </button>
                    ) : step === 2 && props.onCancel ? (
                        <button type="button" className="p2-link" onClick={() => go(1)}>
                            {t('رجوع', 'Back')}
                        </button>
                    ) : (
                        <span className="p2-onb-note">{t('تلات خطوات، وبعدها الخطة قبل ما تبدأ.', 'Three steps, then the plan before you start.')}</span>
                    )}
                </div>
            ) : null}
        </div>
    );
}
