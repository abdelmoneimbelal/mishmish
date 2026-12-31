import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ar } from './numbers';
import { t, useLang } from './chrome';
import { useLocalState } from '@instinct/files';
import { speak, speechSupported, primeSpeech, stopSpeech } from './speech';
import { canJudge, judge, listenOnce, verdictLine, verdictTone } from './pronounce';
import type { Verdict } from './pronounce';

export function useSaved<T>(key: string, initial: T) {
    const [stored, setStored, saved] = useLocalState<T>(key, initial) as any;
    const [mem, setMem] = useState<T | null>(null);
    const ready = Boolean(saved && saved.ready);
    const value = (mem !== null ? mem : stored !== undefined && stored !== null ? stored : initial) as T;
    const set = useCallback(
        (next: T) => {
            setMem(next);
            if (ready) setStored(next);
        },
        [ready, setStored]
    );
    return { value, set, ready };
}

export function Icon(props: { name: 'close' | 'play' | 'pause' | 'mic' | 'stop' | 'check' | 'back' | 'sound' | 'slow' | 'flame' | 'lock' | 'chevron' | 'calendar'; size?: number }) {
    const s = props.size || 18;
    const common = { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
    switch (props.name) {
        case 'close':
            return <svg {...common}><path d="M6 6l12 12M18 6L6 18" /></svg>;
        case 'play':
            return <svg {...common} fill="currentColor" stroke="none"><path d="M8 5.5v13l11-6.5z" /></svg>;
        case 'pause':
            return <svg {...common} fill="currentColor" stroke="none"><rect x="7" y="5" width="3.4" height="14" rx="1" /><rect x="13.6" y="5" width="3.4" height="14" rx="1" /></svg>;
        case 'mic':
            return <svg {...common}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>;
        case 'stop':
            return <svg {...common} fill="currentColor" stroke="none"><rect x="7" y="7" width="10" height="10" rx="2" /></svg>;
        case 'check':
            return <svg {...common}><path d="M4.5 12.5l5 5 10-11" /></svg>;
        case 'back':
            return <svg {...common}><path d="M15 5l-7 7 7 7" /></svg>;
        case 'sound':
            return <svg {...common}><path d="M4 9.5h3.2L12 5.5v13L7.2 14.5H4z" /><path d="M16 9a4.2 4.2 0 0 1 0 6" /></svg>;
        case 'flame':
            return (
                <svg {...common}>
                    <path d="M12 2.8c3 3.4 1.2 5 2.6 7 1.1 1.6 2.4 2.8 2.4 5.2a5 5 0 0 1-10 0c0-1.8.8-3.3 2-4.6 1.2-1.3 2.4-2.9 2.4-4.9 0-1-.2-1.9-.4-2.7z" />
                </svg>
            );
        case 'lock':
            return (
                <svg {...common}>
                    <rect x="5" y="11" width="14" height="9" rx="2.5" />
                    <path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3" />
                </svg>
            );
        case 'chevron':
            return <svg {...common}><path d="M14 6l-6 6 6 6" /></svg>;
        case 'calendar':
            return (
                <svg {...common}>
                    <rect x="4" y="5.5" width="16" height="14" rx="2.5" />
                    <path d="M8 3.5v4M16 3.5v4M4 10h16" />
                </svg>
            );
        case 'review':
            return (
                <svg {...common}>
                    <path d="M19 12a7 7 0 1 1-2.1-5" />
                    <path d="M19.4 4.6v3.8h-3.8" />
                </svg>
            );
        case 'chart':
            return (
                <svg {...common}>
                    <path d="M5 19V9M12 19V5M19 19v-6" />
                </svg>
            );
        case 'person':
            return (
                <svg {...common}>
                    <circle cx="12" cy="8.4" r="3.6" />
                    <path d="M4.8 20c.7-3.6 3.6-5.6 7.2-5.6s6.5 2 7.2 5.6" />
                </svg>
            );
        case 'home':
            return (
                <svg {...common}>
                    <path d="M4 11.2 12 4.6l8 6.6" />
                    <path d="M6.4 10.2v9.2h11.2v-9.2" />
                </svg>
            );
        case 'settings':
            return (
                <svg {...common}>
                    <circle cx="12" cy="12" r="3" />
                    <path d="M12 3.2v2.2M12 18.6v2.2M4.8 12H7M17 12h2.2M6.9 6.9l1.6 1.6M15.5 15.5l1.6 1.6M17.1 6.9l-1.6 1.6M8.5 15.5l-1.6 1.6" />
                </svg>
            );
        case 'slow':
            return <svg {...common}><path d="M4 12h6M4 8h4M4 16h4" /><circle cx="17" cy="12" r="4" /><path d="M17 10v2.4l1.6 1" /></svg>;
        default:
            return null;
    }
}

export function Btn(props: { children: React.ReactNode; onClick?: () => void; kind?: 'primary' | 'soft' | 'ghost' | 'plain' | 'saffron'; wide?: boolean; disabled?: boolean }) {
    const cls = `ls-btn ls-btn-${props.kind || 'primary'}${props.wide ? ' ls-btn-wide' : ''}`;
    return (
        <button type="button" className={cls} onClick={props.onClick} disabled={props.disabled}>
            {props.children}
        </button>
    );
}

export function Wordmark(props: { sub?: string }) {
    return (
        <div className="ls-brand">
            <span className="ls-brand-mark">م</span>
            <span>
                <span className="ls-brand-word">مشمش</span>
                {props.sub ? (
                    <>
                        <br />
                        <span className="ls-brand-sub">{props.sub}</span>
                    </>
                ) : null}
            </span>
        </div>
    );
}

export function SpeechCheck(props: { sentence: string }) {
    const [busy, setBusy] = useState(false);
    const [verdict, setVerdict] = useState<Verdict | null>(null);
    if (!canJudge) return null;
    const run = async () => {
        if (busy) return;
        setBusy(true);
        setVerdict(null);
        const heard = await listenOnce();
        setBusy(false);
        setVerdict(heard.ok ? judge(props.sentence, heard.text) : { kind: 'cannot', reason: heard.reason });
    };
    const tone = verdict ? verdictTone(verdict) : 'ok';
    return (
        <div className="ls-speechcheck">
            <button type="button" className="ls-speechcheck-btn" onClick={run} disabled={busy}>
                <Icon name="mic" size={15} /> {busy ? t('بسمعك…', 'Listening…') : t('قولها والتطبيق يسمعك', 'Say it and the app listens')}
            </button>
            {verdict ? <p className={`ls-speechcheck-line ls-speechcheck-${tone}`}>{verdictLine(verdict)}</p> : null}
        </div>
    );
}

/** One control for one sound: play and pause in the same place, a waveform that
 *  follows the real playback position, the timer in the same row, and the slow
 *  speed as a toggle inside it rather than a second play button. Every screen
 *  that plays audio uses this, so nothing offers two players for one sound. */
export function AudioRow(props: { text: string; compact?: boolean }) {
    const [playing, setPlaying] = React.useState(false);
    const [slow, setSlow] = React.useState(false);
    const [elapsed, setElapsed] = React.useState(0);
    const started = React.useRef(0);
    const timer = React.useRef<number | null>(null);
    const speed = slow ? 0.62 : 1;
    // how long this sentence takes at this speed, from its length: the timer and
    // the bars both run against it, and both stop when the voice stops
    const words = props.text.trim().split(/\s+/).length;
    const total = Math.max(1.2, (words / 2.6) / speed);

    const clear = () => {
        if (timer.current !== null) {
            window.clearInterval(timer.current);
            timer.current = null;
        }
    };

    React.useEffect(() => () => {
        clear();
        stopSpeech();
    }, []);

    const stop = () => {
        clear();
        stopSpeech();
        setPlaying(false);
        // a paused sound has no progress to show: the bars go quiet with it
        setElapsed(0);
    };

    const play = () => {
        if (playing) {
            stop();
            return;
        }
        const ok = speak(props.text, speed as 1);
        if (!ok) return;
        started.current = Date.now();
        setElapsed(0);
        setPlaying(true);
        clear();
        timer.current = window.setInterval(() => {
            const t = (Date.now() - started.current) / 1000;
            const stillTalking = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis.speaking : false;
            setElapsed(Math.min(t, total));
            if (!stillTalking && t > 0.4) {
                clear();
                setPlaying(false);
                setElapsed(0);
            }
        }, 120);
    };

    if (!speechSupported) {
        return <p className="ls-note">الصوت مش متاح على الجهاز ده. الكلام مكتوب قدامك.</p>;
    }

    const bars = 22;
    const at = Math.min(1, elapsed / total);
    const mm = Math.floor(elapsed / 60);
    const ss = Math.floor(elapsed % 60);

    return (
        <div className={`ls-audio ls-audio-live${playing ? ' ls-audio-on' : ''}`}>
            <button
                type="button"
                className="ls-audio-play"
                onClick={play}
                aria-label={playing ? t('وقّف الصوت', 'Stop the audio') : t('اسمع الجملة', 'Play the sentence')}
                aria-pressed={playing}
            >
                <Icon name={playing ? 'pause' : 'play'} size={15} />
                <span>{playing ? t('وقّف', 'Stop') : t('اسمع', 'Play')}</span>
            </button>
            <div className="ls-audio-wave" aria-hidden="true">
                {Array.from({ length: bars }, (_, i) => {
                    const h = 4 + ((i * 7 + 3) % 5) * 2.4;
                    const passed = i / bars <= at;
                    return <span key={i} style={{ height: `${h}px` }} className={passed && playing ? 'ls-audio-bar-on' : ''} />;
                })}
            </div>
            <span className="ls-audio-time ls-num">{`${ar(mm)}:${ar(String(ss).padStart(2, '0'))}`}</span>
            <button
                type="button"
                className={`ls-audio-speed${slow ? ' ls-audio-speed-on' : ''}`}
                onClick={() => { setSlow(!slow); if (playing) stop(); }}
                aria-pressed={slow}
            >
                أبطأ
            </button>
        </div>
    );
}

export function Segments(props: { total: number; done: number }) {
    const items = [];
    for (let i = 0; i < props.total; i++) {
        items.push(<span key={i} className={`ls-progress-seg${i < props.done ? ' ls-progress-seg-on' : ''}`} />);
    }
    return (
        <div className="ls-progress" style={{ flex: 1 }} aria-label={`تمرين ${Math.min(props.done + 1, props.total)} من ${props.total}`}>
            {items}
        </div>
    );
}

export function Ring(props: { value: number; size?: number; label?: string }) {
    const size = props.size || 156;
    const r = size / 2 - 9;
    const c = 2 * Math.PI * r;
    const shown = props.value;
    return (
        <div className="ls-ring" style={{ width: size, height: size }}>
            <svg width={size} height={size}>
                <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(23,21,18,0.10)" strokeWidth="2" fill="none" />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    stroke="#171512"
                    strokeWidth="2"
                    fill="none"
                    strokeLinecap="butt"
                    strokeDasharray={c}
                    strokeDashoffset={c - (c * Math.min(1, Math.max(0, shown)))}
                    style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(0.22,0.9,0.28,1)' }}
                />
            </svg>
            <div className="ls-ring-num">
                <span className="ls-ring-big">{ar(Math.round(props.value * 100))}٪</span>
                <span className="ls-ring-small">{props.label || t('صح', 'Correct')}</span>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Recording — the same pattern as the voice bubble in the Xcutify app */
/* ------------------------------------------------------------------ */

type RecState = 'idle' | 'asking' | 'recording' | 'ready' | 'denied' | 'unsupported';

const BARS = 34;

function fmt(sec: number): string {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    // his numerals everywhere, including the length of his own recording
    return `${ar(m)}:${ar(`${s}`.padStart(2, '0'))}`;
}

const nativeVoice = typeof window !== 'undefined' ? (window as any).AndroidVoice : null;

export function Recorder(props: { sentence: string }) {
    const [state, setState] = useState<RecState>('idle');
    const [levels, setLevels] = useState<number[]>(() => new Array(BARS).fill(4));
    const [seconds, setSeconds] = useState(0);
    const [url, setUrl] = useState<string | null>(null);
    const [playing, setPlaying] = useState(false);
    const [deniedOnce, setDeniedOnce] = useState(false);

    const rec = useRef<any>(null);
    const stream = useRef<any>(null);
    const chunks = useRef<any[]>([]);
    const audioCtx = useRef<any>(null);
    const analyser = useRef<any>(null);
    const raf = useRef<number | null>(null);
    const tick = useRef<any>(null);
    const audio = useRef<HTMLAudioElement | null>(null);
    const levelsRef = useRef<number[]>(new Array(BARS).fill(4));

    useEffect(() => {
        primeSpeech();
        if (nativeVoice) {
            const w = window as any;
            w.__voiceOnState = (next: string) => {
                if (next === 'recording') {
                    setState('recording');
                    setSeconds(0);
                    tick.current = setInterval(() => setSeconds((x) => x + 1), 1000);
                } else if (next === 'denied') {
                    if (tick.current) clearInterval(tick.current);
                    setDeniedOnce(true);
                    setState('denied');
                } else if (next === 'error') {
                    if (tick.current) clearInterval(tick.current);
                    setState('unsupported');
                }
            };
            w.__voiceOnResult = (base64: string, durationMs: number) => {
                if (tick.current) clearInterval(tick.current);
                const seconds = Math.max(1, Math.round(durationMs / 1000));
                setSeconds(seconds);
                const peaks = new Array(BARS).fill(4).map((_, i) => 4 + Math.round(9 * Math.abs(Math.sin(i * 1.7 + seconds))));
                levelsRef.current = peaks;
                setLevels(peaks);
                setUrl(`data:audio/mp4;base64,${base64}`);
                setState('ready');
            };
        }
        return () => {
            if (raf.current) cancelAnimationFrame(raf.current);
            if (tick.current) clearInterval(tick.current);
            if (stream.current) stream.current.getTracks().forEach((t: any) => t.stop());
            if (audioCtx.current && audioCtx.current.close) audioCtx.current.close();
        };
    }, []);

    const stopTracks = () => {
        if (stream.current) {
            stream.current.getTracks().forEach((t: any) => t.stop());
            stream.current = null;
        }
        if (raf.current) {
            cancelAnimationFrame(raf.current);
            raf.current = null;
        }
        if (tick.current) {
            clearInterval(tick.current);
            tick.current = null;
        }
        if (audioCtx.current && audioCtx.current.close) {
            try {
                audioCtx.current.close();
            } catch {
                /* already closed */
            }
            audioCtx.current = null;
        }
    };

    const sample = () => {
        if (!analyser.current) return;
        const data = new Uint8Array(analyser.current.frequencyBinCount);
        analyser.current.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
            const v = (data[i] - 128) / 128;
            sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        const level = Math.max(4, Math.min(30, Math.round(rms * 150)));
        const next = [...levelsRef.current.slice(1), level];
        levelsRef.current = next;
        setLevels(next);
        raf.current = requestAnimationFrame(sample);
    };

    const start = async () => {
        setDeniedOnce(false);
        setState('asking');
        if (nativeVoice) {
            setUrl(null);
            setSeconds(0);
            try {
                nativeVoice.start();
            } catch {
                setState('unsupported');
            }
            return;
        }
        setUrl(null);
        setSeconds(0);
        levelsRef.current = new Array(BARS).fill(4);
        setLevels(levelsRef.current);
        try {
            const md = (navigator as any).mediaDevices;
            if (!md || !md.getUserMedia) {
                setState('unsupported');
                return;
            }
            const s = await md.getUserMedia({ audio: true });
            stream.current = s;
            const MR = (window as any).MediaRecorder;
            if (!MR) {
                stopTracks();
                setState('unsupported');
                return;
            }
            chunks.current = [];
            const r = new MR(s);
            r.ondataavailable = (e: any) => {
                if (e.data && e.data.size) chunks.current.push(e.data);
            };
            r.onstop = () => {
                const type = chunks.current[0] ? chunks.current[0].type : 'audio/webm';
                const blob = new Blob(chunks.current, { type });
                setUrl(URL.createObjectURL(blob));
                stopTracks();
                setState('ready');
            };
            rec.current = r;
            const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
            if (AC) {
                const ctx = new AC();
                audioCtx.current = ctx;
                const src = ctx.createMediaStreamSource(s);
                const an = ctx.createAnalyser();
                an.fftSize = 1024;
                src.connect(an);
                analyser.current = an;
                raf.current = requestAnimationFrame(sample);
            }
            r.start();
            setState('recording');
            tick.current = setInterval(() => setSeconds((x) => x + 1), 1000);
        } catch {
            stopTracks();
            setDeniedOnce(true);
            setState('denied');
        }
    };

    const stop = () => {
        if (nativeVoice) {
            if (tick.current) clearInterval(tick.current);
            try {
                nativeVoice.stop();
            } catch {
                setState('idle');
            }
            return;
        }
        if (raf.current) {
            cancelAnimationFrame(raf.current);
            raf.current = null;
        }
        if (tick.current) {
            clearInterval(tick.current);
            tick.current = null;
        }
        try {
            if (rec.current && rec.current.state !== 'inactive') rec.current.stop();
        } catch {
            setState('idle');
        }
    };

    const togglePlay = () => {
        if (!url) return;
        if (!audio.current) {
            audio.current = new Audio(url);
            audio.current.onended = () => setPlaying(false);
        }
        if (playing) {
            audio.current.pause();
            setPlaying(false);
        } else {
            audio.current.currentTime = 0;
            const p = audio.current.play();
            if (p && p.catch) p.catch(() => setPlaying(false));
            setPlaying(true);
        }
    };

    const reset = () => {
        if (audio.current) {
            audio.current.pause();
            audio.current = null;
        }
        setPlaying(false);
        setUrl(null);
        setSeconds(0);
        levelsRef.current = new Array(BARS).fill(4);
        setLevels(levelsRef.current);
        setState('idle');
    };

    if (state === 'unsupported') {
        return (
            <div className="ls-rec">
                <p className="ls-rec-hint">التسجيل مش متاح في المتصفح ده. اسمع الجملة، قولها بصوت عالي، وبعدين كمّل. جرّب من التطبيق لو عايز تسجل صوتك.</p>
                <AudioRow text={props.sentence} />
            </div>
        );
    }

    return (
        <div className="ls-rec">
            {state === 'ready' && url ? (
                <span className="ls-play-label">تسجيلك</span>
            ) : null}

            {state === 'ready' && url ? (
                <div className="ls-play">
                    <button type="button" className="ls-play-btn" onClick={togglePlay} aria-label={playing ? t('وقّف', 'Stop') : t('اسمع تسجيلك', 'Play your recording')}>
                        <Icon name={playing ? 'pause' : 'play'} size={15} />
                    </button>
                    <div className="ls-wave" aria-hidden="true">
                        {levels.map((h, i) => (
                            <span key={i} style={{ height: `${h}px` }} />
                        ))}
                    </div>
                    <span className="ls-play-meta">{fmt(seconds)}</span>
                </div>
            ) : (
                <div className="ls-rec-row">
                    <button
                        type="button"
                        className={`ls-mic${state === 'recording' ? ' ls-mic-on' : ''}`}
                        onClick={() => (state === 'recording' ? stop() : void start())}
                        aria-label={state === 'recording' ? t('وقّف التسجيل', 'Stop recording') : t('سجّل صوتك', 'Record your voice')}
                        disabled={state === 'asking'}
                    >
                        <Icon name={state === 'recording' ? 'stop' : 'mic'} size={24} />
                    </button>
                    <div>
                        <p className="ls-rec-hint">
                            {state === 'recording'
                                ? t('بتسجل… دوس تاني لما تخلص', 'Recording… tap again when you finish')
                                : state === 'asking'
                                  ? t('بيفتح الميكروفون…', 'Opening the microphone…')
                                  : t('اسمع الجملة الأول، وبعدين سجلها بصوتك.', 'Listen to the sentence first, then record it in your voice.')}
                        </p>
                        {state === 'recording' ? <span className="ls-rec-timer ls-num">{fmt(seconds)}</span> : null}
                    </div>
                </div>
            )}

            {state === 'recording' ? (
                <div className="ls-wave ls-wave-live" aria-hidden="true">
                    {levels.map((h, i) => (
                        <span key={i} style={{ height: `${h}px` }} />
                    ))}
                </div>
            ) : null}

            {state === 'denied' ? (
                <div className="ls-feedback ls-feedback-no">
                    <span className="ls-feedback-head">الميكروفون مقفول</span>
                    <span className="ls-feedback-body">
                        {deniedOnce
                            ? t('لازم تسمح للمتصفح بالميكروفون. من إعدادات المتصفح: الموقع ده ← الميكروفون ← سماح، وبعدين جرّب تاني.', 'Allow the microphone in your browser settings: this site, then Microphone, then Allow, then try again.')
                            : t('مش عرفت أفتح الميكروفون. جرّب تاني.', "Couldn't open the microphone. Try again.")}
                    </span>
                    <Btn kind="soft" onClick={() => void start()}>
                        جرّب تاني
                    </Btn>
                </div>
            ) : null}

            {state === 'ready' ? (
                <div className="ls-rec-actions">
                    <Btn kind="soft" onClick={reset}>
                        سجّل تاني
                    </Btn>
                </div>
            ) : null}
        </div>
    );
}

/** One top bar for every page screen: back, kicker, title, and an optional right slot.
 *  Screens must not draw their own bar; that is how chrome drifts apart. */
export function PageBar(props: {
    onBack?: () => void;
    kicker?: string;
    title?: string;
    right?: React.ReactNode;
    /** The wordmark instead of a back button: one per screen, at the start. */
    brand?: boolean;
}) {
    return (
        <div className="p2-head">
            {props.onBack ? (
                <button type="button" className="ls-iconbtn" onClick={props.onBack} aria-label="رجوع">
                    <Icon name="back" size={16} />
                </button>
            ) : props.brand ? (
                <span className="p2-wordmark">مشمش</span>
            ) : (
                <span className="p2-head-gap" />
            )}
            <div style={{ flex: 1, minWidth: 0, textAlign: 'start' }}>
                {props.kicker ? <span className="p2-kicker">{props.kicker}</span> : null}
                {props.title ? <h1 className="p2-head-title" style={{ textAlign: 'start' }}>{props.title}</h1> : null}
            </div>
            {props.right ? <span style={{ marginInlineStart: 'auto' }}>{props.right}</span> : null}
        </div>
    );
}

/** One top bar for step screens: close, the segments, the count. */
export function StepBar(props: { onClose?: () => void; total: number; index: number; count?: string }) {
    return (
        <div className="p2-sess-top">
            {props.onClose ? (
                <button type="button" className="ls-iconbtn" onClick={props.onClose} aria-label="اقفل">
                    <Icon name="close" size={16} />
                </button>
            ) : (
                <span className="p2-head-gap" />
            )}
            <div className="p2-segs">
                {Array.from({ length: Math.max(props.total, 1) }).map((_, i) => (
                    <span key={i} className={`p2-seg${i <= props.index ? ' p2-seg-on' : ''}`} />
                ))}
            </div>
            <span className="p2-sess-count">{props.count ?? `${props.index + 1}/${props.total}`}</span>
        </div>
    );
}

/** One statement under the exercise, never a row that looks selectable.
 *  The list above already marks the right answer, so the answer text is only
 *  repeated when it is not visible anywhere else (typed and built answers). */
export function Feedback(props: { ok: boolean; text: string; answer?: string }) {
    return (
        <p className={`p2-feedback${props.ok ? ' p2-feedback-ok' : ' p2-feedback-no'}`}>
            {props.ok ? <Icon name="check" size={15} /> : <span className="p2-feedback-dot" />}
            <span className="p2-feedback-text">
                {props.text}
                {!props.ok && props.answer ? <> <b>{props.answer}</b></> : null}
            </span>
        </p>
    );
}
