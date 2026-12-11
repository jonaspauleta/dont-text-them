import type { Echoes } from './api.ts';

/** The width of a slot the server records hits in (`src/live/echoes.rs`). */
export const SLOT_SECONDS = 10;

/**
 * How many of the night before's hits fall from `from` up to, not including, `to`, both in seconds into the hour. Each
 * slot's hits are spread evenly across its ten seconds, so a replay keeps the night's rhythm.
 */
export function echoesBetween(echoes: Echoes, from: number, to: number): number {
    let due = 0;
    for (const [start, count] of echoes.hits) {
        if (start + SLOT_SECONDS <= from || start >= to) continue;
        for (let hit = 0; hit < count; hit++) {
            const at = start + (hit * SLOT_SECONDS) / count;
            if (at >= from && at < to) due += 1;
        }
    }

    return due;
}
