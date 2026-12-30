// The three activities every chapter carries before its gate:
// speaking practice (say the chapter's lines and be heard), developing fluency
// (fast retrieval against the clock), and the checkpoint itself, which lives in
// CourseView because it reuses the quiz runner.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { sentenceById, wordById } from './content';
import type { CourseUnit } from './course';
import { canJudge, judge, listenOnce, verdictLine, verdictTone } from './pronounce';
import type { Verdict } from './pronounce';
import { speak } from './speech';
import { Icon, StepBar, Feedback } from './ui';

type Line = { id: string; en: string; ar: string };

function linesOf(unit: CourseUnit): Line[] {
    const out: Line[] = [];
    for (const id of unit.items) {
        const s = sentenceById.get(id);
        if (s) {
            out.push({ id, en: s.en, ar: s.ar });
            continue;
        }
        const w = wordById.get(id);
        if (w) out.push({ id, en: w.ex || w.w, ar: w.exAr || w.ar });
    }
    return out;
}

/** Speaking practice: listen, then say the line and be judged on it. */
export function SpeakingPractice(props: { unit: CourseUnit; onDone: (score: number) => void; onExit: () => void }) {
    const lines = useMemo(() => {
        const all = linesOf(props.unit);
        const picked = all.slice(0, 8);
        return picked.length ? picked : all;
    }, [props.unit]);
    const [i, setI] = useState(0);
    const [busy, setBusy] = useState(false);
    const [verdict, setVerdict] = useState<Verdict | null>(null);
    const [passed, setPassed] = useState(0);
    const [said, setSaid] = useState(0);

    const line = lines[i];
    const last = i >= lines.length - 1;

    const next = (ok: boolean) => {
        const p = passed + (ok ? 1 : 0);
        const s = said + 1;
        setPassed(p);
        setSaid(s);
        setVerdict(null);
        if (last) {
            props.onDone(lines.length ? p / lines.length : 0);
            return;
        }
        setI(i + 1);
    };

    const record = async () => {
        if (busy || !line) return;
        setBusy(true);
        setVerdict(null);
        const heard = await listenOnce();
        setBusy(false);
        if (!heard.ok) {
            setVerdict({ kind: 'cannot', reason: heard.reason });
            return;
        }
        const v = judge(line.en, heard.text);
        setVerdict(v);
        if (verdictTone(v) === 'ok') setPassed((x) => x + 1);
        setSaid((x) => x + 1);
    };

    if (!line) {
        return (
            <div className="ls-screen p2-screen">
                <p className="p2-well-lead">الوحدة دي مفيهاش جُمل تتقال.</p>
                <button type="button" className="p2-cta" onClick={() => props.onDone(1)}>
                    تمام
                </button>
            </div>
        );
    }

    const tone = verdict ? verdictTone(verdict) : 'ok';

    return (
        <div className="ls-screen p2-sess">
            <StepBar onClose={props.onExit} total={lines.length} index={i} />

            <div className="p2-sess-kind">
                <span className="p2-kind-chip">قول بصوتك</span>
                <span className="p2-sess-theme">{said > 0 ? `قلت ${said} من ${lines.length} · عدّت ${passed}` : 'اسمعها الأول، وبعدين قولها'}</span>
            </div>

            <div className="p2-sess-body">
                <div className="p2-well">
                    <div className="p2-sentence" style={{ fontSize: 21, direction: 'ltr', textAlign: 'right' }}>{line.en}</div>
                    <div className="p2-sentence-ar">{line.ar}</div>
                    <div style={{ marginTop: 12 }}>
                        <button type="button" className="p2-audio-btn" onClick={() => speak(line.en, 1, true)}>
                            <Icon name="sound" size={15} /> اسمعها الأول
                        </button>
                    </div>
                </div>

                {canJudge ? (
                    <button
                        type="button"
                        className="p2-cta"
                        style={{ marginTop: 0 }}
                        disabled={busy}
                        onClick={record}
                    >
                        {busy ? 'بسمعك…' : verdict ? 'جرّب تاني' : 'اضغط واتكلم'}
                    </button>
                ) : (
                    <p className="p2-plan-note">الجهاز مش بيدعم سماع الكلام. قولها لنفسك بصوت عالي، وبعدين عدّي.</p>
                )}

                {verdict ? <Feedback ok={tone === 'ok'} text={verdictLine(verdict)} /> : null}
            </div>

            <div className="p2-sess-foot">
                <button
                    type="button"
                    className="p2-cta"
                    style={{ marginTop: 0 }}
                    onClick={() => next(Boolean(verdict && tone === 'ok'))}
                >
                    التالي
                </button>
            </div>
        </div>
    );
}

