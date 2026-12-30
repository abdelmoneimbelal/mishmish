import React, { useMemo, useState } from 'react';
import { SCENARIOS } from './content';
import type { Level, Scenario } from './content';
import {
    CERT_ISSUER,
    COURSE,
    CERT_TITLE,
    CERT_TITLE_EN,
    CEFR,
    certificateReady,
    currentLevel,
    levelProgress,
    drillsPhrase,
    lessonsPhrase,
    levelTest,
    placementScore,
    placementTest,
    placedPast,
    unitTest,
    unitsOfLevel,
    checkpointsOfLevel,
    checkpointDone,
    weekProgress,
    withPlacement,
} from './course';
import type { Cefr, Checkpoint, CourseState, CourseUnit } from './course';
import { ConversationView } from './ConversationView';
import { SessionView2 } from './SessionView2';
import { orderedUnits, unitOpen, gateId, gatePassed, previousUnit, unitIndex, unitTotal } from './chapters';
import { SpeakingPractice, Fluency } from './Chapter';
import { GrammarView } from './GrammarView';
import { LadderView } from './LadderView';
import { ChapterView } from './ChapterView';
import { grammarForUnit } from './grammar';
import type { GrammarPoint } from './grammar';
import { dayKey, lessonSession, quizSession, weekGoalOf } from './engine';
import type { Profile, Srs, Stats } from './engine';
import { SessionView } from './SessionView';
import { Btn, Icon, Ring, Wordmark } from './ui';
import { ar } from './numbers';

const WEEK_GOAL = 5;
const PASS = 0.8;

type Run = {
    kind: 'lesson' | 'unit' | 'level' | 'placement';
    title: string;
    theme: Scenario;
    unitId?: string;
    lessonId?: string;
    level?: Cefr;
    session: ReturnType<typeof quizSession>;
};

type Outcome = { answered: number; correct: number; minutes: number; steps: number; newWords: number };

import { t } from './chrome';

const LEVEL_OF: Record<Cefr, Level> = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function arDate(key: string): string {
    const d = new Date(`${key}T12:00:00`);
    if (isNaN(d.getTime())) return key;
    return t(`${ar(d.getDate())} ${MONTHS[d.getMonth()]} ${ar(d.getFullYear())}`, `${d.getDate()} ${MONTHS_EN[d.getMonth()]} ${d.getFullYear()}`);
}

function lessonsLabel(n: number): string {
    if (n === 1) return t('درس واحد قصير', 'one short lesson');
    if (n === 2) return t('درسان قصيران', 'two short lessons');
    return t(`${ar(n)} دروس قصيرة`, `${n} short lessons`);
}

