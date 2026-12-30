import React from 'react';
import { COURSE, CEFR, levelProgress, unitBlurb, unitBlurbEn } from './course';
import type { Cefr, CourseState } from './course';
import { Icon, PageBar } from './ui';
import { ar, count, plural } from './numbers';
import { t } from './chrome';

const lessons = (n: number) => t(count(n, 'درس واحد', 'درسين', 'دروس', 'درس'), plural(n, 'lesson', 'lessons'));
const items = (n: number) => t(count(n, 'عنصر واحد', 'عنصرين', 'عناصر', 'عنصر'), plural(n, 'item', 'items'));

/** The curriculum, on design system v2: where you are, what is next, then the chapters. */
export function LadderView(props: {
    course: CourseState;
    level: Cefr;
    onLevel: (level: Cefr) => void;
    onOpen: (unitId: string) => void;
    onLevelTest?: () => void;
    onPlacement?: () => void;
    certScore?: number | null;
    onBack: () => void;
}) {
    const units = COURSE.filter((u) => u.level === props.level);
    const done = units.filter((u) => props.course.units[u.id]);
    const next = units.find((u) => !props.course.units[u.id]);

    return (
        <div className="ls-screen p2-screen">
            <PageBar
                onBack={props.onBack}
                kicker={t('المنهج', 'Course')}
                title={t(`المستوى ${props.level}`, `Level ${props.level}`)}
                right={<span className="p2-sec-meta">{t(`${ar(done.length)} من ${ar(units.length)} فصل`, `${done.length} of ${units.length} chapters`)}</span>}
            />

            <div className="p2-levels">
                {CEFR.map((l) => {
                    const p = levelProgress(props.course, l.key);
                    const complete = p.total > 0 && p.done >= p.total;
                    return (
                        <button
                            key={l.key}
                            type="button"
                            className={`p2-lvlpill${l.key === props.level ? ' p2-lvlpill-on' : ''}${complete ? ' p2-lvlpill-done' : ''}`}
                            onClick={() => props.onLevel(l.key)}
                        >
                            {l.key === props.level ? <span className="p2-lvlpill-dot" /> : null}
                            {l.key}
                        </button>
                    );
                })}
            </div>

            {next ? (
                <div className="p2-next">
                    <span className="p2-next-kicker">{t('الفصل الجاي', 'Next chapter')}</span>
                    <div className="p2-next-title">{t(next.title, next.titleEn)}</div>
                    <div className="p2-next-meta">
                        <span>{lessons(next.lessons.length)}</span>
                        <span>{items(next.items.length)}</span>
                    </div>
                    <button type="button" className="p2-next-cta" onClick={() => props.onOpen(next.id)}>
                        {t('ابدأ الفصل', 'Start the chapter')}
                    </button>
                </div>
            ) : null}

            <div className="p2-sec">
                <div className="p2-sec-head">
                    <h2 className="p2-sec-title">{t('فصول المستوى', 'Chapters in this level')}</h2>
                    <span className="p2-sec-meta">{t(count(units.length, 'فصل واحد', 'فصلين', 'فصول', 'فصل'), plural(units.length, 'chapter', 'chapters'))}</span>
                </div>
                {units.map((u, i) => {
                    const isDone = Boolean(props.course.units[u.id]);
                    const isNext = next && u.id === next.id;
                    const locked = !isDone && !isNext;
                    return (
                        <button
                            key={u.id}
                            type="button"
                            className={`p2-chap${isNext ? ' p2-chap-on' : ''}${isDone ? ' p2-chap-done' : ''}${locked ? ' p2-chap-off' : ''}`}
                            onClick={() => props.onOpen(u.id)}
                        >
                            <span className="p2-chap-num">{isDone ? <Icon name="check" size={15} /> : ar(i + 1)}</span>
                            <span className="p2-chap-body">
                                <span className="p2-chap-title">{t(u.title, u.titleEn).split('·')[0].trim()}</span>
                                <span className="p2-chap-meta">
                                    <span className="p2-chap-what">
                                        {t(u.title, u.titleEn).includes('·') ? `${t(u.title, u.titleEn).split('·')[1].trim()} · ` : ''}
                                        {t(unitBlurb(u), unitBlurbEn(u))}
                                    </span>
                                </span>
                            </span>
                            {locked ? (
                                <span className="p2-chap-lock">
                                    <Icon name="lock" size={15} />
                                </span>
                            ) : (
                                <span className="p2-chap-lock">
                                    <Icon name="chevron" size={16} />
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            {props.onLevelTest || props.onPlacement ? (
                <div className="p2-plan-rows" style={{ marginTop: 4 }}>
                    {props.onLevelTest ? (
                        <button type="button" className="p2-row" onClick={props.onLevelTest}>
                            <span>
                                <span className="p2-gate-t">{props.certScore != null ? t(`اختبار المستوى ${props.level} · شهادة ${ar(props.certScore)}٪`, `Level ${props.level} test · certificate ${props.certScore}%`) : t(`اختبار المستوى ${props.level}`, `Level ${props.level} test`)}</span>
                                <span className="p2-row-note">{t('اختبار أطول على المستوى كله، ولو عدّيته بتاخد الشهادة', 'A longer test on the whole level; pass it and the certificate is yours')}</span>
                            </span>
                            <Icon name="chevron" size={16} />
                        </button>
                    ) : null}
                    {props.onPlacement ? (
                        <button type="button" className="p2-row" onClick={props.onPlacement}>
                            <span>
                                <span className="p2-gate-t">{t('اختبار تحديد المستوى', 'Placement test')}</span>
                                <span className="p2-row-note">{t('لو حسيت إنك أعلى من مكانك، الاختبار ده بينقلك', 'If you feel you are above your level, this test moves you')}</span>
                            </span>
                            <Icon name="chevron" size={16} />
                        </button>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
