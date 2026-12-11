import type { Clock } from './clock.ts';

export interface ManualClock extends Clock {
    /** Moves time forward, running every timer that falls due on the way, earliest first. */
    advance: (ms: number) => void;
}

export function manualClock(): ManualClock {
    let time = 0;
    let lastHandle = 0;
    const timers = new Map<number, { at: number; callback: () => void }>();

    return {
        now: () => time,
        setTimeout(callback, ms) {
            timers.set(++lastHandle, { at: time + Math.max(0, ms), callback });

            return lastHandle;
        },
        clearTimeout: (handle) => void timers.delete(handle),
        advance(ms) {
            const target = time + ms;
            for (;;) {
                // Handles rise in the order timers were set, so equal times run first come, first served.
                const [handle, due] = [...timers.entries()]
                    .filter(([, timer]) => timer.at <= target)
                    .sort(([a, x], [b, y]) => x.at - y.at || a - b)[0] ?? [0, null];
                if (due === null) break;
                timers.delete(handle);
                time = Math.max(time, due.at);
                due.callback();
            }
            time = target;
        },
    };
}
