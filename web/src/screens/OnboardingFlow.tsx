/**
 * The onboarding journey: seven steps, each one saved as it is answered, so a
 * learner who closes the app comes back to the same place.
 * Nothing here asks anyone to claim a CEFR level: proficiency is measured later.
 */
import React, { useState } from 'react';
import { t } from '../chrome';
import { Btn, Card, Chip, Screen } from '../ds/ui';
import { Mascot } from '../mishmish';
import { ar } from '../numbers';
import type { Profile } from '../auth/api';

export type OnboardingDraft = {
    step: number;
    interfaceLanguage: 'ar' | 'en';
    learningGoals: string[];
    dailyTargetMinutes: number;
    experience: 'none' | 'school' | 'self' | 'courses' | null;
};

const STEPS = 7;

const GOALS: { key: string; ar: string; en: string }[] = [
    { key: 'work', ar: 'الشغل', en: 'Work' },
    { key: 'travel', ar: 'السفر', en: 'Travel' },
    { key: 'study', ar: 'الدراسة', en: 'Study' },
    { key: 'interviews', ar: 'الانترفيوهات', en: 'Interviews' },
    { key: 'daily', ar: 'الكلام اليومي', en: 'Everyday talk' },
    { key: 'media', ar: 'أفلام ومسلسلات', en: 'Films and series' },
];

const TARGETS = [10, 15, 20, 30];

const EXPERIENCE: { key: OnboardingDraft['experience']; ar: string; en: string }[] = [
    { key: 'none', ar: 'لسه بادئ', en: 'Just starting' },
    { key: 'school', ar: 'درست في المدرسة', en: 'Studied at school' },
    { key: 'self', ar: 'اتعلمت لوحدي', en: 'Self-taught' },
    { key: 'courses', ar: 'أخدت كورسات', en: 'Took courses' },
];

