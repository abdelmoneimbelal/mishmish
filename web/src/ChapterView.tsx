import React from 'react';
import { SCENARIOS, sentenceById, wordById } from './content';
import type { CourseUnit } from './course';
import { Icon, PageBar } from './ui';
import { ar, count } from './numbers';
import { t } from './chrome';

/** One chapter: what it teaches, the lessons in order, then the two practice rounds. */
export function ChapterView(props: {
    unit: CourseUnit;
    doneLessons: number;
    totalLessons: number;
    speakingDone: boolean;
    fluencyDone: boolean;
    onLesson: (lessonId: string) => void;
    onGrammar: () => void;
    onSpeaking: () => void;
    onFluency: () => void;
    onTest: () => void;
    onConversation?: () => void;
    conversationDone?: boolean;
    grammarScore?: number | null;
    testScore?: number | null;
    onBack: () => void;
}) {
    const pct = props.totalLessons ? Math.round((props.doneLessons / props.totalLessons) * 100) : 0;
    const titleAr = props.unit.title.split('·')[0].trim();
    const partAr = props.unit.title.includes('·') ? props.unit.title.split('·')[1].trim() : 'الفصل';
    const titleEn = (props.unit.titleEn || '').split('·')[0].trim();
    const partEn = (props.unit.titleEn || '').includes('·') ? (props.unit.titleEn || '').split('·')[1].trim() : 'chapter';

    return (
        <div className="ls-screen p2-screen">
            <PageBar
                onBack={props.onBack}
                kicker={t(`المستوى ${props.unit.level} · ${partAr}`, `Level ${props.unit.level} · ${partEn}`)}
                title={t(titleAr, titleEn)}
            />

            <div className="p2-chap-hero">
                <span className="p2-chap-kicker">{t('هتعرف تعمل إيه', "What you'll be able to do")}</span>
                <div className="p2-chap-h1">{t(props.unit.canDo || SCENARIOS[props.unit.sc].hint, props.unit.canDoEn || SCENARIOS[props.unit.sc].hintEn)}</div>
                <div className="p2-chap-prog">
                    <div className="p2-chap-prog-bar">
                        <i style={{ width: `${pct}%` }} />
                    </div>
                    <span className="p2-chap-prog-num">{t(`${ar(props.doneLessons)} من ${ar(props.totalLessons)}`, `${props.doneLessons} of ${props.totalLessons}`)}</span>
                </div>
            </div>

            <div className="p2-sec">
                <div className="p2-sec-head">
                    <h2 className="p2-sec-title">{t('دروس الفصل', 'Lessons in this chapter')}</h2>
                    <span className="p2-sec-meta">{t(count(props.unit.lessons.length, 'درس واحد', 'درسين', 'دروس', 'درس'), `${props.unit.lessons.length} lesson${props.unit.lessons.length === 1 ? '' : 's'}`)}</span>
                </div>
                {props.unit.lessons.map((l, i) => {
                    const done = i < props.doneLessons;
                    // A lesson made only of words says which words, never a filler line.
                    const firstSentence = l.items.find((id) => sentenceById.has(id));
                    const words = l.items.filter((id) => wordById.has(id)).slice(0, 2).map((id) => (wordById.get(id) as any).w);
                    const preview = firstSentence
                        ? t((sentenceById.get(firstSentence) as any).ar, (sentenceById.get(firstSentence) as any).en)
                        : words.length
                        ? t(`كلمات: ${words.join('، ')}`, `Words: ${words.join(', ')}`)
                        : l.preview;
                    return (
                        <button
                            key={l.id}
                            type="button"
                            className={`p2-lesson${done ? ' p2-lesson-done' : ''}${!done && i > props.doneLessons ? ' p2-lesson-off' : ''}`}
                            onClick={() => props.onLesson(l.id)}
                        >
                            <span className="p2-lesson-mark">{done ? <Icon name="check" size={14} /> : ar(i + 1)}</span>
                            <span className="p2-lesson-body">
                                <span className="p2-lesson-t">{t(`الدرس ${ar(i + 1)}`, `Lesson ${i + 1}`)}</span>
                                <span className="p2-lesson-m">
                                    <span>{preview}</span>
                                    <span className="p2-lesson-n">{t(count(l.items.length, 'عنصر واحد', 'عنصرين', 'عناصر', 'عنصر'), `${l.items.length} item${l.items.length === 1 ? '' : 's'}`)}</span>
                                </span>
                            </span>
                            <span className="p2-chap-lock">
                                <Icon name={done || i === props.doneLessons ? 'chevron' : 'lock'} size={16} />
                            </span>
                        </button>
                    );
                })}
            </div>

            <div className="p2-sec">
                <div className="p2-sec-head">
                    <h2 className="p2-sec-title">{t('بعد الدروس', 'After the lessons')}</h2>
                </div>
                <div className="p2-practice">
                    <button type="button" className="p2-practice-card" onClick={props.onGrammar}>
                        <span className="p2-practice-t">{props.grammarScore != null ? t(`قواعد الفصل ${ar(props.grammarScore)}٪`, `Chapter grammar ${props.grammarScore}%`) : t('قواعد الفصل', 'Chapter grammar')}</span>
                        <span className="p2-practice-m">{t('القاعدة اللي بتحكم الفصل ده', 'The rule behind this chapter')}</span>
                    </button>
                    <button type="button" className="p2-practice-card" onClick={props.onSpeaking}>
                        <span className="p2-practice-t">{t(props.speakingDone ? 'كلام بصوتك ✓' : 'كلام بصوتك', props.speakingDone ? 'Speaking out loud ✓' : 'Speaking out loud')}</span>
                        <span className="p2-practice-m">{t('تقول جمل الفصل بميكروفون', "Say the chapter's sentences into the mic")}</span>
                    </button>
                    <button type="button" className="p2-practice-card" onClick={props.onFluency}>
                        <span className="p2-practice-t">{t(props.fluencyDone ? 'طلاقة ✓' : 'طلاقة', props.fluencyDone ? 'Fluency ✓' : 'Fluency')}</span>
                        <span className="p2-practice-m">{t('جولة أسرع على اللي اتعلمته', 'A faster round over what you learned')}</span>
                    </button>
                </div>
            </div>

            {props.onConversation ? (
                <button type="button" className="p2-practice-card" style={{ marginTop: 8 }} onClick={props.onConversation}>
                    <span className="p2-practice-t">{t(props.conversationDone ? 'محطة الحوار ✓' : 'محطة الحوار', props.conversationDone ? 'Conversation stop ✓' : 'Conversation stop')}</span>
                    <span className="p2-practice-m">{t('تسمع حوار قصير من جمل الفصل، وتجاوب عليه', "Hear a short dialogue from this chapter's sentences, then answer")}</span>
                </button>
            ) : null}

            <button type="button" className="p2-gate" onClick={props.onTest}>
                <span className="p2-gate-t">{t(props.testScore != null ? 'بوابة الفصل · عدّيتها' : 'بوابة الفصل', props.testScore != null ? 'Chapter gate · passed' : 'Chapter gate')}</span>
                <span className="p2-gate-m">
                    {props.testScore != null
                        ? t(`نتيجتك ${ar(props.testScore)}٪ · تقدر تعيدها في أي وقت`, `Your score ${props.testScore}% · you can retake it any time`)
                        : t('اختبار قصير على كل الفصل، بيقفل لما تخلّص الدروس', 'A short test on the whole chapter, unlocked when you finish the lessons')}
                </span>
                <Icon name="chevron" size={16} />
            </button>

            <button type="button" className="p2-cta" onClick={() => props.onLesson(props.unit.lessons[Math.min(props.doneLessons, props.unit.lessons.length - 1)].id)}>
                <Icon name="play" size={16} />
                {props.doneLessons === 0 ? t('ابدأ الدرس الأول', 'Start the first lesson') : props.doneLessons >= props.totalLessons ? t('راجع الفصل', 'Review the chapter') : t('كمّل الدرس الجاي', 'Continue to the next lesson')}
            </button>
        </div>
    );
}
