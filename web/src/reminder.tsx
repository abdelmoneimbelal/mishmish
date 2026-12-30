import React, { useEffect, useState } from 'react';
import { t } from './chrome';
import { ar } from './numbers';
import { Icon } from './ui';

/** The daily reminder: a real Android alarm that fires with the app closed.
 *  The page never pretends: the row shows what the shell reports as armed. */
type Shell = {
    setDaily?: (hour: number, minute: number, title: string, body: string) => void;
    clear?: () => void;
    status?: () => string;
};

function shell(): Shell | null {
    const s = (window as unknown as { AndroidReminder?: Shell }).AndroidReminder;
    return s && s.setDaily ? s : null;
}

type Armed = { enabled: boolean; hour: number; minute: number; exact: boolean; notifications: boolean };

function readArmed(): Armed {
    const s = shell();
    if (s && s.status) {
        try {
            const v = JSON.parse(s.status()) as Armed;
            return {
                enabled: Boolean(v.enabled),
                hour: v.hour ?? 19,
                minute: v.minute ?? 0,
                exact: v.exact !== false,
                notifications: v.notifications !== false,
            };
        } catch {
            /* fall through */
        }
    }
    return { enabled: false, hour: 19, minute: 0, exact: true, notifications: true };
}

function hhmm(hour: number, minute: number): string {
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function ReminderRow() {
    const [armed, setArmed] = useState<Armed>(() => readArmed());
    const supported = Boolean(shell());

    useEffect(() => {
        setArmed(readArmed());
    }, []);

    function apply(next: Armed) {
        const s = shell();
        if (!s) return;
        if (next.enabled && s.setDaily) {
            s.setDaily(
                next.hour,
                next.minute,
                t('جلسة النهاردة', "Today's session"),
                t('دقيقتين إنجليزي وخلاص. افتح مشمش وابدأ الجلسة.', 'A couple of minutes of English. Open Mishmish and start.')
            );
        } else if (s.clear) {
            s.clear();
        }
        setArmed(readArmed());
    }

    return (
        <div className="p2-sec">
            <div className="p2-sec-head">
                <h2 className="p2-sec-title">{t('تذكير يومي', 'Daily reminder')}</h2>
                <span className="p2-sec-meta">
                    {!armed.enabled
                        ? t('مقفول', 'off')
                        : armed.notifications
                          ? t(`مضبوط ${ar(hhmm(armed.hour, armed.minute))}`, `set for ${hhmm(armed.hour, armed.minute)}`)
                          : t('الإشعارات مقفولة', 'notifications off')}
                </span>
            </div>
            <button
                type="button"
                className="p2-row"
                onClick={() => apply({ ...armed, enabled: !armed.enabled })}
                disabled={!supported}
            >
                <span className="p2-rem-body">
                    <span className="p2-rem-t">{t('نبّهني كل يوم', 'Remind me every day')}</span>
                    <span className="p2-rem-m">
                        {!supported
                            ? t('التذكير بيشتغل جوه التطبيق بس', 'The reminder works inside the app only')
                            : armed.enabled && !armed.notifications
                              ? t('التنبيه مضبوط، بس إشعارات مشمش مقفولة من إعدادات الموبايل، فمش هيوصلك.', 'The alarm is set, but Mishmish notifications are off in the phone settings, so nothing will reach you.')
                              : t('إشعار من التطبيق حتى لو مقفول', 'A notification from the app, even when it is closed')}
                    </span>
                </span>
                <span className="p2-row-go">{armed.enabled ? <Icon name="check" size={16} /> : null}</span>
            </button>
            {armed.enabled && supported ? (
                <label className="p2-row">
                    <span className="p2-rem-body">
                        <span className="p2-rem-t">{t('الوقت', 'Time')}</span>
                    </span>
                    <input
                        type="time"
                        className="p2-time"
                        value={hhmm(armed.hour, armed.minute)}
                        onChange={(e) => {
                            const [h, m] = e.target.value.split(':').map((x) => Number(x));
                            apply({ enabled: true, hour: h || 0, minute: m || 0, exact: armed.exact });
                        }}
                    />
                </label>
            ) : null}
            {armed.enabled && supported && !armed.notifications ? (
                <p className="p2-plan-note">
                    {t('من إعدادات الموبايل: التطبيقات ← مشمش ← الإشعارات ← سماح.', 'On the phone: Settings, Apps, Mishmish, Notifications, Allow.')}
                </p>
            ) : null}
            {armed.enabled && !armed.exact ? (
                <p className="p2-plan-note">
                    {t('الموبايل مش سامح بإشعارات مضبوطة بالدقيقة، فهي ممكن تتأخر شوية.', 'The phone does not allow exact alarms, so the notification may arrive a little late.')}
                </p>
            ) : null}
        </div>
    );
}
