import React, { useEffect, useMemo, useState } from 'react';
import { ar } from './numbers';
import { SCENARIOS, wordById } from './content';
import { arabicOf, exampleArabicOf, exampleOf, englishOf, isWordId, joinChips } from './engine';
import { speak, speechReady } from './speech';
import type { Session, Step } from './engine';
import { AudioRow, Btn, Icon, Recorder, Segments, SpeechCheck } from './ui';

const KIND_LABEL: Record<string, string> = {
    word: 'كلمة جديدة',
    sentence: 'جملة جديدة',
    listen: 'اسمع واختار المعنى',
    meaning: 'اختار المعنى',
    reply: 'بالعربي كده… بالإنجليزي إيه؟',
    gap: 'كمّل الجملة',
    build: 'ركّب الجملة',
    say: 'اسمعها وقولها بصوتك',
    type: 'اكتب الكلمة',
    ear: 'اسمع واختار الكلمة',
};

const PRAISE = ['تمام', 'مظبوط', 'صح', 'أيوه كده'];

export function SessionView(props: {
    session: Session;
    onAnswer: (itemId: string, correct: boolean, kind?: string) => void;
    onSeen?: (itemId: string, kind?: string) => void;
    onFinish: (result: { answered: number; correct: number; minutes: number; steps: number; newWords: number }) => void;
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

    // A listening step only counts as listening when the sound actually plays.
    // If the phone has no English voice, the text comes up and says so.
    useEffect(() => {
        if (!step) return;
        if (step.kind !== 'listen' && step.kind !== 'ear') return;
        const text = step.kind === 'ear' ? exampleOf(step.item.id) : englishOf(step.item.id);
        if (!speak(text, 1)) setAudioDead(true);
    }, [index]);

    if (!step) return null;

    const isCheck =
        step.kind === 'listen' || step.kind === 'meaning' || step.kind === 'reply' || step.kind === 'gap' || step.kind === 'build' || step.kind === 'type' || step.kind === 'ear';
    const correct = picked !== null && picked === step.answer;

    const pick = (option: string) => {
        if (picked !== null) return;
        const right = option === step.answer;
        setPicked(option);
        setTally((t) => ({ n: t.n + 1, c: t.c + (right ? 1 : 0) }));
        props.onAnswer(step.item.id, right, step.kind);
    };

    const normalise = (v: string) => v.toLowerCase().replace(/[^a-z' ]/g, '').replace(/\s+/g, ' ').trim();

    const checkTyped = () => {
        if (picked !== null) return;
        const right = normalise(typed) === normalise(step.answer);
        setPicked(typed.trim() || '…');
        setTally((t) => ({ n: t.n + 1, c: t.c + (right ? 1 : 0) }));
        props.onAnswer(step.item.id, right, step.kind);
    };

    const checkBuild = () => {
        const answer = joinChips(built.map((i) => step.options[i]));
        const right = answer.trim() === step.answer.trim();
        setPicked(answer);
        setTally((t) => ({ n: t.n + 1, c: t.c + (right ? 1 : 0) }));
        props.onAnswer(step.item.id, right, step.kind);
    };

    const advance = () => {
        if (!isCheck) props.onSeen?.(step.item.id, step.kind);
        if (index + 1 >= queue.length) {
            const minutes = Math.max(1, Math.round((Date.now() - startedAt) / 60000));
            props.onFinish({ answered: tally.n, correct: tally.c, minutes, steps: queue.length, newWords });
            return;
        }
        setIndex(index + 1);
    };

    const english = step.kind === 'gap' ? exampleOf(step.item.id) : isWordId(step.item.id) ? (wordById.get(step.item.id) as any).w : englishOf(step.item.id);
    const gapped = step.kind === 'gap' ? exampleOf(step.item.id).replace(new RegExp('\\b' + (wordById.get(step.item.id) as any).w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i'), '……') : '';

    const body = (() => {
        if (step.kind === 'word') {
            const w = wordById.get(step.item.id) as any;
            return (
                <div className="ls-well">
                    <div className="ls-word">
                        <span className="ls-word-en">{w.w}</span>
                        <span className="ls-word-ar">{w.ar}</span>
                    </div>
                    <AudioRow text={w.w} />
                    {w.note ? <p className="ls-note" style={{ margin: '2px 0 0' }}>{w.note}</p> : null}
                    <div className="ls-en-block">
                        <span className="ls-en-tag">EN</span>
                        <div className="ls-en-line ls-en-line-sm">{w.ex}</div>
                        <div className="ls-en-sub">{w.exAr}</div>
                        <AudioRow text={w.ex} />
                    </div>
                </div>
            );
        }

        if (step.kind === 'sentence') {
            return (
                <div className="ls-well">
                    <div className="ls-en-block">
                        <span className="ls-en-tag">EN</span>
                        <div className="ls-en-line ls-en-line-big">{englishOf(step.item.id)}</div>
                        <AudioRow text={englishOf(step.item.id)} />
                    </div>
                    {reveal ? (
                        <p className="ls-lead" style={{ fontWeight: 600, color: 'var(--ink)' }}>
                            {arabicOf(step.item.id)}
                        </p>
                    ) : (
                        <Btn kind="soft" onClick={() => setReveal(true)}>
                            شوف المعنى
                        </Btn>
                    )}
                </div>
            );
        }

        if (step.kind === 'ear') {
            const sentence = exampleOf(step.item.id);
            return (
                <div className="ls-well">
                    <p className="ls-note">اسمع الجملة، وبعدين اختار الكلمة اللي سمعتها.</p>
                    {audioDead ? (
                        <div className="ls-en-block">
                            <span className="ls-en-tag">EN</span>
                            <div className="ls-en-line ls-en-line-sm">{sentence}</div>
                        </div>
                    ) : (
                        <AudioRow text={sentence} />
                    )}
                    {picked !== null ? (
                        <div className="ls-en-block">
                            <span className="ls-en-tag">EN</span>
                            <div className="ls-en-line ls-en-line-sm">{sentence}</div>
                            <div className="ls-en-sub">{exampleArabicOf(step.item.id)}</div>
                        </div>
                    ) : null}
                </div>
            );
        }

        if (step.kind === 'listen') {
            return (
                <div className="ls-well">
                    {picked !== null ? (
                        <div className="ls-en-block">
                            <span className="ls-en-tag">EN</span>
                            <div className="ls-en-line">{englishOf(step.item.id)}</div>
                        </div>
                    ) : audioDead ? (
                        <>
                            <div className="ls-en-block">
                                <span className="ls-en-tag">EN</span>
                                <div className="ls-en-line">{englishOf(step.item.id)}</div>
                            </div>
                            <p className="ls-note">الصوت مش شغال على الجهاز ده، فالجملة مكتوبة.</p>
                        </>
                    ) : (
                        <p className="ls-lead">اسمع الجملة، وبعدين اختار معناها.</p>
                    )}
                    {audioDead ? null : <AudioRow text={englishOf(step.item.id)} />}
                </div>
            );
        }

        if (step.kind === 'meaning') {
            return (
                <div className="ls-well">
                    <div className="ls-en-block">
                        <span className="ls-en-tag">EN</span>
                        <div className="ls-en-line">{isWordId(step.item.id) ? exampleOf(step.item.id) : englishOf(step.item.id)}</div>
                    </div>
                    <AudioRow text={isWordId(step.item.id) ? exampleOf(step.item.id) : englishOf(step.item.id)} />
                </div>
            );
        }

        if (step.kind === 'reply') {
            return (
                <div className="ls-well">
                    <p className="ls-lead" style={{ fontSize: 18, fontWeight: 600, color: 'var(--ink)', lineHeight: 1.7 }}>
                        {arabicOf(step.item.id)}
                    </p>
                    <p className="ls-note">عايز تقول المعنى ده. اختار الجملة الصح.</p>
                </div>
            );
        }

        if (step.kind === 'gap') {
            const w = wordById.get(step.item.id) as any;
            const esc = String(w.w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const formRe = new RegExp('^' + esc + '[a-z]*$', 'i');
            const parts = String(w.ex).split(new RegExp('(\\b' + esc + '[a-z]*\\b)', 'i'));
            let done = false;
            return (
                <div className="ls-well">
                    <p className="ls-note">كمّل الفراغ بالكلمة الصح.</p>
                    <div className="ls-en-block">
                        <span className="ls-en-tag">EN</span>
                        <div className="ls-en-line ls-en-line-sm">
                            {parts.map((part: string, i: number) => {
                                if (!done && formRe.test(part)) {
                                    done = true;
                                    return (
                                        <span key={i} className={picked !== null ? 'ls-blank ls-blank-filled' : 'ls-blank'} aria-label="فراغ">
                                            {picked !== null ? String(step.answer) : ''}
                                        </span>
                                    );
                                }
                                return <span key={i}>{part}</span>;
                            })}
                        </div>
                    </div>
                    {picked !== null ? <div className="ls-en-sub">{w.exAr}</div> : null}
                </div>
            );
        }

        if (step.kind === 'type') {
            const w = wordById.get(step.item.id) as any;
            const esc = String(w.w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const parts = String(w.ex).split(new RegExp('(\\b' + esc + '\\b)', 'i'));
            let done = false;
            return (
                <div className="ls-well">
                    <p className="ls-note">اكتب الكلمة الناقصة بإيدك.</p>
                    <div className="ls-en-block">
                        <span className="ls-en-tag">EN</span>
                        <div className="ls-en-line ls-en-line-sm">
                            {parts.map((part: string, i: number) => {
                                if (!done && part.toLowerCase() === String(w.w).toLowerCase()) {
                                    done = true;
                                    return (
                                        <span key={i} className={picked !== null ? 'ls-blank ls-blank-filled' : 'ls-blank'} aria-label="فراغ">
                                            {picked !== null ? String(w.w) : ''}
                                        </span>
                                    );
                                }
                                return <span key={i}>{part}</span>;
                            })}
                        </div>
                    </div>
                    <input
                        className="ls-type"
                        dir="ltr"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        value={typed}
                        placeholder="…"
                        onChange={(e) => setTyped(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') checkTyped();
                        }}
                        disabled={picked !== null}
                    />
                    {picked !== null ? <div className="ls-en-sub">{w.exAr}</div> : null}
                </div>
            );
        }

        if (step.kind === 'build') {
            return (
                <div className="ls-well">
                    <p className="ls-note">رتّب الكلمات واعمل الجملة.</p>
                    <div className="ls-build-line">
                        {built.length === 0 ? (
                            <span className="ls-build-empty">دوس على الكلمات تحت بالترتيب</span>
                        ) : (
                            built.map((i, pos) => (
                                <button
                                    key={`${i}-${pos}`}
                                    type="button"
                                    className="ls-chip ls-chip-in"
                                    onClick={() => setBuilt(built.filter((_, p2) => p2 !== pos))}
                                >
                                    {step.options[i]}
                                </button>
                            ))
                        )}
                    </div>
                </div>
            );
        }

        // speaking: a word is said inside its sentence, never alone
        const spoken = isWordId(step.item.id) ? exampleOf(step.item.id) : englishOf(step.item.id);
        return (
            <div className="ls-well">
                <div className="ls-en-block">
                    <span className="ls-en-tag">EN</span>
                    <div className="ls-en-line">{spoken}</div>
                    <div className="ls-en-sub">{isWordId(step.item.id) ? exampleArabicOf(step.item.id) : arabicOf(step.item.id)}</div>
                </div>
                <AudioRow text={spoken} />
                <Recorder sentence={spoken} />
                <SpeechCheck sentence={spoken} />
            </div>
        );
    })();

    const feedback = picked !== null ? (
        <div className={`ls-feedback ${correct ? 'ls-feedback-ok' : 'ls-feedback-no'}`}>
            <span className="ls-feedback-head">
                <Icon name={correct ? 'check' : 'close'} size={16} />
                {correct ? PRAISE[step.item.id.length % PRAISE.length] : 'الصح كده'}
            </span>
            {!correct ? (
                <span className="ls-feedback-answer">
                    {step.kind === 'listen' || step.kind === 'meaning' || step.kind === 'gap' ? arabicOf(step.item.id) : step.answer}
                </span>
            ) : null}
            {!correct && step.kind === 'build' ? <span className="ls-feedback-body">{arabicOf(step.item.id)}</span> : null}
            {!correct && (step.kind === 'reply' || step.kind === 'build') ? <AudioRow text={step.answer} /> : null}
        </div>
    ) : null;

    const nextLabel = index + 1 >= queue.length ? 'خلصت' : 'التالي';

    return (
        <div className="ls-screen">
            <div className="ls-session-top">
                <button type="button" className="ls-iconbtn" onClick={props.onExit} aria-label="اقفل الجلسة">
                    <Icon name="close" size={16} />
                </button>
                <Segments total={queue.length} done={index} />
                <span className="ls-session-count ls-num">{`${ar(index + 1)}/${ar(queue.length)}`}</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="ls-session-kind">{KIND_LABEL[step.kind]}</span>
                <span className="ls-note">{theme.ar}</span>
            </div>

            <div key={index} className="ls-step" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {body}

                {step.kind === 'build' ? (
                    <div className="ls-chips">
                        {step.options.map((chip, i) =>
                            built.includes(i) ? null : (
                                <button key={i} type="button" className="ls-chip" onClick={() => setBuilt([...built, i])}>
                                    {chip}
                                </button>
                            )
                        )}
                    </div>
                ) : null}

                {isCheck && step.kind !== 'build' && step.kind !== 'type' ? (
                    <div className="ls-options">
                        {step.options.map((option) => {
                            const isPicked = picked === option;
                            const isAnswer = option === step.answer;
                            let cls = 'ls-option';
                            if (picked !== null && isAnswer) cls += ' ls-option-right';
                            if (picked !== null && isPicked && !isAnswer) cls += ' ls-option-wrong';
                            const arabic = step.kind === 'listen' || step.kind === 'meaning';
                            return (
                                <button key={option} type="button" className={cls} onClick={() => pick(option)} disabled={picked !== null}>
                                    <span className={arabic ? '' : 'ls-option-en'}>{option}</span>
                                    <span className="ls-option-mark">✓</span>
                                </button>
                            );
                        })}
                    </div>
                ) : null}

                {feedback}
            </div>

            {step.kind === 'type' && picked === null ? (
                <Btn wide onClick={checkTyped} disabled={!typed.trim()}>
                    تحقّق
                </Btn>
            ) : step.kind === 'build' && picked === null ? (
                <Btn wide onClick={checkBuild} disabled={built.length === 0}>
                    تحقّق
                </Btn>
            ) : picked !== null || !isCheck ? (
                <Btn wide onClick={advance}>
                    {step.kind === 'word' || step.kind === 'sentence' ? 'فهمتها' : nextLabel}
                </Btn>
            ) : null}

        </div>
    );
}
