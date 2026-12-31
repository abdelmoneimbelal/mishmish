// The level test and the placement test, on the real course data. No mocks.
//   bash test/run-all.sh
import {
    CEFR_ORDER,
    EMPTY_COURSE,
    PLACEMENT_PER_LEVEL,
    TEST_PASS,
    currentLevel,
    levelItems,
    levelOfItem,
    levelTest,
    passesTest,
    placementScore,
    placementTest,
    startLevel,
    withPlacement,
} from '../src/course';
import type { Cefr } from '../src/course';

let pass = 0;
const failures: string[] = [];
function ok(name: string, cond: boolean, detail = '') {
    if (cond) {
        pass += 1;
    } else {
        failures.push(name + (detail ? ' — ' + detail : ''));
    }
}

// 1. A level test asks sixteen different items, all from its own level.
for (const level of CEFR_ORDER) {
    const items = levelTest(level, 7);
    const unique = new Set(items);
    ok(`${level}: 16 items`, items.length === 16, `got ${items.length}`);
    ok(`${level}: no repeats`, unique.size === items.length, `${unique.size} unique of ${items.length}`);
    const foreign = items.filter((id) => levelOfItem(id) !== level);
    ok(`${level}: only its own items`, foreign.length === 0, foreign.slice(0, 3).join(', '));
    ok(`${level}: has material`, levelItems(level).length >= 16, `${levelItems(level).length} items`);
}

// 2. The placement asks the same number at every level, easiest first.
const place = placementTest(11);
ok('placement: 3 per level', place.length === PLACEMENT_PER_LEVEL * CEFR_ORDER.length, `got ${place.length}`);
ok('placement: no repeats', new Set(place).size === place.length);
const perLevel = CEFR_ORDER.map((l) => place.filter((id) => levelOfItem(id) === l).length);
ok('placement: every level asked', perLevel.every((n) => n === PLACEMENT_PER_LEVEL), perLevel.join('/'));
const firstLevel = levelOfItem(place[0]);
ok('placement: starts at A1', firstLevel === 'A1', String(firstLevel));

// 3. The pass rule: four fifths, and never on an empty run.
ok('pass rule is 0.8', TEST_PASS === 0.8, String(TEST_PASS));
ok('16 of 16 passes', passesTest(16, 16));
ok('13 of 16 passes', passesTest(13, 16), String(13 / 16));
ok('12 of 16 fails', !passesTest(12, 16), String(12 / 16));
ok('16 of 20 passes', passesTest(16, 20), String(16 / 20));
ok('15 of 20 fails', !passesTest(15, 20), String(15 / 20));
ok('nothing answered never passes', !passesTest(0, 0));

// 4. The placement score reads the log, not the answer count.
const allRight = placementScore(place.map((item) => ({ item, correct: true })));
ok('all right places at C2', allRight.level === 'C2', allRight.level);
const onlyA1 = placementScore(place.map((item) => ({ item, correct: levelOfItem(item) === 'A1' })));
ok('only A1 right places at A1', onlyA1.level === 'A1', onlyA1.level);
const weakA1 = placementScore(place.map((item) => ({ item, correct: false })));
ok('nothing right places at A1', weakA1.level === 'A1', weakA1.level);
const a2Half = placementScore(
    place.map((item, i) => ({ item, correct: levelOfItem(item) === 'A1' || (levelOfItem(item) === 'A2' && i % 2 === 0) })),
);
ok('half of A2 stops at A1', a2Half.level === 'A1', a2Half.level);

// 5. A placement result moves the plan to that level.
for (const level of ['A2', 'B1', 'B2'] as Cefr[]) {
    const moved = withPlacement(EMPTY_COURSE, { level, correct: 18, answered: 18, log: [] } as any);
    ok(`placed ${level} sets the level`, currentLevel(moved) === level, currentLevel(moved));
    ok(`placed ${level} sets the start`, startLevel(moved) === level, String(startLevel(moved)));
}
ok('empty course starts at A1', currentLevel(EMPTY_COURSE) === 'A1', currentLevel(EMPTY_COURSE));
ok('no placement, no start level', startLevel(EMPTY_COURSE) === null);

console.log(`leveltest: ${pass} passed, ${failures.length} failed`);
for (const f of failures) console.log('FAIL ' + f);
if (failures.length) process.exitCode = 1;
