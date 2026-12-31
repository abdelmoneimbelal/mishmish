/** First run: who we are, then straight into the real onboarding questions. */
import React from 'react';
import { Mascot } from '../mishmish';
import { t } from '../chrome';
import { Btn, Card, Screen } from '../ds/ui';

export function Welcome(props: { onStart: () => void; hasPlacement: boolean; onPlacement: () => void }) {
    return (
        <Screen>
            <div style={{ height: 24 }} />
            <Card hero>
                <div style={{ display: 'grid', placeItems: 'center', gap: 14, padding: '10px 0 4px' }}>
                    <Mascot mood="cheer" size={132} />
                    <h1 className="ds-h1" style={{ color: '#fff', textAlign: 'center', fontSize: 30 }}>
                        {t('أهلاً بيك في مشمش', 'Welcome to Mishmish')}
                    </h1>
                    <p style={{ color: '#c9d8f0', textAlign: 'center', fontSize: 15, lineHeight: 1.7, margin: 0 }}>
                        {t('إنجليزي كل يوم، في عشر دقايق. من A1 لحد C2، وبمزاج.', 'English every day, in ten minutes. A1 to C2, and with a bit of fun.')}
                    </p>
                </div>
                <div style={{ marginTop: 18 }}>
                    <Btn block onClick={props.onStart}>
                        {t('يلا نبدأ', "Let's start")}
                    </Btn>
                </div>
            </Card>
            <div style={{ height: 12 }} />
            <Card>
                <div className="ds-row" style={{ justifyContent: 'space-between' }}>
                    <div>
                        <div className="ds-h2">{t('مش متأكد من مستواك؟', 'Not sure of your level?')}</div>
                        <p className="ds-small" style={{ margin: '6px 0 0' }}>
                            {props.hasPlacement ? t('عندك نتيجة تحديد مستوى محفوظة.', 'You already have a placement result saved.') : t('اختبار قصير يقولك تبدأ منين.', 'A short test tells you where to start.')}
                        </p>
                    </div>
                    <Btn variant="ghost" onClick={props.onPlacement}>
                        {t('حدد مستواك', 'Place me')}
                    </Btn>
                </div>
            </Card>
        </Screen>
    );
}
