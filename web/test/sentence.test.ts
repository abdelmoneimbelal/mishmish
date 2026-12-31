// An assembled sentence: the punctuation belongs to the word, not to a gap.
import { joinChips } from '../src/engine';
import { SENTENCES } from '../src/content';

let pass = 0;
const failures: string[] = [];
function ok(name: string, cond: boolean, detail = '') {
    if (cond) pass += 1;
    else failures.push(name + (detail ? ' — ' + detail : ''));
}

ok('full stop sits against the word', joinChips(['I', 'want', 'to', 'scene', '.']) === 'I want to scene.');
ok('comma sits against the word', joinChips(['Well', ',', 'yes']) === 'Well, yes');
ok('question mark sits against the word', joinChips(['Where', 'is', 'it', '?']) === 'Where is it?');
ok('no gap before punctuation', !/\s[.,!?;:]/.test(joinChips(['a', 'b', '!'])));
ok('words keep their spaces', joinChips(['a', 'b', 'c']) === 'a b c');
ok('empty stays empty', joinChips([]) === '');

// Every real sentence in the corpus survives being split into chips and rejoined.
const bad: string[] = [];
for (const s of SENTENCES) {
    const chips = s.en.split(/\s+/);
    const back = joinChips(chips);
    if (back !== s.en.replace(/\s+/g, ' ').trim()) bad.push(s.en + ' -> ' + back);
}
ok('every corpus sentence round-trips', bad.length === 0, bad.slice(0, 3).join(' | '));

console.log(`sentence: ${pass} passed, ${failures.length} failed`);
for (const f of failures) console.log('FAIL ' + f);
if (failures.length) process.exitCode = 1;
