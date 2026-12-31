/** AI Tutor entry — a real screen with an honest label: nothing here talks to a model yet. */
import React from 'react';
import { Mascot } from '../mishmish';
import { t } from '../chrome';
import { ar } from '../numbers';
import { Btn, Card, Chip, Screen, Soon } from '../ds/ui';

export function TutorScreen() {
    const will: string[] = [
        t('محادثة صوتية بالعربي والإنجليزي', 'Voice conversation in Arabic and English'),
        t('تصحيح النطق كلمة كلمة', 'Pronunciation feedback word by word'),
        t('تصحيح كتابتك وتفسير الغلط', 'Writing feedback that explains the mistake'),
    ];
    return (
        <Screen>
            <Card hero>
                <div className="ds-row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div className="ds-grow">
                        <div className="ds-row" style={{ gap: 8 }}>
                            <span style={{ fontSize: 13, color: '#9fb4d6', fontWeight: 700 }}>{t('المدرّس الذكي', 'AI Tutor')}</span>
                            <span className="ds-soon" style={{ background: 'rgba(53,224,176,.16)', color: '#35e0b0' }}>
                                {t('قريب', 'Soon')}
                            </span>
                        </div>
                        <h1 className="ds-h1" style={{ color: '#fff', marginTop: 6 }}>
                            {t('اتكلم مع مشمش', 'Talk to Mishmish')}
                        </h1>
                        <p style={{ color: '#c9d8f0', margin: '8px 0 0', fontSize: 14, lineHeight: 1.6 }}>
                            {t('ده هيكون مدرّسك الخاص. لسه مش متاح في النسخة دي.', 'This will be your own tutor. It is not available in this build yet.')}
                        </p>
                    </div>
                    <Mascot mood="idle" size={84} />
                </div>
            </Card>

            <div style={{ height: 12 }} />
            <Card>
                <div className="ds-kicker">{t('هيعمل إيه', 'What it will do')}</div>
                <div className="ds-col" style={{ marginTop: 12 }}>
                    {will.map((w) => (
                        <div key={w} className="ds-row" style={{ gap: 10 }}>
                            <span style={{ width: 22, height: 22, borderRadius: 999, background: 'var(--ds-mint-soft)', color: 'var(--ds-mint)', display: 'grid', placeItems: 'center', flex: '0 0 auto' }}>
                                <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                                    <path d="M5 13l4 4 10-10" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                            </span>
                            <span className="ds-body" style={{ fontSize: 14 }}>
                                {w}
                            </span>
                        </div>
                    ))}
                </div>
            </Card>

            <div style={{ height: 12 }} />
            <Card flat>
                <div className="ds-row" style={{ justifyContent: 'space-between' }}>
                    <span className="ds-small">{t('مش متاح لحد ما يتبني', 'Not available until it is built')}</span>
                    <Btn disabled>{t('ابدأ محادثة', 'Start a chat')}</Btn>
                </div>
                <p className="ds-small" style={{ marginTop: 10 }}>
                    {t('الزر ده مقفول عن قصد: مفيش أي اتصال بموديل في النسخة الحالية.', 'This button is disabled on purpose: this build makes no model calls.')}
                </p>
            </Card>
        </Screen>
    );
}
