import React, { useEffect, useRef, useState } from 'react';
import { FileCard } from '@instinct/files';
import { applyAnswer, buildSession, dayKey, finishSession, markSeen, quizSession } from './engine';
import { cefrOfLevel, migrateCourse, placementScore, placementTest, withPlacement } from './course';
import type { PlacementScore } from './course';
import { PlacementView } from './PlacementView';
import { currentLang, useLang } from './chrome';
import type { OnboardingDraft } from './OnboardingView';
import type { Profile, Session, Srs, Stats } from './engine';
import type { Level, Purpose } from './content';
import { DEMO_VIEW } from './demo';
import { DEV_HARNESS } from './dev';
import { Home } from './Home';
import { Onboarding } from './Onboarding';
import { PlanView } from './PlanView';
import { Progress, Result } from './Progress';
import { Course } from './CourseView';
import { EMPTY_COURSE } from './course';
import { resetLevel } from './chapters';
import type { CourseState } from './course';
import { SessionView2 } from './SessionView2';
import { MishmishHome as HomeView } from './MishmishHome';
import { ResultView } from './ResultView';
import { SettingsView } from './SettingsView';
import { TabBar } from './shell/TabBar';
import type { TabKey } from './shell/TabBar';
import { Splash } from './ds/ui';
import { HomeDash } from './screens/HomeDash';
import { TutorScreen } from './screens/Tutor';
import { Welcome } from './screens/Welcome';
import { AuthScreens } from './screens/AuthScreens';
import { OnboardingFlow } from './screens/OnboardingFlow';
import type { OnboardingDraft } from './screens/OnboardingFlow';
import { authConfigured } from './auth/config';
import { restoreSession, saveProfile, signOut, useAuthState } from './auth/client';
import { ReviewView, dueToday } from './ReviewView';
import { AccountView } from './AccountView';
import type { NavPlace } from './Nav';
import { primeSpeech } from './speech';
import { useSaved } from './ui';

type View = 'onboarding' | 'plan' | 'home' | 'session' | 'result' | 'progress' | 'course' | 'placement' | 'placementResult' | 'settings' | 'review' | 'account' | 'tutor';

const EMPTY_STATS: Stats = { days: {}, streak: 0, lastDay: '', sessions: 0 };

type Outcome = {
    answered: number;
    correct: number;
    minutes: number;
    steps: number;
    newWords: number;
    log?: { item: string; correct: boolean }[];
};

/** The profile's own four answers, mapped from the level the test found. */
const LEVEL_FOR_CEFR: Record<string, Level> = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 4, C2: 4 };

function demoParams(): { view: View; on: boolean } {
    if (!DEV_HARNESS) return { view: 'home', on: false };
    const allowed: View[] = ['plan', 'home', 'session', 'result', 'progress', 'course', 'review', 'settings', 'account', 'test', 'testresult'];
    let v: string | null = DEMO_VIEW;
    if (!v && typeof window !== 'undefined' && window.location && window.location.search) {
        v = new URLSearchParams(window.location.search).get('demo');
    }
    if (!v || !allowed.includes(v as View)) return { view: 'home', on: false };
    return { view: v as View, on: true };
}

function demoStats(): Stats {
    const now = new Date();
    const key = (n: number) => {
        const d = new Date(now.getTime() - n * 86400000);
        return dayKey(d);
    };
    // The streak is derived from the days below, never written as a number of its own.
    const gaps = new Set([4, 5]);
    const days: Record<string, { n: number; c: number; min: number }> = {};
    const { view } = demoParams();
    const behind = view === 'result' ? 1 : 0;
    for (let i = 0; i < 41; i += 1) {
        if (gaps.has(i + behind)) continue;
        days[key(i)] = { n: 30 + ((i * 7) % 9), c: 25 + ((i * 5) % 8), min: 11 + (i % 4) };
    }
    let streak = 0;
    while (days[key(streak)]) streak += 1;
    return { days, streak: Math.max(1, streak), lastDay: key(0), sessions: 118, freezes: 1 };
}