/** Developing fluency: the chapter's own lines against a clock, recalled from the
 *  Arabic, not recognised from the English. */
export function Fluency(props: { unit: CourseUnit; onDone: (score: number) => void; onExit: () => void }) {
    const queue = useMemo(() => {
        const all = linesOf(props.unit);
        const shuffled = [...all].sort(() => Math.random() - 0.5);
        return shuffled.slice(0, 12);
    }, [props.unit]);
    const [i, setI] = useState(0);
    const [left, setLeft] = useState(60);
    const [known, setKnown] = useState(0);
    const [shown, setShown] = useState(false);
    const [done, setDone] = useState(false);
    const finishRef = useRef(false);

    useEffect(() => {
        if (done) return;
        const t = setInterval(() => setLeft((x) => {
            if (x <= 1) {
                clearInterval(t);
                return 0;
            }
            return x - 1;
        }), 1000);
        return () => clearInterval(t);
    }, [done]);

    useEffect(() => {
        if (left === 0 && !finishRef.current) {
            finishRef.current = true;
            setDone(true);
        }
    }, [left]);

    const total = queue.length;
    const line = queue[i];

    const finish = (k: number) => {
        props.onDone(total ? k / total : 0);
    };

    if (done || !line) {
        const score = total ? known / total : 0;
        return (
            <div className="ls-screen p2-screen">
                <div className="p2-res-hero">
                    <div className="p2-res-num">{`${known} من ${total}`}</div>
                    <div className="p2-res-title">الطلاقة خلصت</div>
                    <p className="p2-res-sub">السرعة بتيجي من التكرار. جرّبها تاني بكرة وهي أسهل.</p>
                </div>
                <button type="button" className="p2-cta" onClick={() => finish(known)}>
                    تمام
                </button>
            </div>
        );
    }

    const step = (ok: boolean) => {
        const k = known + (ok ? 1 : 0);
        setKnown(k);
        setShown(false);
        if (i + 1 >= total) {
            setDone(true);
            return;
        }
        setI(i + 1);
    };

    return (
        <div className="ls-screen p2-sess">
            <StepBar onClose={props.onExit} total={total} index={i} count={`${left} ثانية`} />

            <div className="p2-sess-kind">
                <span className="p2-kind-chip">قول بالإنجليزي</span>
                <span className="p2-sess-theme">{known > 0 ? `عرفت ${known} من ${total}` : 'الوقت بيعدّ'}</span>
            </div>

            <div className="p2-sess-body">
                <div className="p2-well">
                    <p className="p2-well-lead">قولها من دماغك، وبعدين شوف صح ولا لأ.</p>
                    <div className="p2-sentence" style={{ direction: 'rtl', textAlign: 'right', fontFamily: 'var(--font-ar)', fontSize: 21, fontWeight: 600 }}>
                        {line.ar}
                    </div>
                    {shown ? <div className="p2-sentence" style={{ marginTop: 10, direction: 'ltr', textAlign: 'right', fontWeight: 600 }}>{line.en}</div> : null}
                    <div style={{ marginTop: 12 }}>
                        <button type="button" className="p2-audio-btn" onClick={() => speak(line.en, 1, true)}>
                            <Icon name="sound" size={15} /> اسمعها
                        </button>
                    </div>
                </div>

                {shown ? (
                    <div className="p2-opts">
                        <button type="button" className="p2-opt" onClick={() => step(true)}>
                            <span>عرفتها</span>
                            <span className="p2-opt-mark" />
                        </button>
                        <button type="button" className="p2-opt" onClick={() => step(false)}>
                            <span>مش عارف</span>
                            <span className="p2-opt-mark" />
                        </button>
                    </div>
                ) : null}
            </div>

            <div className="p2-sess-foot">
                {shown ? null : (
                    <button type="button" className="p2-cta" style={{ marginTop: 0 }} onClick={() => setShown(true)}>
                        شوف الإجابة
                    </button>
                )}
            </div>
        </div>
    );
}
