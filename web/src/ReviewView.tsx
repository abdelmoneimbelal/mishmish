/** Review: what is actually due today, named one by one, and one way to start.
 *  This is a real list from the spaced-repetition store, not a promise about it. */
import React, { useState } from 'react';
import { PageBar } from './ui';
import { sentenceById, wordById, SCENARIOS } from './content';
import { dayKey } from './engine';
import type { Srs, Stats } from './engine';
import { ar, count } from './numbers';
import { dateLabel, t } from './chrome';
import { MatchGame } from './MatchGame';

export function dueToday(srs: Srs, today: string): string[] {
    return Object.keys(srs)
        .filter((id) => (sentenceById.has(id) || wordById.has(id)) && srs[id].due <= today)
        .sort((a, b) => (srs[a].due < srs[b].due ? -1 : srs[a].due > srs[b].due ? 1 : srs[a].b - srs[b].b));
}

export function ReviewView(props: { srs: Srs; stats: Stats; onStart: () => void }) {
    const today = dayKey();
    // ?match=1 opens the game straight away, so a screenshot can prove it.
    const [playing, setPlaying] = useState(() => {
        try {
            return new URLSearchParams(window.location.search).get('match') === '1';
        } catch {
            return false;
        }
    });
    const due = dueToday(props.srs, today);
    const words = due.filter((id) => wordById.has(id));
    const sentences = due.filter((id) => sentenceById.has(id));
    const next = Object.keys(props.srs)
        .map((id) => props.srs[id].due)
        .filter((d) => d > today)
        .sort()[0];

    return (
        <div className="ls-screen p2-screen">
            <PageBar kicker={t('مراجعة', 'Review')} title={t('اللي مستحق النهاردة', 'Due today')} />

            {playing ? (
                <MatchGame ids={words} onDone={() => setPlaying(false)} />
            ) : words.length >= 2 ? (
                <button type="button" className="mm-match-open" onClick={() => setPlaying(true)}>
                    <span className="mm-match-open-t">{t('لعبة التوصيل', 'Matching game')}</span>
                    <span className="mm-match-open-m">{t('وصّل خمس كلمات بمعانيها، وكل توصيل صح بيكسبك نقاط.', 'Match five words to their meanings; every right pair earns points.')}</span>
                </button>
            ) : null}

            {due.length === 0 ? (
                <div className="p2-sec">
                    <p className="p2-plan-note" style={{ marginTop: 0 }}>
                        {next
                            ? t(`مفيش حاجة مستحقة النهاردة. أقرب مراجعة ${dateLabel(next)}.`, `Nothing is due today. The next review is ${dateLabel(next)}.`)
                            : t('مفيش حاجة مستحقة النهاردة. أول جلسة تبدأ المراجعة.', 'Nothing is due today. The first session starts the review.')}
                    </p>
                </div>
            ) : (
                <>
                    <div className="p2-sec">
                        <div className="p2-sec-head">
                            <h2 className="p2-sec-title">{t('مستحق النهاردة', 'Due today')}</h2>
                            <span className="p2-sec-meta">
                                {t(
                                    `${count(words.length, 'كلمة واحدة', 'كلمتين', 'كلمات', 'كلمة')} و${count(sentences.length, 'جملة واحدة', 'جملتين', 'جمل', 'جملة')}`,
                                    `${words.length} word${words.length === 1 ? '' : 's'} and ${sentences.length} sentence${sentences.length === 1 ? '' : 's'}`
                                )}
                            </span>
                        </div>
                        <div className="p2-rows">
                            {due.slice(0, 12).map((id) => {
                                const w = wordById.get(id);
                                const s = sentenceById.get(id);
                                const sc = w ? w.sc : s ? s.sc : null;
                                return (
                                    <div key={id} className="p2-row" style={{ cursor: 'default' }}>
                                        <span className="p2-rem-body">
                                            <span className="p2-rem-t" style={{ direction: 'ltr', textAlign: 'start' }}>
                                                {w ? w.w : s ? s.en : id}
                                            </span>
                                            <span className="p2-rem-m">
                                                {w ? w.ar : s ? s.ar : ''}
                                                {sc ? ` · ${t(SCENARIOS[sc].ar, SCENARIOS[sc].en)}` : ''}
                                            </span>
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                        {due.length > 12 ? (
                            <p className="p2-plan-note">
                                {t(`وفيه ${ar(due.length - 12)} كمان مستحقين في نفس الجلسة.`, `And ${due.length - 12} more are due in the same session.`)}
                            </p>
                        ) : null}
                    </div>

                    <button type="button" className="p2-cta" onClick={props.onStart}>
                        {t(`ابدأ مراجعة ${ar(Math.min(due.length, 10))}`, `Start a review of ${Math.min(due.length, 10)}`)}
                    </button>
                    <p className="p2-cta-sub">{t('المراجعة مش بتزوّد كلمة جديدة، بتثبّت اللي عرفته.', 'A review adds no new word; it holds what you already know.')}</p>
                </>
            )}
        </div>
    );
}
