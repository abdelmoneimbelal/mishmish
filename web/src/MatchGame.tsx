/** لعبة التوصيل: five English words on one side, their meanings on the other.
 *  Tap a word, tap its meaning, and the pair locks in. Every right pair is
 *  points; the board ends when the five are matched. */
import React, { useMemo, useState } from 'react';
import { wordById } from './content';
import { t } from './chrome';
import { Mascot, POINTS, announce, award, chime } from './mishmish';

function shuffle<T>(list: T[], seed: number): T[] {
    const out = list.slice();
    let s = seed || 7;
    for (let i = out.length - 1; i > 0; i -= 1) {
        s = (s * 9301 + 49297) % 233280;
        const j = Math.floor((s / 233280) * (i + 1));
        const tmp = out[i];
        out[i] = out[j];
        out[j] = tmp;
    }
    return out;
}

export function MatchGame(props: { ids: string[]; onDone: () => void }) {
    const pairs = useMemo(
        () => props.ids.map((id) => wordById.get(id)).filter(Boolean).slice(0, 5) as { id: string; w: string; ar: string }[],
        [props.ids]
    );
    const [left] = useState(() => shuffle(pairs.map((p) => p.id), 11));
    const [right] = useState(() => shuffle(pairs.map((p) => p.id), 23));
    const [picked, setPicked] = useState<string | null>(null);
    const [done, setDone] = useState<string[]>([]);
    const [wrong, setWrong] = useState<string | null>(null);
    const [misses, setMisses] = useState(0);

    if (pairs.length < 2) {
        return (
            <div className="mm-match">
                <p className="mm-match-lead">{t('محتاج كلمتين على الأقل عشان نلعب.', 'Two words at least to play.')}</p>
                <button type="button" className="mm-match-cta" onClick={props.onDone}>
                    {t('رجوع', 'Back')}
                </button>
            </div>
        );
    }

    const finished = done.length === pairs.length;

    const tapRight = (id: string) => {
        if (!picked || done.indexOf(id) >= 0) return;
        if (picked === id) {
            const next = [...done, id];
            setDone(next);
            setPicked(null);
            setWrong(null);
            chime('right');
            award(POINTS.right);
            announce();
            if (next.length === pairs.length) chime('finish');
        } else {
            setMisses(misses + 1);
            setWrong(id);
            chime('wrong');
            setTimeout(() => setWrong(null), 450);
        }
    };

    return (
        <div className="mm-match">
            <div className="mm-match-top">
                <Mascot mood={finished ? 'cheer' : 'idle'} size={64} />
                <div>
                    <span className="mm-match-title">{t('لعبة التوصيل', 'Matching game')}</span>
                    <span className="mm-match-sub">
                        {finished ? t('خلصت الخمسة. تمام.', 'All five matched.') : t('وصّل كل كلمة بمعناها.', 'Match each word to its meaning.')}
                    </span>
                </div>
            </div>

            <div className="mm-match-board">
                <div className="mm-match-col">
                    {left.map((id) => {
                        const w = wordById.get(id);
                        if (!w) return null;
                        const isDone = done.indexOf(id) >= 0;
                        return (
                            <button
                                key={id}
                                type="button"
                                className={`mm-match-cell${isDone ? ' mm-match-done' : ''}${picked === id ? ' mm-match-picked' : ''}`}
                                onClick={() => !isDone && setPicked(id)}
                                disabled={isDone}
                            >
                                {w.w}
                            </button>
                        );
                    })}
                </div>
                <div className="mm-match-col">
                    {right.map((id) => {
                        const w = wordById.get(id);
                        if (!w) return null;
                        const isDone = done.indexOf(id) >= 0;
                        return (
                            <button
                                key={id}
                                type="button"
                                className={`mm-match-cell${isDone ? ' mm-match-done' : ''}${wrong === id ? ' mm-match-wrong' : ''}`}
                                onClick={() => tapRight(id)}
                                disabled={isDone}
                            >
                                {w.ar}
                            </button>
                        );
                    })}
                </div>
            </div>

            {finished ? (
                <button type="button" className="mm-match-cta" onClick={props.onDone}>
                    {t('تمام', 'Done')}
                </button>
            ) : (
                <p className="mm-match-lead">
                    {picked ? t('دلوقتي دوس على المعنى.', 'Now tap the meaning.') : t('ابدأ بكلمة من الشمال.', 'Start with a word on the left.')}
                    {misses > 0 ? t(` · غلطت ${misses}`, ` · ${misses} misses`) : ''}
                </p>
            )}
        </div>
    );
}
