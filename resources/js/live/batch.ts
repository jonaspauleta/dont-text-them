import type { WallClock } from './wall-clock.ts';

export const BATCH_MS = 250;

export interface Batcher {
    tap: () => void;
    /** Sends what is waiting now and stops. */
    stop: () => void;
}

/** Gathers taps and sends them as one count, 250 milliseconds after the first tap of each batch. */
export function createBatcher(clock: WallClock, send: (count: number) => void): Batcher {
    let waiting = 0;
    let timer: number | null = null;

    const flush = () => {
        timer = null;
        if (waiting === 0) return;
        const count = waiting;
        waiting = 0;
        send(count);
    };

    return {
        tap() {
            waiting += 1;
            timer ??= clock.setTimeout(flush, BATCH_MS);
        },
        stop() {
            if (timer !== null) clock.clearTimeout(timer);
            flush();
        },
    };
}