const DEMO_SRS: Srs = {
    em1: { b: 3, due: dayKey(), ok: 4, no: 0 },
    em2: { b: 2, due: dayKey(), ok: 3, no: 1 },
    w1: { b: 2, due: dayKey(), ok: 2, no: 0 },
    w2: { b: 1, due: dayKey(), ok: 1, no: 1 },
    me1: { b: 1, due: dayKey(), ok: 1, no: 0 },
    co1: { b: 2, due: dayKey(), ok: 2, no: 0 },
    w5: { b: 3, due: dayKey(), ok: 5, no: 0 },
};

const DEMO_COURSE: CourseState = {
    units: { 'A1-email': { score: 90, at: dayKey() }, 'A1-smalltalk': { score: 80, at: dayKey() } },
    lessons: { 'A1-email-l1': dayKey() },
    certs: {},
};

const DEMO_PROFILE: Profile = { level: 2, purpose: 'work', time: 'evening', minutes: 10, startedOn: dayKey() };

/** Older builds stored `goal`; carry that answer forward as the purpose. */
function migrate(stored: any): Profile | null {
    if (!stored) return null;
    // Interests are gone from the plan: the goal and the level decide it now.
    const { interests, ...rest } = stored;
    if (stored.purpose) return { ...rest, minutes: stored.minutes || 10 } as Profile;
    const map: Record<string, Purpose> = { work: 'work', calls: 'work', interviews: 'interviews', travel: 'travel', all: 'general' };
    return {
        level: (stored.level || 2) as Level,
        purpose: map[stored.goal] || 'general',
        time: stored.time || 'evening',
        minutes: stored.minutes || 10,
        startedOn: stored.startedOn || dayKey(),
    };
}

