import type { Clock } from './clock.ts';

export interface IdleTimer {
    /** Starts the wait again from now. */
    restart: () => void;
    stop: () => void;
}

/** Calls `onIdle` once `ms` pass without a `restart`. It waits from the first `restart`, not before. */
export function idleTimer(clock: Clock, ms: number, onIdle: () => void): IdleTimer {
    let handle: number | null = null;
    const stop = () => {
        if (handle !== null) clock.clearTimeout(handle);
        handle = null;
    };

    return {
        restart() {
            stop();
            handle = clock.setTimeout(() => {
                handle = null;
                onIdle();
            }, ms);
        },
        stop,
    };
}
