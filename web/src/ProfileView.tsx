import React, { useMemo, useState } from 'react';
import { dayKey, knownSentences, learnedWords } from './engine';
import type { Profile, Srs, Stats } from './engine';
import { Icon, PageBar } from './ui';
import { t } from './chrome';
import { plural } from './numbers';
import { ar, count } from './numbers';
import { CEFR, currentLevel, levelProgress, placedPast } from './course';
import type { CourseState, Cefr } from './course';
import { levelItemCount } from './chapters';
import { backupAvailable, backupLine, saveBackup } from './backup';
import type { BackupResult } from './backup';

const DOW = ['حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت'];
const DOW_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Five weeks of real days, ending today. A calendar, not a row of empty boxes. */
function calendar(stats: Stats, today: string) {
    const cells: { key: string; done: boolean; isToday: boolean }[] = [];
    const end = new Date(`${today}T12:00:00`);
    for (let i = 34; i >= 0; i--) {
        const d = new Date(end);
        d.setDate(d.getDate() - i);
        const key = `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;
        cells.push({ key, done: Boolean(stats.days[key]), isToday: key === today });
    }
    const startDow = new Date(`${cells[0].key}T12:00:00`).getDay();
    const labels = Array.from({ length: 7 }, (_, i) => DOW[(startDow + i) % 7]);
    const labelsEn = Array.from({ length: 7 }, (_, i) => DOW_EN[(startDow + i) % 7]);
    return { cells, labels, labelsEn };
}

function longestStreak(days: Record<string, unknown>): number {
    const keys = Object.keys(days).sort();
    let best = 0;
    let run = 0;
    let prev: Date | null = null;
    for (const k of keys) {
        const d = new Date(`${k}T12:00:00`);
        if (prev && Math.round((d.getTime() - prev.getTime()) / 86400000) === 1) run += 1;
        else run = 1;
        best = Math.max(best, run);
        prev = d;
    }
    return best;
}

export function ProfileView(props: {
    profile: Profile;
    srs: Srs;
    stats: Stats;
    course: CourseState;
    onCourse: () => void;
    onBack: () => void;
    onResetLevel?: (level: Cefr) => void;
}) {
    const [confirmLevel, setConfirmLevel] = useState<Cefr | null>(null);
    const [backupState, setBackupState] = useState<BackupResult | null>(null);
    const [busy, setBusy] = useState(false);

    const today = dayKey();
    const here = currentLevel(props.course);
    const hereProgress = levelProgress(props.course, here);
    const pct = hereProgress.total ? hereProgress.done / hereProgress.total : 0;
    const words = learnedWords(props.srs);
    const sentences = knownSentences(props.srs);
    const dueToday = Object.keys(props.srs).filter((id) => props.srs[id].due <= today).length;
    const finishedChapters = CEFR.reduce((n, l) => n + levelProgress(props.course, l.key).done, 0);
    const { cells, labels, labelsEn } = useMemo(() => calendar(props.stats, today), [props.stats, today]);
    const best = useMemo(() => longestStreak(props.stats.days), [props.stats.days]);
    const levelRow = CEFR.find((l) => l.key === here);
    const levelName = (levelRow?.label || here).split('·')[1]?.trim() || '';
    const levelNameEn = (levelRow?.labelEn || here).split('·')[1]?.trim() || '';

    return (
        <div className="ls-screen p2-screen">
            <PageBar
                onBack={props.onBack}
                kicker={t('تقدّمك', 'Your progress')}
                title={t(`المستوى ${here} · ${levelName}`, `Level ${here} · ${levelNameEn}`)}
            />

            <div className="p2-sec" style={{ marginTop: 24 }}>
                <div className="p2-cal-head">
                    {props.stats.streak > 0 ? (
                        <span className="p2-cal-big">
                            {ar(props.stats.streak)}
                            <span>{t('يوم متواصل', 'day streak')}</span>
                        </span>
                    ) : (
                        <p className="p2-plan-note" style={{ margin: 0 }}>{t('مبدأتش لسه', 'No streak yet')}</p>
                    )}
                    <span className="p2-sec-meta">{best > 0 ? t(`أطول سلسلة ${ar(best)} يوم`, `longest streak ${best} days`) : t('أول جلسة تبدأ السلسلة', 'the first session starts the streak')}</span>
                </div>
                <div className="p2-cal">
                    {labels.map((l, i) => (
                        <span key={l} className="p2-cal-dow">
                            {t(l, labelsEn[i])}
                        </span>
                    ))}
                    {cells.map((c) => (
                        <span
                            key={c.key}
                            className={`p2-cal-cell${c.done ? ' p2-cal-on' : ''}${c.isToday ? ' p2-cal-today' : ''}`}
                        >
                            <Icon name="check" size={11} />
                        </span>
                    ))}
                </div>
                <div className="p2-cal-key">
                    <span>
                        <i style={{ background: 'var(--ink)' }} />
                        {t('يوم فيه جلسة', 'a day with a session')}
                    </span>
                    <span>
                        <i style={{ background: 'var(--clay)', borderRadius: '50%' }} />
                        {t('النهاردة', 'today')}
                    </span>
                </div>
            </div>

            {finishedChapters + words + sentences === 0 ? (
                <p className="p2-plan-note" style={{ marginTop: 4 }}>{t('لسه في البداية، أول جلسة بتحرّك الأرقام دي.', 'Still at the start; the first session moves these numbers.')}</p>
            ) : (
                <div className="p2-res-stats">
                    {finishedChapters > 0 ? (
                        <div className="p2-res-stat">
                            <span className="p2-res-num">{ar(finishedChapters)}</span>
                            <span className="p2-res-lbl">{t('فصل خلصته', 'chapters done')}</span>
                        </div>
                    ) : null}
                    {words > 0 ? (
                        <div className="p2-res-stat">
                            <span className="p2-res-num">{ar(words)}</span>
                            <span className="p2-res-lbl">{t('كلمة عرفتها', 'words learned')}</span>
                        </div>
                    ) : null}
                    {sentences > 0 ? (
                        <div className="p2-res-stat">
                            <span className="p2-res-num">{ar(sentences)}</span>
                            <span className="p2-res-lbl">{t('جملة تقولها', 'sentences you can say')}</span>
                        </div>
                    ) : null}
                </div>
            )}

            <div className="p2-sess-foot" style={{ marginTop: 26 }}>
                <button type="button" className="p2-cta" style={{ marginTop: 0 }} onClick={props.onCourse}>
                    {t('كمّل النهاردة', 'Continue today')}
                </button>
                <span className="p2-cta-sub">{t(`جلسة ${ar(props.profile.minutes || 10)} دقايق · كلمة جديدة ومراجعة`, `a ${props.profile.minutes || 10} minute session · a new word and review`)}</span>
            </div>

            <div className="p2-sec">
                <div className="p2-sec-head">
                    <h2 className="p2-sec-title">{t('مكانك في المنهج', 'Where you are in the course')}</h2>
                    <span className="p2-sec-meta">{t(`${ar(hereProgress.done)} من ${ar(hereProgress.total)} في ${here}`, `${hereProgress.done} of ${hereProgress.total} in ${here}`)}</span>
                </div>
                <div className="p2-lvls">
                    {CEFR.map((level) => {
                        const p = levelProgress(props.course, level.key);
                        const ratio = p.total ? p.done / p.total : 0;
                        const isNow = level.key === here;
                        const done = p.total > 0 && p.done >= p.total;
                        const past = placedPast(props.course, level.key);
                        const state = done ? 'done' : isNow ? 'now' : past ? 'past' : p.done > 0 ? 'now' : 'lock';
                        return (
                            <div key={level.key} className={`p2-lvl${isNow ? ' p2-lvl-now' : ''}`}>
                                <div className="p2-lvl-top">
                                    <span className="p2-lvl-key">{level.key}</span>
                                    <span className={`p2-chip p2-chip-${state === 'lock' ? 'lock' : 'done'}`}>
                                        {state === 'done' ? t('خلصت', 'done') : state === 'now' ? t('شغّال عليه', 'in progress') : state === 'past' ? t('عدّيت من هنا', 'placed past this') : t('بعد كده', 'later')}
                                    </span>
                                </div>
                                <div className="p2-lvl-name">{t(level.label.split('·')[1]?.trim() || level.label, level.labelEn.split('·')[1]?.trim() || level.labelEn)}</div>
                                <div className="p2-bar">
                                    <div className="p2-bar-fill" style={{ width: `${Math.round(ratio * 100)}%` }} />
                                </div>
                                <div className="p2-lvl-count">
                                    {state === 'lock' ? t('لسه ماوصلتش', 'not there yet') : t(`${ar(p.done)} من ${ar(p.total)} فصل`, `${p.done} of ${p.total} chapters`)}
                                </div>
                            </div>
                        );
                    })}
                </div>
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
                            {t(`أكّد: ${count(levelItemCount(confirmLevel), 'عنصر واحد', 'عنصرين', 'عناصر', 'عنصر')} في ${confirmLevel} هيرجع من الأول`, `Confirm: ${plural(levelItemCount(confirmLevel), 'item', 'items')} in ${confirmLevel} will start over`)}
                        </button>
                    ) : (
                        <button type="button" className="p2-row p2-row-danger" onClick={() => setConfirmLevel(here)}>
                            {t(`ابدأ ${here} من الأول`, `Start ${here} over`)}
                            <span className="p2-row-go">
                                <Icon name="chevron" size={16} />
                            </span>
                        </button>
                    )
                ) : null}
            </div>

            {backupState ? (
                <p className="p2-plan-note">{backupLine(backupState)}</p>
            ) : null}
        </div>
    );
}