export function OnboardingFlow(props: {
    user: Profile;
    draft: OnboardingDraft;
    onDraft: (next: OnboardingDraft) => void;
    onSave: (patch: Partial<Profile>) => Promise<void>;
    onDone: () => void;
}) {
    const [step, setStep] = useState(props.draft.step || 0);
    const [busy, setBusy] = useState(false);
    const d = props.draft;

    const go = async (next: number, patch: Partial<Profile> = {}) => {
        setBusy(true);
        try {
            props.onDraft({ ...d, step: next });
            await props.onSave(patch);
            setStep(next);
        } finally {
            setBusy(false);
        }
    };

    const finish = async () => {
        setBusy(true);
        try {
            await props.onSave({ onboardingCompleted: true });
            props.onDone();
        } finally {
            setBusy(false);
        }
    };

    const bar = (
        <div className="ds-bar" style={{ marginBottom: 16 }}>
            <i style={{ width: `${((step + 1) / STEPS) * 100}%` }} />
        </div>
    );

    if (step === 0) {
        return (
            <Screen>
                {bar}
                <div style={{ display: 'grid', placeItems: 'center', gap: 12, padding: '10px 0' }}>
                    <Mascot mood="cheer" size={120} />
                    <h1 className="ds-h1" style={{ textAlign: 'center' }}>{t('أهلاً يا', 'Welcome,')} {props.user.displayName}</h1>
                    <p className="ds-body" style={{ textAlign: 'center' }}>
                        {t('سبع خطوات صغيرة وهنعرف نظبط خطتك على مزاجك.', 'Seven small steps and your plan fits you.')}
                    </p>
                </div>
                <Btn block disabled={busy} onClick={() => go(1)}>{t('يلا بينا', "Let's go")}</Btn>
            </Screen>
        );
    }

    if (step === 1) {
        return (
            <Screen>
                {bar}
                <h1 className="ds-h1">{t('تحب التطبيق يتكلم إزاي؟', 'Which language should the app speak?')}</h1>
                <div style={{ height: 12 }} />
                <div className="ds-col">
                    {[
                        { key: 'ar' as const, label: t('عربي', 'Arabic') },
                        { key: 'en' as const, label: t('English', 'English') },
                    ].map((o) => (
                        <Card key={o.key} flat={d.interfaceLanguage !== o.key}>
                            <button
                                type="button"
                                className="ds-row"
                                style={{ width: '100%', background: 'none', border: 0, font: 'inherit', color: 'inherit', justifyContent: 'space-between', cursor: 'pointer' }}
                                onClick={() => go(2, { interfaceLanguage: o.key })}
                            >
                                <span className="ds-h2" style={{ fontSize: 17 }}>{o.label}</span>
                                {d.interfaceLanguage === o.key ? <Chip tone="mint">✓</Chip> : null}
                            </button>
                        </Card>
                    ))}
                </div>
                <p className="ds-small" style={{ marginTop: 12 }}>{t('لغة التطبيق غير لغة التعلّم. الإنجليزي هو اللي بتتعلمه.', 'The interface language is separate from the language you learn.')}</p>
            </Screen>
        );
    }

    if (step === 2) {
        const toggle = (key: string) => {
            const has = d.learningGoals.includes(key);
            props.onDraft({ ...d, learningGoals: has ? d.learningGoals.filter((g) => g !== key) : [...d.learningGoals, key] });
        };
        return (
            <Screen>
                {bar}
                <h1 className="ds-h1">{t('عايز الإنجليزي لمين؟', 'What do you need English for?')}</h1>
                <p className="ds-small">{t('اختار واحد أو أكتر.', 'Pick one or more.')}</p>
                <div style={{ height: 12 }} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    {GOALS.map((g) => {
                        const on = d.learningGoals.includes(g.key);
                        return (
                            <button
                                key={g.key}
                                type="button"
                                onClick={() => toggle(g.key)}
                                className="ds-card"
                                style={{
                                    cursor: 'pointer',
                                    textAlign: 'center',
                                    padding: '14px 10px',
                                    font: 'inherit',
                                    fontWeight: 800,
                                    color: on ? 'var(--ds-accent)' : 'var(--ds-ink)',
                                    borderColor: on ? 'var(--ds-accent)' : 'var(--ds-border)',
                                    background: on ? 'var(--ds-accent-soft)' : 'var(--ds-surface)',
                                }}
                            >
                                {t(g.ar, g.en)}
                            </button>
                        );
                    })}
                </div>
                <div style={{ height: 16 }} />
                <Btn block disabled={busy || d.learningGoals.length === 0} onClick={() => go(3, { learningGoals: d.learningGoals })}>
                    {t('التالي', 'Next')}
                </Btn>
            </Screen>
        );
    }

    if (step === 3) {
        return (
            <Screen>
                {bar}
                <h1 className="ds-h1">{t('كام دقيقة في اليوم؟', 'How many minutes a day?')}</h1>
                <p className="ds-small">{t('الأحسن اللي تقدر عليه كل يوم.', 'Pick what you can keep doing every day.')}</p>
                <div style={{ height: 12 }} />
                <div className="ds-col">
                    {TARGETS.map((m) => (
                        <button
                            key={m}
                            type="button"
                            className="ds-card"
                            onClick={() => go(4, { dailyTargetMinutes: m })}
                            style={{
                                cursor: 'pointer',
                                font: 'inherit',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                borderColor: d.dailyTargetMinutes === m ? 'var(--ds-accent)' : 'var(--ds-border)',
                                background: d.dailyTargetMinutes === m ? 'var(--ds-accent-soft)' : 'var(--ds-surface)',
                            }}
                        >
                            <span className="ds-h2" style={{ fontSize: 17 }}>{ar(m)} {t('دقيقة', 'minutes')}</span>
                            <span className="ds-small">{m === 10 ? t('خفيف', 'Light') : m === 30 ? t('جاد', 'Serious') : ''}</span>
                        </button>
                    ))}
                </div>
            </Screen>
        );
    }

    if (step === 4) {
        return (
            <Screen>
                {bar}
                <h1 className="ds-h1">{t('اتعلمت إنجليزي قبل كده؟', 'Have you studied English before?')}</h1>
                <p className="ds-small">{t('ده بيساعدنا نظبط البداية، مش بيحدد مستواك.', 'This shapes the start. It does not decide your level.')}</p>
                <div style={{ height: 12 }} />
                <div className="ds-col">
                    {EXPERIENCE.map((e) => (
                        <button
                            key={String(e.key)}
                            type="button"
                            className="ds-card"
                            onClick={() => { props.onDraft({ ...d, experience: e.key }); setStep(5); }}
                            style={{ cursor: 'pointer', font: 'inherit', textAlign: 'start' }}
                        >
                            <span className="ds-h2" style={{ fontSize: 16 }}>{t(e.ar, e.en)}</span>
                        </button>
                    ))}
                </div>
            </Screen>
        );
    }

    if (step === 5) {
        return (
            <Screen>
                {bar}
                <h1 className="ds-h1">{t('اختبار تحديد المستوى', 'The placement test')}</h1>
                <Card>
                    <p className="ds-body">
                        {t('بعد كده فيه اختبار قصير، ١٨ سؤال، بيقيس مستواك الحقيقي وينقلك للمستوى اللي يطلعله. مش هتختار مستواك بنفسك.', 'Next there is a short test, 18 questions, that measures where you really are and moves you there. You do not pick your own level.')}
                    </p>
                    <p className="ds-small" style={{ marginTop: 10 }}>
                        {t('تقدر تعمله بعدين من شاشة المسار.', 'You can also do it later from the path screen.')}
                    </p>
                </Card>
                <div style={{ height: 14 }} />
                <Btn block disabled={busy} onClick={() => go(6)}>{t('فهمت', 'Got it')}</Btn>
            </Screen>
        );
    }

    return (
        <Screen>
            {bar}
            <div style={{ display: 'grid', placeItems: 'center', gap: 12, padding: '16px 0' }}>
                <Mascot mood="happy" size={120} />
                <h1 className="ds-h1" style={{ textAlign: 'center' }}>{t('خلصنا التظبيط', 'All set')}</h1>
                <p className="ds-body" style={{ textAlign: 'center' }}>
                    {t('خطتك جاهزة: ', 'Your plan: ')} {ar(d.dailyTargetMinutes)} {t('دقيقة كل يوم', 'minutes a day')}
                </p>
            </div>
            <Btn block disabled={busy} onClick={finish}>{t('افتح مشمش', 'Open Mishmish')}</Btn>
        </Screen>
    );
}
