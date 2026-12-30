// The plan's pure part: what it opens with, from the goal and nothing else.
// Kept out of the component file so it can be tested without React.
import { PLANS, PURPOSES, SCENARIOS } from './content';
import type { Profile, Purpose, Scenario } from './content';

export function purposeOf(value: Purpose) {
    return PURPOSES.find((p) => p.value === value) || PURPOSES[PURPOSES.length - 1];
}

/** The first topics the plan puts in front of him, in order. */
export function planTopics(profile: Profile): Scenario[] {
    const order = PLANS[profile.purpose] || PLANS.general;
    return order.slice(0, 3);
}

export function planLine(profile: Profile): string {
    const topics = planTopics(profile).map((t) => SCENARIOS[t].ar);
    return `بنبدأ بـ${topics.join('، ')}`;
}
