/** Settings: the switches that decide how Mishmish looks, speaks, reminds and paces.
 *  Each section is a real control — nothing here saves without taking effect. */
import React, { useState } from 'react';
import { Icon, PageBar } from './ui';
import { ar, count } from './numbers';
import { appVersion, clearLang, hasSavedLang, saveLang, t, useLang } from './chrome';
import { isDark, loadTheme, saveTheme } from './theme';
import { PURPOSES, TIMES } from './content';
import { loadAudio, saveAudio, useAudio } from './audio';
import type { AudioPrefs, Rate } from './audio';
import type { Purpose } from './content';
import type { Theme } from './theme';
import { ReminderRow } from './reminder';
import { backupAvailable, backupLine, saveBackup } from './backup';
import type { BackupResult } from './backup';
import { levelItemCount } from './chapters';
import { plural } from './numbers';
import type { Cefr } from './course';

function Seg(props: { options: { key: string; label: string }[]; value: string; onPick: (key: string) => void }) {
    return (
        <div className="p2-seg-row">
            {props.options.map((o) => (
                <button
                    key={o.key}
                    type="button"
                    className={`p2-seg-chip${props.value === o.key ? ' p2-seg-chip-on' : ''}`}
                    onClick={() => props.onPick(o.key)}
                >
                    {o.label}
                </button>
            ))}
        </div>
    );
}