export function Course(props: {
    profile: Profile;
    srs: Srs;
    stats: Stats;
    course: CourseState;
    setCourse: (next: CourseState) => void;
    onSetLevel: (level: Level) => void;
    onAnswer: (itemId: string, correct: boolean, kind?: string) => void;
    onSeen?: (itemId: string, kind?: string) => void;
    onBack: () => void;
}) {
    const [run, setRun] = useState<Run | null>(null);
    const [result, setResult] = useState<{ run: Run; correct: number; answered: number; placed?: Cefr | null } | null>(null);
    const [openUnit, setOpenUnit] = useState<string | null>(() => {
        if (typeof window === 'undefined') return null;
        const q = new URLSearchParams(window.location.search);
        const n = q.get('u');
        if (n === null) return null;
        const first = orderedUnits('A1')[Number(n)];
        return first ? first.id : null;
    });
    const [conv, setConv] = useState<Checkpoint | null>(null);
    const [convResult, setConvResult] = useState<{ cp: Checkpoint; correct: number; total: number } | null>(null);
    const [gram, setGram] = useState<{ point: GrammarPoint; unit: CourseUnit } | null>(null);
    const [gramResult, setGramResult] = useState<{ correct: number; total: number } | null>(null);
    const [openLevels, setOpenLevels] = useState<Record<string, boolean>>({});
    const [speak, setSpeak] = useState<CourseUnit | null>(null);
    const [flu, setFlu] = useState<CourseUnit | null>(null);
    const [blocked, setBlocked] = useState<string | null>(null);
    const [lvl, setLvl] = useState<Cefr | null>(null);

    const state = props.course;
    const here = currentLevel(state);
    const showLevel: Cefr = lvl ?? here;
    const week = weekProgress(props.stats, weekGoalOf(props.profile));

    const unit = useMemo(() => (openUnit ? COURSE.find((u) => u.id === openUnit) : undefined), [openUnit]);

    const startLesson = (u: CourseUnit, lessonId: string, items: string[], title: string) => {
        setResult(null);
        setRun({ kind: 'lesson', title, theme: u.sc, unitId: u.id, lessonId, session: lessonSession(items, u.sc) });
    };

    const startUnitTest = (u: CourseUnit) => {
        setResult(null);
        setRun({ kind: 'unit', title: t(`اختبار الوحدة · ${u.title}`, `Unit test · ${u.titleEn}`), theme: u.sc, unitId: u.id, session: quizSession(unitTest(u), u.sc) });
    };

    const startLevelTest = (level: Cefr) => {
        setResult(null);
        const items = levelTest(level);
        const theme: Scenario = level === 'A1' ? 'daily' : level === 'A2' ? 'colleagues' : 'meeting';
        setRun({ kind: 'level', title: t(`اختبار المستوى ${level}`, `Level test ${level}`), theme, level, session: quizSession(items, theme) });
    };

    const startPlacement = () => {
        setResult(null);
        setRun({ kind: 'placement', title: t('اختبار تحديد المستوى', 'Placement test'), theme: 'smalltalk', session: quizSession(placementTest(), 'smalltalk') });
    };

    const finish = (outcome: Outcome) => {
        if (!run) return;
        const accuracy = outcome.answered > 0 ? outcome.correct / outcome.answered : 0;
        const at = dayKey();
        if (run.kind === 'lesson' && run.lessonId) {
            props.setCourse({ ...state, lessons: { ...(state.lessons || {}), [run.lessonId]: at } });
        }
        if (run.kind === 'unit' && run.unitId && accuracy >= PASS) {
            props.setCourse({
                ...state,
                units: { ...state.units, [run.unitId]: { score: Math.round(accuracy * 100), at } },
                checkpoints: { ...(state.checkpoints || {}), [gateId(run.unitId)]: { score: Math.round(accuracy * 100), at } },
            });
        }
        if (run.kind === 'level' && run.level && accuracy >= PASS) {
            props.setCourse({ ...state, certs: { ...state.certs, [run.level]: { score: Math.round(accuracy * 100), at } } });
        }
        let placedHere: Cefr | null = null;
        if (run.kind === 'placement') {
            const scored = placementScore(outcome.log || []);
            props.setCourse(withPlacement(state, scored));
            props.onSetLevel(LEVEL_OF[scored.level]);
            placedHere = scored.level;
        }
        setResult({ run, correct: outcome.correct, answered: outcome.answered, placed: placedHere });
    };

    if (speak) {
        const target = speak;
        return (
            <SpeakingPractice
                unit={target}
                onExit={() => setSpeak(null)}
                onDone={(score) => {
                    props.setCourse({
                        ...state,
                        speaking: { ...(state.speaking || {}), [target.id]: { score: Math.round(score * 100), at: dayKey() } },
                    });
                    setSpeak(null);
                }}
            />
        );
    }

    if (flu) {
        const target = flu;
        return (
            <Fluency
                unit={target}
                onExit={() => setFlu(null)}
                onDone={(score) => {
                    props.setCourse({
                        ...state,
                        fluency: { ...(state.fluency || {}), [target.id]: { score: Math.round(score * 100), at: dayKey() } },
                    });
                    setFlu(null);
                }}
            />
        );
    }

    if (conv && !convResult) {
        return (
            <ConversationView
                convo={conv.convo}
                written={conv.written}
                title={t(`محطة الحوار · ${SCENARIOS[conv.convo.sc].ar}`, `Conversation stop · ${SCENARIOS[conv.convo.sc].en}`)}
                onFinish={(r) => {
                    const pct = r.total > 0 ? r.correct / r.total : 0;
                    if (pct >= 0.6) {
                        props.setCourse({
                            ...state,
                            checkpoints: { ...(state.checkpoints || {}), [conv.id]: { score: Math.round(pct * 100), at: dayKey() } },
                        });
                    }
                    setConvResult({ cp: conv, correct: r.correct, total: r.total });
                }}
                onExit={() => setConv(null)}
            />
        );
    }

    if (conv && convResult) {
        const pct = convResult.total > 0 ? convResult.correct / convResult.total : 0;
        const pass = pct >= 0.6;
        return (
            <div className="ls-screen">
                <div className="ls-top">
                    <span />
                    <Wordmark />
                </div>
                <div className="ls-result">
                    <Ring value={pct} />
                    <h1 className="ls-title" style={{ marginTop: 10 }}>
                        {pass ? t('المحطة اتقفلت', 'Stop complete') : t('محتاج تسمعها تاني', 'Hear it again first')}
                    </h1>
                    <p className="ls-lead ls-center">{t(`${ar(convResult.correct)} من ${ar(convResult.total)} — ${pass ? 'الحوار ده كان مراجعة لكل اللي فات.' : 'اسمع الحوار تاني، وبعدين جرّب من جديد.'}`, `${convResult.correct} of ${convResult.total} — ${pass ? 'This dialogue reviewed everything before it.' : 'Hear the dialogue again, then try once more.'}`)}</p>
                </div>
                <Btn
                    wide
                    onClick={() => {
                        setConvResult(null);
                        setConv(null);
                    }}
                >
                    {t('تمام', 'Done')}
                </Btn>
                {!pass ? (
                    <Btn
                        kind="plain"
                        onClick={() => {
                            const again = convResult.cp;
                            setConvResult(null);
                            setConv(null);
                            setTimeout(() => setConv(again), 0);
                        }}
                    >
                        {t('جرّب تاني', 'Try again')}
                    </Btn>
                ) : null}
            </div>
        );
    }

    if (gram && !gramResult) {
        return (
            <GrammarView
                point={gram.point}
                title={gram.unit.title}
                onFinish={(r) => {
                    const pct = r.total > 0 ? r.correct / r.total : 0;
                    props.setCourse({
                        ...state,
                        grammar: { ...(state.grammar || {}), [gram.unit.id]: { score: Math.round(pct * 100), at: dayKey() } },
                    });
                    setGramResult(r);
                }}
                onExit={() => setGram(null)}
            />
        );
    }

    if (gram && gramResult) {
        const pct = gramResult.total > 0 ? gramResult.correct / gramResult.total : 0;
        return (
            <div className="ls-screen">
                <div className="ls-top">
                    <span />
                    <Wordmark />
                </div>
                <div className="ls-result">
                    <Ring value={pct} />
                    <h1 className="ls-title" style={{ marginTop: 10 }}>
                        {pct >= 0.5 ? t('القاعدة اتظبطت', 'The rule landed') : t('محتاج تشوفها تاني', 'Look at it again')}
                    </h1>
                    <p className="ls-lead ls-center">{t(`${ar(gramResult.correct)} من ${ar(gramResult.total)} — ${gram.point.structure.title}`, `${gramResult.correct} of ${gramResult.total} — ${gram.point.structure.title}`)}</p>
                </div>
                <Btn
                    wide
                    onClick={() => {
                        setGramResult(null);
                        setGram(null);
                    }}
                >
                    {t('تمام', 'Done')}
                </Btn>
            </div>
        );
    }

    if (run && !result) {
        return (
            <SessionView2
                session={run.session}
                onAnswer={props.onAnswer}
                onSeen={props.onSeen}
                onFinish={finish}
                onExit={() => setRun(null)}
            />
        );
    }

    if (run && result) {
        const accuracy = result.answered > 0 ? result.correct / result.answered : 0;
        const pass = accuracy >= PASS;
        const placed = run.kind === 'placement' ? result.placed || 'A1' : null;
        return (
            <div className="ls-screen p2-screen">
                <div className="p2-res-hero">
                    <div className={`p2-check-badge ${pass || run.kind === 'placement' ? 'p2-check-ok' : 'p2-check-no'}`}>
                        <Icon name={pass || run.kind === 'placement' ? 'check' : 'close'} size={24} />
                    </div>
                    <div className="p2-res-title">
                        {run.kind === 'placement' ? t(`مستواك ${placed}`, `Your level ${placed}`) : pass ? t('نجحت', 'You passed') : t('محتاج تمرين تاني', 'More practice first')}
                    </div>
                    <p className="p2-res-sub">
                        {t(`${ar(result.correct)} من ${ar(result.answered)}`, `${result.correct} of ${result.answered}`)}
                        {run.kind === 'placement'
                            ? t(` — الخطة بتبدأ من ${placed}، وأول جلسة من أول فصل فيه.`, ` — the plan starts at ${placed}, and your first session comes from the first chapter there.`)
                            : pass
                              ? run.kind === 'unit'
                                  ? t(' الوحدة اتقفلت، واللي بعدها مفتوح.', ' The unit is closed, and the next one is open.')
                                  : run.kind === 'level'
                                    ? t(' شهادتك جاهزة في المنهج.', ' Your certificate is ready in the course.')
                                    : t(' الدرس خلص.', ' The lesson is done.')
                              : t(` لازم ${ar(Math.round(PASS * 100))}٪ عشان تعدي. اللي غلطت فيه هيرجعلك في الجلسة الجاية.`, ` You need ${Math.round(PASS * 100)}% to pass. What you missed comes back in the next session.`)}
                    </p>
                </div>
                <button type="button" className="p2-cta" onClick={() => { setResult(null); setRun(null); }}>
                    {t('تمام', 'Done')}
                </button>
                {!pass && run.kind !== 'placement' ? (
                    <button
                        type="button"
                        className="p2-link"
                        onClick={() => {
                            const again = run;
                            setResult(null);
                            setRun(null);
                            setTimeout(() => setRun(again), 0);
                        }}
                    >
                        {t('جرّب تاني', 'Try again')}
                    </button>
                ) : null}
            </div>
        );
    }

    if (unit) {
        const doneLessons = unit.lessons.filter((l) => Boolean((state.lessons || {})[l.id])).length;
        return (
            <ChapterView
                unit={unit}
                doneLessons={doneLessons}
                totalLessons={unit.lessons.length}
                speakingDone={Boolean((state.speaking || {})[unit.id])}
                fluencyDone={Boolean((state.fluency || {})[unit.id])}
                grammarScore={((state.grammar || {})[unit.id] || {}).score ?? null}
                testScore={((state.checkpoints || {})[gateId(unit.id)] || {}).score ?? null}
                onLesson={(lessonId) => {
                    const l = unit.lessons.find((x) => x.id === lessonId);
                    if (l) startLesson(unit, l.id, l.items, l.title);
                }}
                onGrammar={() => {
                    setGramResult(null);
                    setGram({ point: grammarForUnit(unit), unit });
                }}
                onSpeaking={() => setSpeak(unit)}
                onFluency={() => setFlu(unit)}
                onTest={() => startUnitTest(unit)}
                onConversation={
                    (() => {
                        const cp = checkpointsOfLevel(unit.level).find((c) => c.unitId === unit.id);
                        return cp ? () => setConv(cp) : undefined;
                    })()
                }
                conversationDone={(() => { const cp = checkpointsOfLevel(unit.level).find((c) => c.unitId === unit.id); return cp ? Boolean((state.checkpoints || {})[cp.id]) : false; })()}
                onBack={() => setOpenUnit(null)}
            />
        );
    }

    if (false && unit) {
        return (
            <div className="ls-screen">
                <div className="ls-top">
                    <button type="button" className="ls-iconbtn" onClick={() => setOpenUnit(null)} aria-label="رجوع">
                        <Icon name="back" size={16} />
                    </button>
                    <Wordmark sub={`المستوى ${unit.level}`} />
                </div>

                <div className="ls-ask">
                    <span className="ls-label">{lessonsLabel(unit.lessons.length)}</span>
                    <h1 className="ls-display">{unit.title}</h1>
                    <p className="ls-lead">{unit.canDo}</p>
                </div>

                <div className="ls-list">
                    {unit.lessons.map((lesson, i) => {
                        const done = Boolean((state.lessons || {})[lesson.id]);
                        return (
                            <button
                                key={lesson.id}
                                type="button"
                                className="ls-topic"
                                style={{ border: '1px solid var(--line)', background: '#fff', width: '100%', textAlign: 'right', fontFamily: 'inherit' }}
                                onClick={() => startLesson(unit, lesson.id, lesson.items, lesson.title)}
                            >
                                <span style={{ display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'flex-start' }}>
                                    <span className="ls-topic-name">{lesson.title}</span>
                                    <span className="ls-note">{`${drillsPhrase(lesson.items.length)} · ${lesson.preview}`}</span>
                                </span>
                                <span className="ls-topic-count">{done ? '✓' : '›'}</span>
                            </button>
                        );
                    })}
                </div>

                <div style={{ marginTop: 16 }}>
                    {(() => {
                        const g = grammarForUnit(unit);
                        const done = (state.grammar || {})[unit.id];
                        return (
                            <button
                                type="button"
                                className="ls-topic"
                                style={{ width: '100%', textAlign: 'right', fontFamily: 'inherit', background: done ? 'var(--paper-2)' : '#fff', marginBottom: 8 }}
                                onClick={() => {
                                    setGramResult(null);
                                    setGram({ point: g, unit });
                                }}
                            >
                                <span style={{ display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'flex-start' }}>
                                    <span className="ls-topic-name">{`قواعد · ${g.structure.title}`}</span>
                                    <span className="ls-note">{`${drillsPhrase(g.drills.length)} · قاعدة الوحدة`}</span>
                                </span>
                                <span className="ls-topic-count">{done ? `${done.score}٪` : '›'}</span>
                            </button>
                        );
                    })()}
                    <button
                        type="button"
                        className="ls-topic"
                        style={{ width: '100%', textAlign: 'right', fontFamily: 'inherit', background: (state.speaking || {})[unit.id] ? 'var(--paper-2)' : '#fff', marginBottom: 8 }}
                        onClick={() => setSpeak(unit)}
                    >
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'flex-start' }}>
                            <span className="ls-topic-name">تدريب النطق</span>
                            <span className="ls-note">اسمع الجملة وقولها، والتطبيق يسمعك</span>
                        </span>
                        <span className="ls-topic-count">{(state.speaking || {})[unit.id] ? `${(state.speaking || {})[unit.id].score}٪` : '›'}</span>
                    </button>
                    <button
                        type="button"
                        className="ls-topic"
                        style={{ width: '100%', textAlign: 'right', fontFamily: 'inherit', background: (state.fluency || {})[unit.id] ? 'var(--paper-2)' : '#fff', marginBottom: 8 }}
                        onClick={() => setFlu(unit)}
                    >
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'flex-start' }}>
                            <span className="ls-topic-name">تطوير الطلاقة</span>
                            <span className="ls-note">دقيقة واحدة، تقول الجملة من العربي</span>
                        </span>
                        <span className="ls-topic-count">{(state.fluency || {})[unit.id] ? `${(state.fluency || {})[unit.id].score}٪` : '›'}</span>
                    </button>
                    <Btn wide kind={state.units[unit.id] ? 'soft' : 'primary'} onClick={() => startUnitTest(unit)}>
                        {state.units[unit.id] ? `أعد بوابة الفصل (${state.units[unit.id].score}٪)` : 'بوابة الفصل'}
                    </Btn>
                </div>
                <Btn kind="plain" onClick={() => setOpenUnit(null)}>
                    رجوع للمنهج
                </Btn>
            </div>
        );
    }

    return (
        <LadderView
            course={state}
            level={showLevel}
            onLevel={(l) => setLvl(l)}
            onOpen={(id) => setOpenUnit(id)}
            onLevelTest={() => startLevelTest(showLevel)}
            onPlacement={() => startPlacement()}
            certScore={((state.certs || {})[showLevel] || {}).score ?? null}
            onBack={props.onBack}
        />
    );


    return (
        <div className="ls-screen">
            <div className="ls-top">
                <button type="button" className="ls-iconbtn" onClick={props.onBack} aria-label={t('رجوع', 'Back')}>
                    <Icon name="back" size={16} />
                </button>
                <Wordmark />
            </div>

            <div className="ls-ask">
                <span className="ls-label">{t('المنهج', 'Course')}</span>
                <h1 className="ls-display">{t('من A1 إلى C2', 'A1 to C2')}</h1>
                <p className="ls-lead">{t(`${ar(week.done)} من ${ar(week.goal)} جلسات الأسبوع. كل وحدة دروس قصيرة وبعدها اختبار.`, `${week.done} of ${week.goal} sessions this week. Each unit is short lessons, then a test.`)}</p>
            </div>

            <div className="ls-pill" style={{ alignSelf: 'flex-start' }}>{t(`هدف الأسبوع: ${ar(week.done)}/${ar(week.goal)}`, `This week: ${week.done}/${week.goal}`)}</div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 18, marginTop: 14 }}>
                {CEFR.map((level) => {
                    const units = orderedUnits(level.key);
                    const progress = levelProgress(state, level.key);
                    const cert = state.certs[level.key];
                    const ready = certificateReady(state, level.key);
                    const locked = level.lv === null;
                    const isHere = here === level.key;
                    const expanded = openLevels[level.key] ?? isHere;
                    return (
                        <div key={level.key} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <button
                                type="button"
                                onClick={() => setOpenLevels({ ...openLevels, [level.key]: !expanded })}
                                style={{
                                    display: 'flex',
                                    alignItems: 'baseline',
                                    justifyContent: 'space-between',
                                    gap: 8,
                                    background: 'transparent',
                                    border: 0,
                                    padding: 0,
                                    fontFamily: 'inherit',
                                    cursor: 'pointer',
                                    textAlign: 'right',
                                }}
                            >
                                <span style={{ fontSize: 15.5, fontWeight: 700 }}>{t(level.label, level.labelEn)}</span>
                                <span className="ls-topic-count">{`${placedPast(state, level.key) ? t('عدّيت من هنا', 'started past here') : `${ar(progress.done)}/${ar(progress.total)}`}  ${expanded ? '▾' : '▸'}`}</span>
                            </button>
                            <p className="ls-note" style={{ marginTop: -2 }}>{t(level.canDo, level.canDoEn)}</p>
                            {locked ? null : (
                                <>
                                    <div className="ls-bar">
                                        <div className="ls-bar-fill" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
                                    </div>
                                    {isHere ? <span className="ls-pill ls-pill-solid" style={{ alignSelf: 'flex-start' }}>{t('أنت هنا', 'You are here')}</span> : null}
                                    {expanded ? <div className="ls-list" style={{ marginTop: 4 }}>
                                        {units.map((u, ui) => {
                                            const done = state.units[u.id];
                                            const open = unitOpen(state, level.key, u.id);
                                            const prev = previousUnit(level.key, u.id);
                                            return (
                                                <button
                                                    key={u.id}
                                                    type="button"
                                                    className="ls-topic"
                                                    style={{ width: '100%', textAlign: 'right', fontFamily: 'inherit', background: done ? 'var(--paper-2)' : '#fff', opacity: open ? 1 : 0.55 }}
                                                    onClick={() => {
                                                        if (!open) {
                                                            setBlocked(prev ? t(`الفصل ده مقفول. عدّي بوابة «${prev.title}» الأول.`, `This chapter is locked. Pass the gate for "${prev.titleEn}" first.`) : t('الفصل ده مقفول.', 'This chapter is locked.'));
                                                            return;
                                                        }
                                                        setBlocked(null);
                                                        setOpenUnit(u.id);
                                                    }}
                                                >
                                                    <span style={{ display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'flex-start' }}>
                                                        <span className="ls-topic-name">{t(`${ar(ui + 1)}. ${u.title}`, `${ui + 1}. ${u.titleEn}`)}</span>
                                                        <span className="ls-note">{open ? `${lessonsPhrase(u.lessons.length)} · ${t(SCENARIOS[u.sc].hint, SCENARIOS[u.sc].hintEn)}` : t('مقفول لحد ما تعدّي بوابة اللي قبله', 'locked until you pass the gate before it')}</span>
                                                    </span>
                                                    <span className="ls-topic-count">{done ? t(`${ar(done.score)}٪`, `${done.score}%`) : open ? '›' : t('مقفول', 'locked')}</span>
                                                </button>
                                            );
                                        })}
                                        {blocked ? <p className="ls-note" style={{ color: '#b3261e', fontWeight: 600 }}>{blocked}</p> : null}
                                    </div> : null}
                                    {(() => {
                                        const cps = checkpointsOfLevel(level.key);
                                        if (!cps.length) return null;
                                        return (
                                            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                                                <span className="ls-label">{t('محطات الحوار', 'Conversation stops')}</span>
                                                {cps.map((cp, cpi) => {
                                                    const done = checkpointDone(state, cp.id);
                                                    return (
                                                        <button
                                                            key={cp.id}
                                                            type="button"
                                                            className="ls-topic"
                                                            style={{ width: '100%', textAlign: 'right', fontFamily: 'inherit', background: done ? 'var(--paper-2)' : '#fff' }}
                                                            onClick={() => {
                                                                setConvResult(null);
                                                                setConv(cp);
                                                            }}
                                                        >
                                                            <span style={{ display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'flex-start' }}>
                                                                <span className="ls-topic-name">{t(`حوار ${ar(cpi + 1)} · ${SCENARIOS[cp.convo.sc].ar}`, `Dialogue ${cpi + 1} · ${SCENARIOS[cp.convo.sc].en}`)}</span>
                                                                <span className="ls-note">{`${lessonsPhrase(cp.lessonIds.length)} · ${t('أسئلة على الحوار · جملة تقولها بصوتك', 'questions on the dialogue · one line you say out loud')}`}</span>
                                                            </span>
                                                            <span className="ls-topic-count">{done ? `${(state.checkpoints || {})[cp.id].score}٪` : '›'}</span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        );
                                    })()}
                                    {ready && !cert ? (
                                        <Btn kind="saffron" wide onClick={() => startLevelTest(level.key)}>
                                            {t(`اختبار المستوى ${level.key}`, `Level test ${level.key}`)}
                                        </Btn>
                                    ) : null}
                                    {cert ? (
                                        <div style={{ border: '1px solid var(--line-strong)', borderTop: '3px solid var(--saffron)', borderRadius: 16, padding: 16, background: '#fff' }}>
                                            <span className="ls-label">{t(CERT_TITLE, CERT_TITLE_EN)}</span>
                                            <p style={{ margin: '6px 0 2px', fontSize: 17, fontWeight: 700 }}>{t(`المستوى ${level.key}`, `Level ${level.key}`)}</p>
                                            <p className="ls-note" style={{ margin: 0 }}>{t(`${CERT_ISSUER} · ${arDate(cert.at)} · ${ar(cert.score)}٪`, `Lisan — English every day · ${arDate(cert.at)} · ${cert.score}%`)}</p>
                                        </div>
                                    ) : null}
                                </>
                            )}
                        </div>
                    );
                })}
            </div>

            <div style={{ marginTop: 18 }}>
                <Btn wide kind="soft" onClick={startPlacement}>
                    {t('مش عارف مستواك؟ اختبره', 'Not sure of your level? Test it')}
                </Btn>
            </div>
            <Btn kind="plain" onClick={props.onBack}>
                {t('رجوع', 'Back')}
            </Btn>
        </div>
    );
}
