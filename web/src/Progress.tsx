import React, { useState } from 'react';
import { SCENARIOS, SENTENCES, UNITS, WORDS } from './content';
import { dayKey, knownSentences, learnedWords, recentDays, weekStrip } from './engine';
import type { Profile, Scenario, Srs, Stats } from './engine';
import { Btn, Icon, Ring, Wordmark } from './ui';
import { ar } from './numbers';
import { ProfileView } from './ProfileView';
import { CEFR, levelProgress, currentLevel } from './course';
import type { CourseState, Cefr } from './course';
import { levelItemCount } from './chapters';
import { backupAvailable, backupLine, loadBackup, saveBackup } from './backup';
import type { BackupResult } from './backup';

export function Result(props: {
    answered: number;
    correct: number;
    steps: number;
    minutes: number;
    newWords: number;
    stats: Stats;
    srs: Srs;
    onDone: () => void;
    onCourse: () => void;
}) {
    const today = dayKey();
    const week = weekStrip(props.stats, today);
    const accuracy = props.answered > 0 ? props.correct / props.answered : 1;

    return (
        <div className="ls-screen">
            <div className="ls-top">
                <Wordmark />
                <span className="ls-streak">
                    <span className="ls-streak-dot" />
                    {`${ar(props.stats.streak)} ${props.stats.streak === 1 ? 'يوم' : 'أيام'}`}
                </span>
            </div>

            <div className="ls-result">
                <Ring value={accuracy} />
                <h1 className="ls-title" style={{ marginTop: 10 }}>
                    خلصت النهاردة
                </h1>
                <p className="ls-lead ls-center">
                    {accuracy >= 0.8 ? 'جلسة نظيفة. كمّل كده.' : 'اللي غلطت فيه هيرجعلك في الجلسة الجاية.'}
                </p>
            </div>

            <div className="ls-result-stats">
                <div className="ls-result-stat">
                    <span className="ls-result-num">{props.steps}</span>
                    <span className="ls-result-label">{props.steps === 1 ? 'تمرين' : props.steps === 2 ? 'تمرينين' : props.steps <= 10 ? 'تمارين' : 'تمرين'}</span>
                </div>
                <div className="ls-result-stat">
                    <span className="ls-result-num">{props.newWords}</span>
                    <span className="ls-result-label">كلمة جديدة</span>
                </div>
                <div className="ls-result-stat">
                    <span className="ls-result-num">{props.minutes}</span>
                    <span className="ls-result-label">{props.minutes === 1 ? 'دقيقة' : props.minutes === 2 ? 'دقيقتين' : 'دقايق'}</span>
                </div>
            </div>

            <div className="ls-week">
                {week.map((d) => (
                    <div key={d.key} className="ls-day">
                        <span className={`ls-day-dot${d.done ? ' ls-day-dot-on' : ''}${d.isToday ? ' ls-day-dot-today' : ''}`}>{d.done ? '✓' : ''}</span>
                        <span className="ls-day-label">{d.label}</span>
                    </div>
                ))}
            </div>

            <div className="ls-hero" style={{ padding: 18 }}>
                <span className="ls-label">الجلسة الجاية</span>
                <p className="ls-hero-sub" style={{ margin: '8px 0 0' }}>
                    بكرة: كلمة وجملة جديدة، ومراجعة للي شفته النهاردة.
                </p>
            </div>

            <Btn wide onClick={props.onDone}>
                تمام
            </Btn>
            <Btn kind="plain" onClick={props.onCourse}>
                شوف المنهج
            </Btn>
        </div>
    );
}

function topicProgress(topic: Scenario, srs: Srs): { done: number; total: number } {
    const sentences = SENTENCES.filter((s) => s.sc === topic);
    const words = WORDS.filter((w) => w.sc === topic);
    const total = sentences.length + words.length;
    const done = [...sentences, ...words].filter((item) => srs[item.id] && srs[item.id].b >= 1).length;
    return { done, total };
}

export function Progress(props: {
    profile: Profile;
    srs: Srs;
    stats: Stats;
    course: CourseState;
    onCourse: () => void;
    onBack: () => void;
    onResetLevel?: (level: Cefr) => void;
}) {
    // The profile is a hero screen now: design system v2, see ProfileView.tsx.
    return <ProfileView {...props} />;
}