export function SettingsView(props: {
    minutes: number;
    purpose: Purpose;
    time: string;
    onGoal: (goal: { purpose: Purpose; time: string }) => void;
    level: Cefr;
    onMinutes: (minutes: number) => void;
    onCourse: () => void;
    onResetLevel?: (level: Cefr) => void;
    onBack: () => void;
    onSignOut?: () => void;
}) {
    useLang();
    const [theme, setTheme] = useState<Theme>(() => loadTheme());
    const audio = useAudio();
    const [lang, setLang] = useState<string>(() => (hasSavedLang() ? (document.documentElement.lang === 'en' ? 'en' : 'ar') : 'device'));
    const [confirmLevel, setConfirmLevel] = useState<Cefr | null>(null);
    const [backupState, setBackupState] = useState<BackupResult | null>(null);
    const [busy, setBusy] = useState(false);

    const dark = isDark(theme);

    return (
        <div className="ls-screen p2-screen">
            <PageBar onBack={props.onBack} kicker={t('مشمش', 'Mishmish')} title={t('الإعدادات', 'Settings')} />

            <div className="p2-sec">
                <div className="p2-sec-head">
                    <h2 className="p2-sec-title">{t('اللغة', 'Language')}</h2>
                    <span className="p2-sec-meta">{t('لغة التطبيق', "the app's language")}</span>
                </div>
                <Seg
                    value={lang}
                    options={[
                        { key: 'device', label: t('جهازك', 'Your phone') },
                        { key: 'ar', label: 'العربية' },
                        { key: 'en', label: 'English' },
                    ]}
                    onPick={(key) => {
                        setLang(key);
                        if (key === 'device') {
                            clearLang();
                        } else {
                            saveLang(key === 'en' ? 'en' : 'ar');
                        }
                    }}
                />
                <p className="p2-plan-note">
                    {lang === 'device'
                        ? t('مشمش بيمشي على لغة الموبايل. لو الموبايل بلغة تانية غير العربي والإنجليزي، بيفتح بالعربي.', 'Mishmish follows the phone. If the phone is in a language other than Arabic or English, it opens in Arabic.')
                        : t('الاختيار ده بيفضل زي ما هو حتى لو لغة الموبايل اتغيرت.', 'This choice stays even if the phone language changes.')}
                </p>
            </div>

            <div className="p2-sec">
                <div className="p2-sec-head">
                    <h2 className="p2-sec-title">{t('المظهر', 'Appearance')}</h2>
                    <span className="p2-sec-meta">{dark ? t('غامق', 'dark') : t('فاتح', 'light')}</span>
                </div>
                <Seg
                    value={theme}
                    options={[
                        { key: 'system', label: t('جهازك', 'Your phone') },
                        { key: 'light', label: t('فاتح', 'Light') },
                        { key: 'dark', label: t('غامق', 'Dark') },
                    ]}
                    onPick={(key) => {
                        const next = key as Theme;
                        setTheme(next);
                        saveTheme(next);
                    }}
                />
            </div>

            <div className="p2-sec">
                <div className="p2-sec-head">
                    <h2 className="p2-sec-title">{t('الصوت', 'Sound')}</h2>
                    <span className="p2-sec-meta">{audio.sound ? t('شغّال', 'on') : t('مقفول', 'off')}</span>
                </div>
                <Seg
                    value={audio.sound ? 'on' : 'off'}
                    options={[
                        { key: 'on', label: t('الصوت شغّال', 'Sound on') },
                        { key: 'off', label: t('الصوت مقفول', 'Sound off') },
                    ]}
                    onPick={(key) => saveAudio({ ...audio, sound: key === 'on' })}
                />
                <div className="p2-sec-head" style={{ marginTop: 14 }}>
                    <h2 className="p2-sec-title">{t('سرعة الكلام', 'Speaking speed')}</h2>
                </div>
                <Seg
                    value={audio.rate}
                    options={[
                        { key: 'normal', label: t('عادي', 'Normal') },
                        { key: 'slower', label: t('أبطأ', 'Slower') },
                        { key: 'faster', label: t('أسرع', 'Faster') },
                    ]}
                    onPick={(key) => saveAudio({ ...audio, rate: key as Rate })}
                />
                <div className="p2-sec-head" style={{ marginTop: 14 }}>
                    <h2 className="p2-sec-title">{t('يقرأ لوحده', 'Reads it for you')}</h2>
                </div>
                <Seg
                    value={audio.auto ? 'on' : 'off'}
                    options={[
                        { key: 'on', label: t('يقرأ أول ما تظهر', 'Reads as it appears') },
                        { key: 'off', label: t('لما أضغط بس', 'Only when I tap') },
                    ]}
                    onPick={(key) => saveAudio({ ...audio, auto: key === 'on' })}
                />
                <p className="p2-plan-note">{t('إقفال الصوت بيمنع القراءة التلقائية بس، وزرار السماع بيفضل يشتغل لما تدوسه.', 'Sound off stops the automatic reading only. The speaker buttons still play when you tap them.')}</p>
            </div>

            <ReminderRow />

            <div className="p2-sec">
                <div className="p2-sec-head">
                    <h2 className="p2-sec-title">{t('جلسة اليوم', "Today's session")}</h2>
                    <span className="p2-sec-meta">{t(`دلوقتي ${ar(props.minutes)} دقايق`, `${props.minutes} minutes now`)}</span>
                </div>
                <Seg
                    value={String(props.minutes)}
                    options={[
                        { key: '5', label: t('٥ دقايق', '5 min') },
                        { key: '10', label: t('١٠ دقايق', '10 min') },
                        { key: '15', label: t('١٥ دقيقة', '15 min') },
                    ]}
                    onPick={(key) => props.onMinutes(Number(key))}
                />
                <p className="p2-plan-note">{t('الجلسة بتطول أو تقصر على حسب الوقت ده، والمراجعة بتفضل زي ما هي.', 'The session grows or shrinks with this; the review stays the same.')}</p>
            </div>

            <div className="p2-sec">
                <div className="p2-sec-head">
                    <h2 className="p2-sec-title">{t('هدف التعلّم', 'Learning goal')}</h2>
                    <span className="p2-sec-meta">{t('بيرتّب المواضيع', 'sets the topics')}</span>
                </div>
                <Seg
                    value={props.purpose}
                    options={PURPOSES.map((p) => ({ key: p.value, label: t(p.label, p.labelEn) }))}
                    onPick={(key) => props.onGoal({ purpose: key as Purpose, time: props.time })}
                />
                <div className="p2-sec-head" style={{ marginTop: 14 }}>
                    <h2 className="p2-sec-title">{t('وقت الجلسة', 'Session time')}</h2>
                    <span className="p2-sec-meta">{t('إمتى بتحب تذاكر', 'when you like to study')}</span>
                </div>
                <Seg
                    value={props.time}
                    options={TIMES.map((x) => ({ key: x.value, label: t(x.label, x.value === 'morning' ? 'Morning' : x.value === 'afternoon' ? 'Afternoon' : 'Evening') }))}
                    onPick={(key) => props.onGoal({ purpose: props.purpose, time: key })}
                />
                <p className="p2-plan-note">{t('الهدف بيغيّر ترتيب المواضيع في المنهج، ووقت الجلسة بيغيّر تذكير اليوم.', 'The goal reorders the topics in the course, and the session time sets the daily reminder.')}</p>
            </div>

            <div className="p2-sec">
                <div className="p2-sec-head">
                    <h2 className="p2-sec-title">{t('تقدّمي', 'My progress')}</h2>
                </div>
                <div className="p2-rows">
                    <button type="button" className="p2-row" onClick={props.onCourse}>
                        {t('افتح المنهج', 'Open the course')}
                        <span className="p2-row-go">
                            <Icon name="chevron" size={16} />
                        </span>
                    </button>
                    <button
                        type="button"
                        className="p2-row"
                        disabled={busy || !backupAvailable()}
                        onClick={() => {
                            setBusy(true);
                            saveBackup()
                                .then(setBackupState)
                                .catch(() => setBackupState({ ok: false, reason: 'write' }))
                                .finally(() => setBusy(false));
                        }}
                    >
                        {t('نقل تقدّمي', 'Move my progress')}
                        <span className="p2-row-go">
                            <Icon name="chevron" size={16} />
                        </span>
                    </button>
                    {props.onResetLevel ? (
                        confirmLevel ? (
                            <button
                                type="button"
                                className="p2-row p2-row-danger"
                                onClick={() => {
                                    props.onResetLevel?.(confirmLevel);
                                    setConfirmLevel(null);
                                }}
                            >
                                {t(
                                    `أكّد: ${count(levelItemCount(confirmLevel), 'عنصر واحد', 'عنصرين', 'عناصر', 'عنصر')} في ${confirmLevel} هيرجع من الأول`,
                                    `Confirm: ${plural(levelItemCount(confirmLevel), 'item', 'items')} in ${confirmLevel} will start over`
                                )}
                            </button>
                        ) : (
                            <button type="button" className="p2-row p2-row-danger" onClick={() => setConfirmLevel(props.level)}>
                                {t(`ابدأ ${props.level} من الأول`, `Start ${props.level} over`)}
                                <span className="p2-row-go">
                                    <Icon name="chevron" size={16} />
                                </span>
                            </button>
                        )
                    ) : null}
                </div>
                {backupState ? <p className="p2-plan-note">{backupLine(backupState)}</p> : null}
            </div>

            <div className="p2-sec">
                <div className="p2-sec-head">
                    <h2 className="p2-sec-title">{t('عن مشمش', 'About Mishmish')}</h2>
                </div>
                <p className="p2-plan-note">
                    {t('منهج من A1 لـ C2، جلسة واحدة كل يوم، وشرح بالعربي المصري.', 'A course from A1 to C2, one session a day, explained in Egyptian Arabic.')}
                </p>
                <p className="p2-plan-note" style={{ marginTop: 6 }}>{t(`الإصدار ${appVersion()}`, `Version ${appVersion()}`)}</p>
            </div>

            {props.onSignOut ? (
                <div className="p2-sec">
                    <div className="p2-sec-head">
                        <h2 className="p2-sec-title">{t('الحساب', 'Account')}</h2>
                    </div>
                    <button type="button" className="p2-row" onClick={props.onSignOut}>
                        {t('تسجيل الخروج', 'Sign out')}
                        <span className="p2-row-go">
                            <Icon name="chevron" size={16} />
                        </span>
                    </button>
                    <p className="p2-plan-note">{t('الخروج بيقفل الجلسة على السيرفر كمان، مش على الموبايل بس.', 'Signing out ends the session on the server too, not only on the phone.')}</p>
                </div>
            ) : null}
        </div>
    );
}
