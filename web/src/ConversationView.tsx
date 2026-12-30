// The conversation checkpoint: play a short dialogue on the unit's situation,
// answer comprehension questions about it, then say one line out loud.
import React, { useMemo, useState } from 'react';
import { SCENARIOS } from './content';
import { resolveConvo } from './convos';
import type { Convo } from './convos';
import { AudioRow, Btn, Icon, Recorder, Segments, SpeechCheck, Feedback } from './ui';
import { speakSequence, stopSequence } from './speech';
import { convoRole, t } from './chrome';

const PRAISE = ['تمام', 'مظبوط', 'صح'];
const PRAISE_EN = ['Nice', 'Right', 'Correct'];

export function ConversationView(props: {
    convo: Convo;
    written: boolean;
    title: string;
    onFinish: (result: { correct: number; total: number }) => void;
    onExit: () => void;
}) {
    const lines = useMemo(() => resolveConvo(props.convo), [props.convo]);
    const [stage, setStage] = useState<'play' | 'ask' | 'say' | 'done'>('play');
    const [shown, setShown] = useState(1);
    const [showAr, setShowAr] = useState<Record<number, boolean>>({});
    const [showText, setShowText] = useState(false);
    const [qi, setQi] = useState(0);
    const [picked, setPicked] = useState<number | null>(null);
    const [tally, setTally] = useState({ n: 0, c: 0 });

    const scene = SCENARIOS[props.convo.sc];
    const sayIdx = props.convo.lines.findIndex((l) => l.id === props.convo.sayId);
    const sayLine = lines[sayIdx >= 0 ? sayIdx : 0] || { en: '', ar: '' };
    const total = props.convo.qs.length;
    const roles = props.convo.roles;

    const answer = (i: number) => {
        if (picked !== null) return;
        const q = props.convo.qs[qi];
        const right = i === q.a;
        setPicked(i);
        setTally((t) => ({ n: t.n + 1, c: t.c + (right ? 1 : 0) }));
    };

    const nextQuestion = () => {
        if (qi + 1 >= total) {
            setStage('say');
            return;
        }
        setQi(qi + 1);
        setPicked(null);
    };

    if (stage === 'done') {
        const pct = tally.n > 0 ? tally.c / tally.n : 0;
        const pass = pct >= 0.6;
        return (
            <div className="ls-screen p2-screen">
                <div className="p2-res-hero">
                    <div className={`p2-check-badge ${pass ? 'p2-check-ok' : 'p2-check-no'}`}>
                        <Icon name={pass ? 'check' : 'close'} size={24} />
                    </div>
                    <div className="p2-res-title">{pass ? t('المحطة خلصت', 'Stop complete') : t('محتاج تسمعها تاني', 'Hear it again first')}</div>
                    <p className="p2-res-sub">{t(`${tally.c} من ${tally.n} — ${pass ? 'فهمت الحوار كويس.' : 'اسمع الحوار تاني وبعدين جرّب.'}`, `${tally.c} of ${tally.n} — ${pass ? 'You followed the dialogue well.' : 'Hear the dialogue again, then try.'}`)}</p>
                </div>
                <button type="button" className="p2-cta" onClick={() => props.onFinish({ correct: tally.c, total: tally.n })}>
                    {t('تمام', 'Done')}
                </button>
            </div>
        );
    }

    if (stage === 'say') {
        return (
            <div className="ls-screen p2-sess">
                <div className="p2-sess-top">
                    <button type="button" className="ls-iconbtn" onClick={props.onExit} aria-label={t('اقفل', 'Close')}>
                        <Icon name="close" size={16} />
                    </button>
                    <div className="p2-segs">
                        <span className="p2-seg p2-seg-on" />
                    </div>
                    <span className="p2-sess-count">1/1</span>
                </div>
                <div className="p2-sess-kind">
                    <span className="p2-kind-chip">{t('قول بصوتك', 'Say it out loud')}</span>
                    <span className="p2-sess-theme">{scene.ar}</span>
                </div>
                <div className="p2-sess-body">
                    <div className="p2-well">
                        <p className="p2-well-lead">{t('آخر حاجة: قول الجملة دي بصوتك، زي ما سمعتها في الحوار.', 'Last step: say this sentence out loud, the way you heard it in the dialogue.')}</p>
                        <div className="p2-sentence" style={{ fontSize: 19 }}>{sayLine.en}</div>
                        <div className="p2-sentence-ar">{sayLine.ar}</div>
                        <AudioRow text={sayLine.en} />
                        <div style={{ marginTop: 14 }}>
                            <Recorder sentence={sayLine.en} />
                            <SpeechCheck sentence={sayLine.en} />
                        </div>
                    </div>
                </div>
                <div className="p2-sess-foot">
                    <button type="button" className="p2-cta" style={{ marginTop: 0 }} onClick={() => setStage('done')}>
                        {t('التالي', 'Next')}
                    </button>
                </div>
            </div>
        );
    }

    if (stage === 'ask') {
        const q = props.convo.qs[qi];
        const right = picked !== null && picked === q.a;
        return (
            <div className="ls-screen p2-sess">
                <div className="p2-sess-top">
                    <button type="button" className="ls-iconbtn" onClick={props.onExit} aria-label={t('اقفل', 'Close')}>
                        <Icon name="close" size={16} />
                    </button>
                    <div className="p2-segs">
                        {props.convo.qs.map((_, n) => (
                            <span key={n} className={`p2-seg${n <= qi ? ' p2-seg-on' : ''}`} />
                        ))}
                    </div>
                    <span className="p2-sess-count">{`${qi + 1}/${total}`}</span>
                </div>
                <div className="p2-sess-kind">
                    <span className="p2-kind-chip">{t('سؤال على الحوار', 'A question on the dialogue')}</span>
                    <span className="p2-sess-theme">{scene.ar}</span>
                </div>
                <div className="p2-sess-body">
                    <div className="p2-well">
                        <p className="p2-well-lead">{t('الحوار كان عن إيه؟', 'What was the dialogue about?')}</p>
                        <p className="p2-sentence" style={{ direction: 'rtl', textAlign: 'right', fontFamily: 'var(--font-ar)', fontSize: 19, fontWeight: 600 }}>
                            {q.q}
                        </p>
                        <div style={{ marginTop: 12 }}>
                            <button type="button" className="p2-audio-btn" onClick={() => speakSequence(lines.map((l) => l.en), 1, undefined, true)}>
                                <Icon name="sound" size={15} /> {t('اسمع الحوار تاني', 'Hear it again')}
                            </button>
                        </div>
                    </div>
                    <div className="p2-opts">
                        {q.opts.map((opt, i) => {
                            let cls = 'p2-opt';
                            if (picked !== null && i === q.a) cls += ' p2-opt-right';
                            if (picked !== null && i === picked && i !== q.a) cls += ' p2-opt-wrong';
                            return (
                                <button key={i} type="button" className={cls} onClick={() => answer(i)} disabled={picked !== null}>
                                    <span>{opt}</span>
                                    <span className="p2-opt-mark" />
                                </button>
                            );
                        })}
                    </div>
                    {picked !== null ? (
                        <Feedback ok={right} text={right ? t(PRAISE[qi % PRAISE.length], PRAISE_EN[qi % PRAISE_EN.length]) : t('الصح كده', 'The right one is this')} />
                    ) : null}
                </div>
                <div className="p2-sess-foot">
                    <button type="button" className="p2-cta" style={{ marginTop: 0 }} onClick={nextQuestion} disabled={picked === null}>
                        {t('التالي', 'Next')}
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="ls-screen p2-sess">
            <div className="p2-sess-top">
                <button type="button" className="ls-iconbtn" onClick={props.onExit} aria-label={t('اقفل', 'Close')}>
                    <Icon name="close" size={16} />
                </button>
                <div className="p2-segs">
                    <span className="p2-seg p2-seg-on" />
                </div>
                <span className="p2-sess-count">{props.title}</span>
            </div>
            <div className="p2-sess-kind">
                <span className="p2-kind-chip">{t('حوار', 'Dialogue')}</span>
                <span className="p2-sess-theme">{scene.ar}</span>
            </div>

            <div className="p2-sess-body">
                {showText ? (
                    <div className="p2-convo">
                        {lines.map((line, i) => {
                            const mine = line.s === 'b';
                            return (
                                <div key={i} className={`p2-turn${mine ? ' p2-turn-mine' : ''}`}>
                                    <span className="p2-turn-who">{convoRole(roles[line.s === 'a' ? 0 : 1])}</span>
                                    <div className="p2-turn-body">
                                        <div className="p2-turn-en">{line.en}</div>
                                        {showAr[i] ? (
                                            <div className="p2-turn-ar">{line.ar}</div>
                                        ) : (
                                            <button type="button" className="p2-turn-tr" onClick={() => setShowAr({ ...showAr, [i]: true })}>
                                                {t('شوف الترجمة', 'See the translation')}
                                            </button>
                                        )}
                                    </div>
                                    <button type="button" className="p2-turn-play" onClick={() => speakSequence([line.en], 1, undefined, true)} aria-label={t('اسمع الجملة', 'Hear the sentence')}>
                                        <Icon name="sound" size={13} />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="p2-well">
                        <p className="p2-well-lead">{props.convo.scene}</p>
                        <div className="p2-sentence-ar">{t(`${lines.length} جمل · ${roles[0]} و${roles[1]}`, `${lines.length} lines · ${convoRole(roles[0])} and ${convoRole(roles[1])}`)}</div>
                        <p className="p2-well-lead" style={{ marginTop: 10 }}>
                            {t('اسمع الحوار الأول من غير ما تقرا. بعد كده جاوب على الأسئلة، ولو احتجت شوف النص.', 'Hear the dialogue first without reading. Then answer the questions, and look at the text if you need it.')}
                        </p>
                        <button type="button" className="p2-audio-btn" style={{ marginTop: 12 }} onClick={() => setShowText(true)}>
                            {t('شوف النص', 'See the text')}
                        </button>
                    </div>
                )}
                {props.written ? null : <p className="p2-plan-note">{t('الحوار مبني من جمل الدروس اللي فاتت.', 'The dialogue is built from sentences in earlier lessons.')}</p>}
            </div>

            <div className="p2-sess-foot">
                <div className="p2-audio" style={{ marginBottom: 10 }}>
                    <button type="button" className="p2-audio-btn" onClick={() => speakSequence(lines.map((l) => l.en), 1, undefined, true)}>
                        <Icon name="sound" size={15} /> {t('اسمع الحوار كله', 'Hear the whole dialogue')}
                    </button>
                    <button type="button" className="p2-audio-btn" onClick={() => speakSequence(lines.map((l) => l.en), 0.62, undefined, true)}>
                        <Icon name="slow" size={15} /> {t('أبطأ', 'Slower')}
                    </button>
                </div>
                <button type="button" className="p2-cta" style={{ marginTop: 0 }} onClick={() => { stopSequence(); setStage('ask'); }}>
                    {t('أسئلة على الحوار', 'Questions on the dialogue')}
                </button>
            </div>
        </div>
    );
}