export function App() {
    // one subscription at the root: a language change re-renders every screen
    useLang();
    const profile = useSaved<Profile | null>('de.profile.v1', null);
    const srs = useSaved<Srs>('de.srs.v1', {});
    const stats = useSaved<Stats>('de.stats.v1', EMPTY_STATS);
    const storedCourse = useSaved<CourseState>('de.course.v1', EMPTY_COURSE);
    // Chapters that were split keep their progress on the first new part.
    const course = { value: migrateCourse(storedCourse.value), set: storedCourse.set };

    const demo = demoParams();
    const saved = migrate(profile.value);
    const auth = useAuthState();

    // A signed-in learner whose server profile is complete does not answer the local
    // questions again: their profile becomes the plan, and the app opens on Today.
    const bridgeProfile = React.useCallback(() => {
        const map: Record<string, Purpose> = { work: 'work', travel: 'travel', study: 'study', interviews: 'interviews', daily: 'general', media: 'general' };
        profile.set({
            level: 1,
            purpose: map[auth.user.learningGoals[0]] || 'general',
            time: 'evening',
            minutes: auth.user.dailyTargetMinutes || 10,
            startedOn: dayKey(),
        });
        try {
            window.localStorage.removeItem('mishmish:onboarding.draft.v1');
        } catch {
            /* nothing to clear */
        }
        setWelcomed(true);
        setView('home');
    }, [auth]);

    React.useEffect(() => {
        if (auth.kind !== 'signedIn' || !auth.user.onboardingCompleted) return;
        if (saved) return;
        bridgeProfile();
    }, [auth.kind, saved, bridgeProfile]);

    const pValue: Profile | null = demo.on ? DEMO_PROFILE : saved;
    const sValue: Srs = demo.on ? DEMO_SRS : srs.value;
    const stValue: Stats = demo.on ? demoStats() : stats.value;

    const [view, setView] = useState<View>(demo.on ? demo.view : saved ? 'home' : 'onboarding');
    const [booted, setBooted] = useState(false);
    const [welcomed, setWelcomed] = useState(false);
    React.useEffect(() => {
        const id = window.setTimeout(() => setBooted(true), 900);
        return () => window.clearTimeout(id);
    }, []);
    React.useEffect(() => {
        void restoreSession();
    }, []);
    const [onbDraft, setOnbDraft] = useState<OnboardingDraft>(() => {
        try {
            const raw = window.localStorage.getItem('mishmish:onboarding.draft.v1');
            if (raw) return JSON.parse(raw) as OnboardingDraft;
        } catch {
            /* fall through to the default */
        }
        return { step: 0, interfaceLanguage: 'ar', learningGoals: [], dailyTargetMinutes: 10, experience: null };
    });
    const keepDraft = (next: OnboardingDraft) => {
        setOnbDraft(next);
        try {
            window.localStorage.setItem('mishmish:onboarding.draft.v1', JSON.stringify(next));
        } catch {
            /* the draft simply will not resume */
        }
    };
    const [editing, setEditing] = useState(false);
    const [fresh, setFresh] = useState(false);
    const [session, setSession] = useState<Session | null>(null);
    const [outcome, setOutcome] = useState<Outcome | null>(null);
    // the first run's answers, kept while he goes into the placement test and back
    const [draft, setDraft] = useState<OnboardingDraft | null>(null);
    const [placementRun, setPlacementRun] = useState<Session | null>(null);
    const [placementResult, setPlacementResult] = useState<PlacementScore | null>(null);
    const [reviewRun, setReviewRun] = useState<Session | null>(null);
    // Where each screen was left. Coming back to a tab puts him back where he was;
    // tapping the tab he is already on goes to the top.
    const scrollMem = useRef<Record<string, number>>({});
    useEffect(() => {
        const mine = view;
        return () => {
            scrollMem.current[mine] = window.scrollY;
        };
    }, [view]);
    useEffect(() => {
        const y = scrollMem.current[view] || 0;
        requestAnimationFrame(() => window.scrollTo(0, y));
    }, [view]);

    const demoSession = React.useMemo(
        () => (demo.on ? buildSession(DEMO_PROFILE, DEMO_SRS, demoStats(), new Date(), DEMO_COURSE) : null),
        [demo.on]
    );

    useEffect(() => {
        primeSpeech();
    }, []);

    useEffect(() => {
        (window as any).__lsBack = () => {
            if (view === 'session') {
                setSession(null);
                setView('home');
                return 'true';
            }
            if (view === 'placement') {
                setPlacementRun(null);
                setView('onboarding');
                return 'true';
            }
            if (view === 'placementResult') {
                setView('onboarding');
                return 'true';
            }
            if (view === 'onboarding' && !saved) return 'false';
            if (view !== 'home') {
                setView('home');
                return 'true';
            }
            return 'false';
        };
    }, [view, saved]);

    const startWith = (p: Profile) => {
        setSession(buildSession(p, sValue, stValue, new Date(), course.value));
        setOutcome(null);
        setView('session');
    };

    const start = () => {
        if (pValue) startWith(pValue);
    };

    const onSeen = (itemId: string, kind?: string) => {
        srs.set(markSeen(srs.value, itemId, dayKey(), kind as any));
    };
    const onAnswer = (itemId: string, correct: boolean, kind?: string) => {
        if (demo.on) return;
        srs.set(applyAnswer(srs.value, itemId, correct, dayKey(), kind as any));
    };

    const onFinish = (payload: Outcome) => {
        if (!demo.on) stats.set(finishSession(stats.value, payload.answered, payload.correct, payload.minutes, dayKey()));
        setOutcome(payload);
        setSession(null);
        setView('result');
    };

    const startPlacement = () => {
        setPlacementResult(null);
        setPlacementRun(quizSession(placementTest(), 'smalltalk'));
        setView('placement');
    };

    /** The test does not touch the review queue: its answers place him, nothing more. */
    const finishPlacement = (payload: Outcome) => {
        setPlacementResult(placementScore(payload.log || []));
        setPlacementRun(null);
        setView('placementResult');
    };

    const applyPlacement = () => {
        if (!placementResult) return;
        if (!demo.on) course.set(withPlacement(course.value, placementResult));
        const level = LEVEL_FOR_CEFR[placementResult.level] || 1;
        const purpose: Purpose = (draft && draft.purpose) || (saved ? saved.purpose : 'general');
        // the test path does not stop to ask about minutes: ten is the app's default
        // and the plan's own control changes it afterwards
        saveAnswers(purpose, level, String(saved && saved.minutes ? saved.minutes : 10));
    };

    const saveAnswers = (purpose: Purpose, level: Level, time: string) => {
        const minutes = Number(time) || 10;
        const next: Profile = { purpose, level, time: saved ? saved.time : 'evening', minutes, startedOn: saved ? saved.startedOn : dayKey() };
        if (!demo.on) profile.set(next);
        setEditing(false);
        setFresh(true);
        setView('plan');
    };

    const navHere: TabKey | null =
        view === 'home' ? 'home' : view === 'course' ? 'learn' : view === 'tutor' ? 'tutor' : view === 'progress' ? 'progress' : view === 'account' ? 'profile' : null;
    const navView: Record<TabKey, View> = { home: 'home', learn: 'course', tutor: 'tutor', progress: 'progress', profile: 'account' };

    if (authConfigured()) {
        if (auth.kind === 'checking') {
            return (
                <FileCard lang={currentLang()} dir={currentLang() === 'en' ? 'ltr' : 'rtl'}>
                    <div className="ls-app ds-app">
                        <Splash name="مشمش" sub="إنجليزي كل يوم" />
                    </div>
                </FileCard>
            );
        }
        if (auth.kind === 'signedOut') {
            return (
                <FileCard lang={currentLang()} dir={currentLang() === 'en' ? 'ltr' : 'rtl'}>
                    <div className="ls-app ds-app">
                        <AuthScreens onSignedIn={() => undefined} />
                    </div>
                </FileCard>
            );
        }
        if (auth.kind === 'signedIn' && !auth.user.onboardingCompleted) {
            return (
                <FileCard lang={currentLang()} dir={currentLang() === 'en' ? 'ltr' : 'rtl'}>
                    <div className="ls-app ds-app">
                        <OnboardingFlow
                            user={auth.user}
                            draft={onbDraft}
                            onDraft={keepDraft}
                            onSave={async (patch) => {
                                await saveProfile(patch);
                            }}
                            onDone={bridgeProfile}
                        />
                    </div>
                </FileCard>
            );
        }
    }

    return (
        <FileCard
            lang={currentLang()}
            dir={currentLang() === 'en' ? 'ltr' : 'rtl'}
            style={navHere ? { paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 96px)' } : undefined}
        >
            <div className={`ls-app ds-app${navHere ? ' ls-app-nav' : ''}`}>
                {booted ? null : <Splash name="مشمش" sub="إنجليزي كل يوم" />}
                {reviewRun ? (
                    <SessionView2
                        session={reviewRun}
                        onAnswer={onAnswer}
                        onSeen={onSeen}
                        onFinish={() => {
                            setReviewRun(null);
                            setView('review');
                        }}
                        onExit={() => setReviewRun(null)}
                    />
                ) : view === 'placement' && placementRun ? (
                    <SessionView2
                        session={placementRun}
                        onAnswer={() => undefined}
                        onSeen={() => undefined}
                        onFinish={finishPlacement}
                        onExit={() => {
                            setPlacementRun(null);
                            setView('onboarding');
                        }}
                    />
                ) : view === 'placementResult' && placementResult ? (
                    <PlacementView
                        result={placementResult}
                        onDone={applyPlacement}
                        onBack={() => setView('onboarding')}
                    />
                ) : !pValue && !welcomed ? (
                    <Welcome
                        onStart={() => setWelcomed(true)}
                        hasPlacement={Boolean(course.value.placement)}
                        onPlacement={startPlacement}
                    />
                ) : !pValue ? (
                    <Onboarding
                        draft={draft}
                        placement={course.value.placement || null}
                        onDraft={setDraft}
                        onPlacement={startPlacement}
                        onFinish={saveAnswers}
                    />
                ) : view === 'onboarding' ? (
                    <Onboarding
                        initial={pValue}
                        draft={draft}
                        placement={course.value.placement || null}
                        onDraft={setDraft}
                        onPlacement={startPlacement}
                        onFinish={saveAnswers}
                        onCancel={() => setView('plan')}
                    />
                ) : view === 'plan' ? (
                    <PlanView
                        profile={pValue}
                        fresh={fresh}
                        onStart={() => {
                            setFresh(false);
                            start();
                        }}
                        onEdit={() => setView('onboarding')}
                        onBack={fresh ? undefined : () => setView('home')}
                    />
                ) : view === 'session' && (session || demoSession) ? (
                    <SessionView2 session={(session || demoSession) as Session} onAnswer={onAnswer} onSeen={onSeen} onFinish={onFinish} onExit={() => setView('home')} />
                ) : view === 'result' && (outcome || demo.on) ? (
                    <ResultView
                        answered={outcome ? outcome.answered : 6}
                        correct={outcome ? outcome.correct : 5}
                        steps={outcome ? outcome.steps : 7}
                        minutes={outcome ? outcome.minutes : 6}
                        newWords={outcome ? outcome.newWords : 1}
                        stats={stValue}
                        onDone={() => setView('home')}
                        onCourse={() => setView('course')}
                    />
                ) : (view === 'course' || view === 'test' || view === 'testresult') && pValue ? (
                    <Course
                        profile={pValue}
                        srs={sValue}
                        stats={stValue}
                        demoIntro={demo.view === 'test' ? 'level' : undefined}
                        demoResult={demo.view === 'testresult' ? { kind: 'level', correct: 13, answered: 16, level: 'A1' } : undefined}
                        course={demo.on ? DEMO_COURSE : course.value}
                        setCourse={(next) => {
                            if (!demo.on) course.set(next);
                        }}
                        onSetLevel={(level) => {
                            if (!demo.on && saved) profile.set({ ...saved, level });
                        }}
                        onAnswer={onAnswer}
                        onBack={() => setView('home')}
                    />
                ) : view === 'tutor' ? (
                    <TutorScreen />
                ) : view === 'progress' ? (
                    <Progress
                        profile={pValue}
                        srs={sValue}
                        stats={stValue}
                        course={demo.on ? DEMO_COURSE : course.value}
                        onCourse={() => setView('course')}
                        onBack={() => setView('home')}
                        onResetLevel={(level) => course.set(resetLevel(course.value, level))}
                    />
                ) : view === 'review' && pValue ? (
                    <ReviewView
                        srs={sValue}
                        stats={stValue}
                        onStart={() => {
                            const ids = dueToday(sValue, dayKey()).slice(0, 10);
                            if (!ids.length) return;
                            setReviewRun(quizSession(ids, 'smalltalk'));
                        }}
                    />
                ) : view === 'account' && pValue ? (
                    <AccountView
                        profile={pValue}
                        srs={sValue}
                        stats={stValue}
                        course={demo.on ? DEMO_COURSE : course.value}
                        onSettings={() => setView('settings')}
                        onCourse={() => setView('course')}
                    />
                ) : view === 'settings' && pValue ? (
                    <SettingsView
                        minutes={pValue.minutes || 10}
                        purpose={pValue.purpose}
                        time={pValue.time}
                        onGoal={(goal) => {
                            if (!demo.on && saved) profile.set({ ...saved, purpose: goal.purpose, time: goal.time });
                        }}
                        level={cefrOfLevel(pValue.level)}
                        onMinutes={(minutes) => {
                            if (!demo.on && saved) profile.set({ ...saved, minutes });
                        }}
                        onCourse={() => setView('course')}
                        onResetLevel={(level) => course.set(resetLevel(course.value, level))}
                        onBack={() => setView('home')}
                        onSignOut={authConfigured() ? () => void signOut() : undefined}
                    />
                ) : (
                    <HomeDash
                        profile={pValue}
                        srs={sValue}
                        stats={stValue}
                        course={demo.on ? DEMO_COURSE : course.value}
                        session={(session || buildSession(pValue, sValue, stValue, new Date(), course.value)) as Session}
                        onStart={start}
                        onCourse={() => setView('course')}
                        onReview={() => setView('review')}
                        onProgress={() => setView('progress')}
                    />
                )}
                {navHere ? (
                    <TabBar
                        here={navHere}
                        onGo={(tab: TabKey) => {
                            if (navHere === tab) {
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                return;
                            }
                            setView(navView[tab]);
                        }}
                    />
                ) : null}
            </div>
        </FileCard>
    );
}
