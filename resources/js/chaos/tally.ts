import { type EffectEvent, isHit } from './events.ts';

/** The running numbers behind the combo counter and the two currencies. None of them is the visitor's real score. */
export interface Tally {
    readonly hits: number;
    /** Hits in a row since the last miss. */
    readonly combo: number;
    /** The first currency: the damage dealt, plus a coin for every flag picked. */
    readonly coins: number;
    /** The second currency: one for every hit. */
    readonly regret: number;
}

export const emptyTally: Tally = { hits: 0, combo: 0, coins: 0, regret: 0 };

export const SLOT_EVERY = 5;
export const ACHIEVEMENT_EVERY = 4;

export function tally(before: Tally, event: EffectEvent): Tally {
    if (isHit(event)) {
        return {
            hits: before.hits + 1,
            combo: before.combo + 1,
            coins: before.coins + event.amount,
            regret: before.regret + 1,
        };
    }
    if (event.kind === 'miss') return { ...before, combo: 0 };
    if (event.kind === 'pick') return { ...before, coins: before.coins + 1 };

    return before;
}

/** The hit that was just counted is every fifth one. */
export const slotDue = (before: Tally, after: Tally): boolean =>
    after.hits !== before.hits && after.hits % SLOT_EVERY === 0;

/** The hit that was just counted is the third, seventh, eleventh and so on. */
export const achievementDue = (before: Tally, after: Tally): boolean =>
    after.hits !== before.hits && after.hits % ACHIEVEMENT_EVERY === ACHIEVEMENT_EVERY - 1;
