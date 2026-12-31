import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SCENARIOS, wordById } from './content';
import { arabicOf, exampleArabicOf, exampleOf, englishOf, isWordId, joinChips } from './engine';
import type { Session, Step } from './engine';
import { autoReads } from './audio';
import { speak, speechReady } from './speech';
import { AudioRow, Icon, Recorder, SpeechCheck, Feedback } from './ui';
import { Mascot, award, announce, chime, POINTS, rightLine, wrongLine } from './mishmish';
import { ar } from './numbers';
import { t } from './chrome';

function kindLabel(kind: string): string {
    switch (kind) {
        case 'word': return t('كلمة جديدة', 'New word');
        case 'sentence': return t('جملة جديدة', 'New sentence');
        case 'listen': return t('اسمع واختار المعنى', 'Listen and pick the meaning');
        case 'meaning': return t('اختار المعنى', 'Pick the meaning');
        case 'reply': return t('بالعربي كده… بالإنجليزي إيه؟', 'In Arabic it means this… what is it in English?');
        case 'gap': return t('كمّل الجملة', 'Complete the sentence');
        case 'build': return t('ركّب الجملة', 'Build the sentence');
        case 'say': return t('اسمعها وقولها بصوتك', 'Listen and say it out loud');
        case 'type': return t('اكتب الكلمة', 'Type the word');
        case 'ear': return t('اسمع واختار الكلمة', 'Listen and pick the word');
        default: return '';
    }
}

function praise(n: number): string {
    const ar = [t('تمام', 'Right'), t('مظبوط', 'Exactly'), t('صح', 'Correct'), t('أيوه كده', 'That is it')];
    return ar[n % ar.length];
}

