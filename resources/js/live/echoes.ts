import type { Echoes } from './api.ts';

/** The width of a slot the server records hits in (`src/live/echoes.rs`). */
export const SLOT_SECONDS = 10;

/**
 * How many of the night before's hits fall from `from` up to, not including, `to`, both in seconds into the hour. Each
 * slot's hits are spread evenly across its ten seconds, so a replay keeps the night's rhythm.
 */
export function echoesBetween(echoes: Echoes, from: number, to: number): number {
    let due = 0;
    for (const [start, count] of echoes.hits) due += hitsBefore(to, start, count) - hitsBefore(from, start, count);

    return due;
}

/** How many of the `count` hits of the slot at `start` come before `second`: hit n is at `start + n * 10 / count`. */
const hitsBefore = (second: number, start: number, count: number): number =>
    Math.min(count, Math.max(0, Math.ceil(((second - start) * count) / SLOT_SECONDS)));
