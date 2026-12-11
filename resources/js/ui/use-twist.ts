import { copy } from '../game/data.ts';
import { TWIST_FALL_MS, TWIST_LINE_MS, TWIST_SILENCE_MS } from './timing.ts';
import { useBeats } from './use-steps.ts';

const FIRST_LINE_MS = TWIST_FALL_MS + TWIST_SILENCE_MS;

/**
 * The twist's moments, in milliseconds from its start: the ex has fallen, the silence is over and the first line comes,
 * each further line, and a last beat after the final line.
 */
export const TWIST_AT: readonly number[] = [
    TWIST_FALL_MS,
    FIRST_LINE_MS,
    ...copy.twist.map((_, n) => FIRST_LINE_MS + (n + 1) * TWIST_LINE_MS),
];

export interface Twist {
    /** The ex falls, the stage holds its breath, the lines come with the visitor's monster walking in, and it is over. */
    readonly beat: 'falling' | 'silent' | 'speaking' | 'done';
    /** How many of the twist's lines are showing. */
    readonly lines: number;
}

/** Where the twist stands once `passed` of its moments have gone. */
export function twistAt(passed: number): Twist {
    if (passed === 0) return { beat: 'falling', lines: 0 };
    if (passed === 1) return { beat: 'silent', lines: 0 };
    if (passed <= copy.twist.length + 1) return { beat: 'speaking', lines: passed - 1 };

    return { beat: 'done', lines: copy.twist.length };
}

/** The twist as it runs, from the moment `active` turns on, on the game's clock. */
export function useTwist(active: boolean): Twist {
    return twistAt(useBeats(TWIST_AT, active));
}