/** The daily session, on design system v2: one exercise at a time, one action at the bottom. */
export function SessionView2(props: {
    session: Session;
    onAnswer: (itemId: string, correct: boolean, kind?: string) => void;
    onSeen?: (itemId: string, kind?: string) => void;
    onFinish: (result: {
        answered: number;
        correct: number;
        minutes: number;
        steps: number;
        newWords: number;
        /** Every answer in order, so a placement can be scored per level. */
        log: { item: string; correct: boolean }[];
    }) => void;
    onExit: () => void;
}) {
    const [queue] = useState<Step[]>(props.session.steps);
    const [index, setIndex] = useState(0);
    const [picked, setPicked] = useState<string | null>(null);
    const [tally, setTally] = useState({ n: 0, c: 0 });
    const [reveal, setReveal] = useState(false);
    const [built, setBuilt] = useState<number[]>([]);
    const [typed, setTyped] = useState('');
    const [audioDead, setAudioDead] = useState(false);
    const [startedAt] = useState(() => Date.now());
    const log = useRef<{ item: string; correct: boolean }[]>([]);

    const step = queue[index];
    const theme = SCENARIOS[props.session.theme];
    const newWords = useMemo(() => queue.filter((s) => s.kind === 'word').length, [queue]);

    useEffect(() => {
        setReveal(false);
        setPicked(null);
        setBuilt([]);
        setTyped('');
        setAudioDead(!speechReady());
    }, [index]);

    useEffect(() => {
        if (!step) return;
        if (step.kind !== 'listen' && step.kind !== 'ear') return;
        const text = step.kind === 'ear' ? exampleOf(step.item.id) : englishOf(step.item.id);
        // A quiet app is his choice, not a broken phone: only a refused voice marks it dead.
        if (autoReads() && !speak(text, 1)) setAudioDead(true);
    }, [index]);

    if (!step) return null;

    const isCheck =
        step.kind === 'listen' || step.kind === 'meaning' || step.kind === 'reply' || step.kind === 'gap' || step.kind === 'build' || step.kind === 'type' || step.kind === 'ear';
    const correct = picked !== null && picked === step.answer;

    /** Every answer: the sound, the points, and the cat's face. One place, so a
     *  new exercise cannot forget to score itself. */
    const react = (right: boolean) => {
        chime(right ? 'right' : 'wrong');
        const r = award(right ? POINTS.right : POINTS.wrong);
        if (r.levelled) chime('level');
        announce();
    };

    const pick = (option: string) => {
        if (picked !== null) return;
        const right = option === step.answer;
        log.current.push({ item: step.item.id, correct: right });
        setPicked(option);
        setTally((t) => ({ n: t.n + 1, c: t.c + (right ? 1 : 0) }));
        props.onAnswer(step.item.id, right, step.kind);
        react(right);
    };

    const normalise = (v: string) => v.toLowerCase().replace(/[^a-z' ]/g, '').replace(/\s+/g, ' ').trim();
    const checkTyped = () => {
        if (picked !== null) return;
        const right = normalise(typed) === normalise(step.answer);
        log.current.push({ item: step.item.id, correct: right });
        setPicked(typed.trim() || '…');
        setTally((t) => ({ n: t.n + 1, c: t.c + (right ? 1 : 0) }));
        props.onAnswer(step.item.id, right, step.kind);
        react(right);
    };
    const checkBuild = () => {
        const answer = joinChips(built.map((i) => step.options[i]));
        const right = answer.trim() === step.answer.trim();
        log.current.push({ item: step.item.id, correct: right });
        setPicked(answer);
        setTally((t) => ({ n: t.n + 1, c: t.c + (right ? 1 : 0) }));
        props.onAnswer(step.item.id, right, step.kind);
        react(right);
    };

    const advance = () => {
        if (!isCheck) props.onSeen?.(step.item.id, step.kind);
        if (index + 1 >= queue.length) {
            const minutes = Math.max(1, Math.round((Date.now() - startedAt) / 60000));
            props.onFinish({ answered: tally.n, correct: tally.c, minutes, steps: queue.length, newWords, log: log.current.slice() });
            return;
        }
        setIndex(index + 1);
    };

    const w = isWordId(step.item.id) ? (wordById.get(step.item.id) as any) : null;

    // The blank is the word as it stands in this sentence, whatever its case.
    const sentenceLine = (text: string, word?: string) => {
        if (!word) return <div className="p2-sentence">{text}</div>;
        const re = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        const m = text.match(re);
        if (!m || m.index === undefined) return <div className="p2-sentence">{text}</div>;
        return (
            <div className="p2-sentence">
                {text.slice(0, m.index)}
                <span className={`p2-blank${picked !== null ? (picked === step.answer ? ' p2-blank-ok' : ' p2-blank-no') : ''}`}>
                    {picked !== null ? (picked === step.answer ? m[0] : picked) : ''}
                </span>
                {text.slice(m.index + m[0].length)}
            </div>
        );
    };

    const body = (() => {
        if (step.kind === 'word' && w) {
            return (
                <div className="p2-well">
                    <div className="p2-word">
                        <span className="p2-word-en">{w.w}</span>
                        <span className="p2-word-ar">{w.ar}</span>
                    </div>
                    <div className="p2-audio">
                        <button type="button" className="p2-audio-btn p2-audio-btn-main" onClick={() => speak(w.w, 1, true)}>
                            <Icon name="sound" size={15} /> {t('اسمع', 'Play')}
                        </button>
                        <button type="button" className="p2-audio-btn" onClick={() => speak(w.ex, 0.62, true)}>
                            <Icon name="slow" size={15} /> {t('أبطأ', 'Slower')}
                        </button>
                    </div>
                    {w.note ? <p className="p2-well-lead" style={{ marginTop: 14, marginBottom: 0 }}>{w.note}</p> : null}
                    <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
                        <div className="p2-sentence" style={{ fontSize: 17 }}>{w.ex}</div>
                        <div className="p2-sentence-ar">{w.exAr}</div>
                    </div>
                </div>
            );
        }

        if (step.kind === 'sentence') {
            return (
                <div className="p2-well">
                    <div className="p2-sentence" style={{ fontSize: 23 }}>{englishOf(step.item.id)}</div>
                    <div className="p2-audio" style={{ justifyContent: 'flex-start' }}>
                        <button type="button" className="p2-audio-btn p2-audio-btn-main" onClick={() => speak(englishOf(step.item.id), 1, true)}>
                            <Icon name="sound" size={15} /> {t('اسمع', 'Play')}
                        </button>
                    </div>
                    {reveal ? <p className="p2-sentence-ar" style={{ fontSize: 15 }}>{arabicOf(step.item.id)}</p> : null}
                </div>
            );
        }

        if (step.kind === 'ear') {
            return (
                <div className="p2-well">
                    <p className="p2-well-lead">{t('اسمع الجملة، وبعدين اختار الكلمة اللي سمعتها.', 'Listen, then pick the word you heard.')}</p>
                    {audioDead ? <div className="p2-sentence" style={{ fontSize: 17 }}>{exampleOf(step.item.id)}</div> : <AudioRow text={exampleOf(step.item.id)} />}
                    {picked !== null ? (
                        <div style={{ marginTop: 14 }}>
                            <div className="p2-sentence" style={{ fontSize: 17 }}>{exampleOf(step.item.id)}</div>
                            <div className="p2-sentence-ar">{exampleArabicOf(step.item.id)}</div>
                        </div>
                    ) : null}
                </div>
            );
        }

        if (step.kind === 'listen' || step.kind === 'meaning' || step.kind === 'reply') {
            return (
                <div className="p2-well">
                    {step.kind === 'reply' ? (
                        <p className="p2-sentence" style={{ direction: 'rtl', textAlign: 'right', fontFamily: 'var(--font-ar)', fontSize: 19, fontWeight: 600 }}>
                            {arabicOf(step.item.id)}
                        </p>
                    ) : step.kind === 'listen' && picked === null && !audioDead ? (
                        <p className="p2-well-lead">{t('اسمع الجملة، وبعدين اختار معناها.', 'Listen, then pick its meaning.')}</p>
                    ) : (
                        <div className="p2-sentence" style={{ fontSize: 19 }}>
                            {step.kind === 'listen' ? englishOf(step.item.id) : exampleOf(step.item.id)}
                        </div>
                    )}
                    {step.kind === 'listen' ? <AudioRow text={englishOf(step.item.id)} /> : null}
                    {step.kind === 'meaning' ? <AudioRow text={exampleOf(step.item.id)} /> : null}
                </div>
            );
        }

        if (step.kind === 'gap') {
            return (
                <div className="p2-well">
                    <p className="p2-well-lead">{t('كمّل الفراغ بالكلمة الصح.', 'Fill the gap with the right word.')}</p>
                    {sentenceLine(w.ex, w.w)}
                    {picked !== null ? <div className="p2-sentence-ar">{w.exAr}</div> : null}
                </div>
            );
        }

        if (step.kind === 'type') {
            return (
                <div className="p2-well">
                    <p className="p2-well-lead">{t('اكتب الكلمة الناقصة بإيدك.', 'Type the missing word.')}</p>
                    {sentenceLine(w.ex, w.w)}
                    <input
                        className="p2-input"
                        value={typed}
                        onChange={(e) => setTyped(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') checkTyped();
                        }}
                        placeholder={t('اكتب هنا', 'Type here')}
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        disabled={picked !== null}
                    />
                    {picked !== null ? <div className="p2-sentence-ar">{w.exAr}</div> : null}
                </div>
            );
        }

        if (step.kind === 'build') {
            return (
                <div className="p2-well">
                    <p className="p2-well-lead">{t('رتّب الكلمات واعمل الجملة.', 'Put the words in order.')}</p>
                    <div className="p2-build-line">
                        {built.length === 0 ? (
                            <span style={{ fontSize: 13, color: 'var(--ink-3)' }}>{t('دوس على الكلمات تحت بالترتيب', 'Tap the words below in order')}</span>
                        ) : (
                            built.map((i, pos) => (
                                <button key={`${i}-${pos}`} type="button" className="p2-chip-word" onClick={() => setBuilt(built.filter((_, p2) => p2 !== pos))}>
                                    {step.options[i]}
                                </button>
                            ))
                        )}
                    </div>
                </div>
            );
        }

        const spoken = isWordId(step.item.id) ? exampleOf(step.item.id) : englishOf(step.item.id);
        return (
            <div className="p2-well">
                <div className="p2-sentence" style={{ fontSize: 22 }}>{spoken}</div>
                <div className="p2-sentence-ar">{isWordId(step.item.id) ? exampleArabicOf(step.item.id) : arabicOf(step.item.id)}</div>
                <AudioRow text={spoken} />
                <div style={{ marginTop: 14 }}>
                    <Recorder sentence={spoken} />
                    <SpeechCheck sentence={spoken} />
                </div>
            </div>
        );
    })();

    const showOptions = isCheck && step.kind !== 'build' && step.kind !== 'type';
    const optionIsArabic = step.kind === 'listen' || step.kind === 'meaning';

    return (
        <div className="ls-screen p2-sess">
            <div className="p2-sess-top">
                <button type="button" className="ls-iconbtn" onClick={props.onExit} aria-label={t('اقفل الجلسة', 'Close the session')}>
                    <Icon name="close" size={16} />
                </button>
                <div className="p2-segs">
                    {queue.map((_, i) => (
                        <span key={i} className={`p2-seg${i <= index ? ' p2-seg-on' : ''}`} />
                    ))}
                </div>
                <span className="p2-sess-count">{`${ar(index + 1)}/${ar(queue.length)}`}</span>
            </div>

            <div className="p2-sess-kind">
                <span className="p2-kind-chip">{kindLabel(step.kind)}</span>
                <span className="p2-sess-theme">{t(theme.ar, theme.en)}</span>
            </div>

            <div className="p2-sess-body">
                {body}

            {showOptions ? (
                <div className="p2-opts">
                    {step.options.map((option) => {
                        const isPicked = picked === option;
                        const isAnswer = option === step.answer;
                        let cls = 'p2-opt';
                        if (picked !== null && isAnswer) cls += ' p2-opt-right';
                        if (picked !== null && isPicked && !isAnswer) cls += ' p2-opt-wrong';
                        return (
                            <button key={option} type="button" className={cls} onClick={() => pick(option)} disabled={picked !== null}>
                                <span className={optionIsArabic ? '' : 'p2-opt-en'}>{option}</span>
                                <span className="p2-opt-mark" />
                            </button>
                        );
                    })}
                </div>
            ) : null}

            {step.kind === 'build' ? (
                <div className="p2-chips" style={{ marginTop: 14 }}>
                    {step.options.map((chip, i) =>
                        built.includes(i) ? null : (
                            <button key={i} type="button" className="p2-chip-word" onClick={() => setBuilt([...built, i])}>
                                {chip}
                            </button>
                        )
                    )}
                </div>
            ) : null}

            {picked !== null ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
                    <Mascot mood={correct ? 'happy' : 'sad'} size={54} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <Feedback
                            ok={correct}
                            text={correct ? praise(step.item.id.length) : t('الصح كده', 'The right answer')}
                            answer={step.kind === 'type' || step.kind === 'build' ? step.answer : undefined}
                        />
                        <span className={`mm-react-line ${correct ? 'mm-react-ok' : 'mm-react-no'}`} style={{ display: 'block', marginTop: 6 }}>
                            {correct ? rightLine(step.item.id.length) : wrongLine(step.item.id.length)}
                        </span>
                    </div>
                </div>
            ) : null}
            </div>

            <div className="p2-sess-foot">
                {step.kind === 'type' && picked === null ? (
                    <button type="button" className="p2-cta" style={{ marginTop: 0 }} onClick={checkTyped} disabled={!typed.trim()}>
                        {t('تحقّق', 'Check')}
                    </button>
                ) : step.kind === 'build' && picked === null ? (
                    <button type="button" className="p2-cta" style={{ marginTop: 0 }} onClick={checkBuild} disabled={built.length === 0}>
                        {t('تحقّق', 'Check')}
                    </button>
                ) : picked !== null || !isCheck ? (
                    <button type="button" className="p2-cta" style={{ marginTop: 0 }} onClick={advance}>
                        {step.kind === 'word' || step.kind === 'sentence' ? t('تمام', 'OK') : t('التالي', 'Next')}
                    </button>
                ) : step.kind === 'sentence' ? (
                    <button type="button" className="p2-cta" style={{ marginTop: 0 }} onClick={() => setReveal(true)}>
                        {t('شوف المعنى', 'Show the meaning')}
                    </button>
                ) : null}
            </div>
        </div>
    );
}
