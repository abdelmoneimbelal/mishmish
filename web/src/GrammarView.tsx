// The grammar point of a unit: one line of explanation, then two or three drills
// cut from that unit's own sentences. Design system v2.
import React, { useState } from 'react';
import type { GrammarPoint } from './grammar';
import { Icon, Feedback } from './ui';
import { ar } from './numbers';
import { t } from './chrome';

const PRAISE = ['تمام', 'مظبوط', 'صح'];
const PRAISE_EN = ['Nice', 'Right', 'Correct'];

export function GrammarView(props: {
    point: GrammarPoint;
    title: string;
    onFinish: (result: { correct: number; total: number }) => void;
    onExit: () => void;
}) {
    const [i, setI] = useState(0);
    const [picked, setPicked] = useState<string | null>(null);
    const [tally, setTally] = useState({ n: 0, c: 0 });

    const drill = props.point.drills[i];
    const total = props.point.drills.length;

    if (!drill) {
        const pct = tally.n ? tally.c / tally.n : 0;
        const pass = pct >= 0.5;
        return (
            <div className="ls-screen p2-screen">
                <div className="p2-res-hero">
                    <div className={`p2-check-badge ${pass ? 'p2-check-ok' : 'p2-check-no'}`}>
                        <Icon name={pass ? 'check' : 'close'} size={24} />
                    </div>
                    <div className="p2-res-title">{t('القاعدة خلصت', 'The rule is done')}</div>
                    <p className="p2-res-sub">{t(`${ar(tally.c)} من ${ar(tally.n)} — ${pass ? 'القاعدة وضحت.' : 'شوفها تاني، وبعدين جرّب.'}`, `${tally.c} of ${tally.n} — ${pass ? 'The rule is clear.' : 'Look at it again, then try.'}`)}</p>
                </div>
                <button type="button" className="p2-cta" onClick={() => props.onFinish({ correct: tally.c, total: tally.n })}>
                    {t('تمام', 'Done')}
                </button>
            </div>
        );
    }

    const right = picked !== null && picked === drill.answer;
    const pick = (opt: string) => {
        if (picked !== null) return;
        setPicked(opt);
        setTally((t) => ({ n: t.n + 1, c: t.c + (opt === drill.answer ? 1 : 0) }));
    };
    const next = () => {
        setPicked(null);
        setI(i + 1);
    };

    return (
        <div className="ls-screen p2-sess">
            <div className="p2-sess-top">
                <button type="button" className="ls-iconbtn" onClick={props.onExit} aria-label={t('اقفل', 'Close')}>
                    <Icon name="close" size={16} />
                </button>
                <div className="p2-segs">
                    {props.point.drills.map((_, n) => (
                        <span key={n} className={`p2-seg${n <= i ? ' p2-seg-on' : ''}`} />
                    ))}
                </div>
                <span className="p2-sess-count">{`${ar(i + 1)}/${ar(total)}`}</span>
            </div>

            <div className="p2-sess-kind">
                <span className="p2-kind-chip">{t('قاعدة', 'Grammar')}</span>
                <span className="p2-sess-theme">{props.title}</span>
            </div>

            <div className="p2-sess-body">
                <div className="p2-well">
                    <p className="p2-well-lead">{t('القاعدة', 'The rule')}</p>
                    <p className="p2-sentence" style={{ direction: 'rtl', textAlign: 'right', fontFamily: 'var(--font-ar)', fontSize: 19, fontWeight: 700 }}>
                        {props.point.structure.title}
                    </p>
                    <div className="p2-sentence-ar">{props.point.structure.explain}</div>
                </div>

                <div className="p2-well">
                    <p className="p2-well-lead">{t('اختار الكلمة الصح للفراغ.', 'Pick the right word for the gap.')}</p>
                    <div className="p2-sentence" style={{ fontSize: 18 }}>{drill.prompt}</div>
                </div>

                <div className="p2-opts">
                    {drill.options.map((opt) => {
                        const isPicked = picked === opt;
                        const isAnswer = opt === drill.answer;
                        let cls = 'p2-opt';
                        if (picked !== null && isAnswer) cls += ' p2-opt-right';
                        if (picked !== null && isPicked && !isAnswer) cls += ' p2-opt-wrong';
                        return (
                            <button key={opt} type="button" className={cls} onClick={() => pick(opt)} disabled={picked !== null}>
                                <span className="p2-opt-en">{opt}</span>
                                <span className="p2-opt-mark" />
                            </button>
                        );
                    })}
                </div>

                {picked !== null ? (
                    <Feedback ok={right} text={right ? t(PRAISE[i % PRAISE.length], PRAISE_EN[i % PRAISE_EN.length]) : t('الصح كده', 'The right one is this')} />
                ) : null}
            </div>

            <div className="p2-sess-foot">
                <button type="button" className="p2-cta" style={{ marginTop: 0 }} onClick={next} disabled={picked === null}>
                    {t('التالي', 'Next')}
                </button>
            </div>
        </div>
    );
}
