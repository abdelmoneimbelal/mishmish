/**
 * The two tests — the A1 level test and the placement test — get a proper front
 * door and a proper ending. Before, they were two rows that jumped straight into
 * questions with no idea what was coming; after, a score with no idea what it
 * changed. This file is the two ends: the intro card and the score ring.
 */
import React from 'react';
import { Mascot } from './mishmish';
import { Icon } from './ui';
import { t } from './chrome';
import { ar } from './numbers';

export type TestKind = 'level' | 'placement';

/** What the test is, how long it is, and what happens if he passes. */
export function TestIntro(props: {
    kind: TestKind;
    level?: string;
    questions: number;
    minutes: number;
    onStart: () => void;
    onBack: () => void;
}) {
    const level = props.level || 'A1';
    const title = props.kind === 'level' ? t(`اختبار المستوى ${level}`, `Level ${level} test`) : t('اختبار تحديد المستوى', 'Placement test');
    const lead =
        props.kind === 'level'
            ? t(`اختبار على المستوى ${level} كله. عدّيه وتاخد شهادة المستوى، واللي بعده يفتح.`, `A test on the whole of ${level}. Pass it and the level certificate is yours, and what comes next opens.`)
            : t('مش متأكد إنك في المكان الصح؟ الاختبار ده بيقيس مستواك الحقيقي وينقلك عليه.', 'Not sure you are in the right place? This test measures where you really are and moves you there.');

    return (
        <div className="ls-screen p2-screen mmt-intro">
            <div className="mmt-top">
                <button type="button" className="ls-iconbtn" onClick={props.onBack} aria-label="رجوع">
                    <Icon name="back" size={16} />
                </button>
                <span className="p2-kicker">{t('اختبار', 'Test')}</span>
            </div>

            <div className="mmt-hero">
                <Mascot mood="cheer" size={132} />
                <h1 className="mmt-title">{title}</h1>
                <p className="mmt-lead">{lead}</p>
            </div>

            <div className="mmt-facts">
                <div className="mmt-fact">
                    <b>{ar(props.questions)}</b>
                    <span>{t('سؤال', 'questions')}</span>
                </div>
                <div className="mmt-fact">
                    <b>{ar(props.minutes)}</b>
                    <span>{t('دقيقة تقريبًا', 'minutes or so')}</span>
                </div>
                <div className="mmt-fact">
                    <b>٨٠٪</b>
                    <span>{t('وأنت ناجح', 'to pass')}</span>
                </div>
            </div>

            <div className="mmt-rules">
                <span>
                    <Icon name="check" size={14} />
                    {t('سؤال واحد كل مرة، وتقدر تسمع الجملة تاني', 'One question at a time, and you can replay the line')}
                </span>
                <span>
                    <Icon name="check" size={14} />
                    {props.kind === 'level'
                        ? t('لو عدّيت، الشهادة بتتضاف للمنهج على طول', 'Pass it and the certificate lands in the course right away')
                        : t('آخر الاختبار بيقولك مستواك، والخطة تبدأ منه', 'The end tells you your level, and the plan starts there')}
                </span>
                <span>
                    <Icon name="check" size={14} />
                    {t('مفيش خسارة: تقدر تعيده في أي وقت', 'Nothing to lose: you can retake it any time')}
                </span>
            </div>

            <button type="button" className="p2-cta mmt-cta" onClick={props.onStart}>
                {t('يلا نبدأ', "Let's start")}
            </button>
            <button type="button" className="p2-link" onClick={props.onBack}>
                {t('مش دلوقتي', 'Not now')}
            </button>
        </div>
    );
}

/** The score, drawn as a ring the same weight as the goal ring on the home. */
export function ScoreRing(props: { pct: number; size?: number; pass: boolean }) {
    const size = props.size || 132;
    const r = size / 2 - 9;
    const c = 2 * Math.PI * r;
    const pct = Math.max(0, Math.min(1, props.pct));
    return (
        <span className="mmt-score" style={{ width: size, height: size }}>
            <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
                <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--mm-ring-bg)" strokeWidth={10} fill="none" />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    stroke={props.pass ? 'var(--mm-teal)' : 'var(--mm-terra)'}
                    strokeWidth={10}
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={`${c * pct} ${c}`}
                />
            </svg>
            <span className="mmt-score-num">{ar(Math.round(props.pct * 100))}٪</span>
        </span>
    );
}

/** The end of a test, shared by the real run and the design harness so a frame
 *  of it is a frame of the shipped screen, not a mock-up. */
export function TestResult(props: {
    kind: TestKind | 'lesson' | 'unit';
    correct: number;
    answered: number;
    pass: boolean;
    level?: string;
    placed?: string;
    onDone: () => void;
    onRetry?: () => void;
}) {
    const pct = props.answered > 0 ? props.correct / props.answered : 0;
    const isTest = props.kind === 'level' || props.kind === 'placement';
    const pass = props.pass;
    return (
        <div className="ls-screen p2-screen mmt-result">
            <div className="mmt-result-top">
                <Mascot mood={pass || props.kind === 'placement' ? 'happy' : 'idle'} size={110} />
                <ScoreRing pct={pct} pass={pass || props.kind === 'placement'} />
            </div>

            <h1 className="mmt-title mmt-title-mid">
                {props.kind === 'placement'
                    ? t(`مستواك ${props.placed}`, `Your level ${props.placed}`)
                    : pass
                      ? t('نجحت', 'You passed')
                      : t('محتاج تمرين تاني', 'More practice first')}
            </h1>
            <p className="mmt-lead mmt-lead-mid">
                {t(`${ar(props.correct)} صح من ${ar(props.answered)}`, `${props.correct} right out of ${props.answered}`)}
            </p>

            {isTest ? (
                <div className="mmt-changed">
                    <span className="mmt-changed-k">{t('اللي اتغير', 'What changed')}</span>
                    <span className="mmt-changed-v">
                        {props.kind === 'placement'
                            ? t(`الخطة بقت من ${props.placed}، وأول جلسة من أول فصل هناك.`, `The plan now starts at ${props.placed}, with the first chapter there.`)
                            : pass
                              ? t(`شهادة المستوى ${props.level} اتضافت في المنهج.`, `The ${props.level} certificate is in your course now.`)
                              : t(`محتاج ٨٠٪ عشان الشهادة. اللي غلطت فيه هيرجعلك في المراجعة.`, `You need 80% for the certificate. What you missed comes back in review.`)}
                    </span>
                </div>
            ) : (
                <p className="mmt-lead mmt-lead-mid">
                    {props.kind === 'unit' && pass
                        ? t('الوحدة اتقفلت، واللي بعدها مفتوح.', 'The unit is closed, and the next one is open.')
                        : pass
                          ? t('الدرس خلص.', 'The lesson is done.')
                          : t('اللي غلطت فيه هيرجعلك في الجلسة الجاية.', 'What you missed comes back in the next session.')}
                </p>
            )}

            <button type="button" className="p2-cta mmt-cta" onClick={props.onDone}>
                {t('تمام', 'Done')}
            </button>
            {!pass && props.kind !== 'placement' && props.onRetry ? (
                <button type="button" className="p2-link" onClick={props.onRetry}>
                    {t('جرّب تاني', 'Try again')}
                </button>
            ) : null}
        </div>
    );
}
