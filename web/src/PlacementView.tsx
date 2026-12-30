import React from 'react';
import { CEFR_ORDER } from './course';
import type { PlacementScore } from './course';
import { ar } from './numbers';
import { Icon } from './ui';
import { t } from './chrome';

/** Where the short test put him, level by level, and one way forward. */
export function PlacementView(props: { result: PlacementScore; onDone: () => void; onBack: () => void }) {
    const r = props.result;
    const rows = CEFR_ORDER.filter((level) => r.byLevel[level] && r.byLevel[level].total > 0);
    const total = rows.reduce((n, level) => n + r.byLevel[level].total, 0);
    const right = rows.reduce((n, level) => n + r.byLevel[level].correct, 0);
    // the levels below where he landed are the ones he starts past
    const passed = rows.filter((level) => CEFR_ORDER.indexOf(level) < CEFR_ORDER.indexOf(r.level));

    return (
        <div className="ls-screen p2-screen">
            <div className="p2-onb-top">
                <span className="p2-wordmark">مشمش</span>
                <button type="button" className="ls-iconbtn" onClick={props.onBack} aria-label={t('رجوع', 'Back')}>
                    <Icon name="back" size={16} />
                </button>
            </div>

            <h1 className="p2-onb-q">
                {t('مستواك', 'Your level')} <span className="p2-place-level">{r.level}</span>
            </h1>
            <p className="p2-onb-lead">
                {t(
                    `${ar(right)} من ${ar(total)} صح. الخطة هتبدأ من ${r.level}${passed.length ? '، والمستويات اللي عدّيتها هتتسجّل كإنك عدّيتها.' : '.'}`,
                    `${right} of ${total} correct. The plan starts at ${r.level}${passed.length ? ', and the levels you passed are recorded as passed.' : '.'}`
                )}
            </p>

            <div className="p2-rows">
                {rows.map((level) => {
                    const row = r.byLevel[level];
                    const isPlaced = level === r.level;
                    return (
                        <div key={level} className={`p2-row p2-place-row${isPlaced ? ' p2-place-row-on' : ''}`}>
                            <span className="p2-place-lv">{level}</span>
                            <span className="p2-place-count">
                                {t(`${ar(row.correct)} من ${ar(row.total)}`, `${row.correct} of ${row.total}`)}
                            </span>
                            <span className="p2-place-mark">
                                {isPlaced ? (
                                    <span className="p2-place-here">{t('تبدأ هنا', 'You start here')}</span>
                                ) : CEFR_ORDER.indexOf(level) < CEFR_ORDER.indexOf(r.level) ? (
                                    <Icon name="check" size={14} />
                                ) : null}
                            </span>
                        </div>
                    );
                })}
            </div>

            <button type="button" className="p2-cta" onClick={props.onDone}>
                {t('شوف الخطة', 'See the plan')}
            </button>
            <p className="p2-cta-sub">{t('تقدر تعيد الاختبار بعدين من صفحة المنهج.', 'You can retake the test later from the course page.')}</p>
        </div>
    );
}
