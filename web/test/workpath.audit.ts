import { buildSession } from '../src/engine';
import { sentenceById, wordById } from '../src/content';

const profile: any = { purpose: 'work', level: 1, minutes: 10, time: 'evening', startedOn: '2026-01-01' };

for (let n = 0; n < 10; n++) {
    const stats: any = { days: {}, streak: 0, lastDay: '', sessions: n };
    const s = buildSession(profile, {}, stats);
    const ids = [...new Set(s.steps.map((st) => st.item.id))];
    const lines = ids.slice(0, 4).map((id) => {
        const it: any = sentenceById.get(id) || wordById.get(id);
        return `${it.en}${it.w ? '' : ''} — ${it.ar}`;
    });
    console.log(`session ${n + 1}  theme=${s.theme}  items=${ids.length}`);
    for (const l of lines) console.log('   ' + l);
}
