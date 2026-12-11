import type { LiveApi } from './api.ts';
import type { WallClock } from './wall-clock.ts';

export const BEAT_MS = 30_000;

/** Under this many awake, the page says it is quiet, and the boss fight replays the night before. */
export const QUIET_BELOW = 5;

/** What the page knows of who is awake: the count from the last beat, or that the last beat went nowhere. */
export interface Awake {
    readonly count: number | null;
    readonly quiet: boolean;
    readonly offline: boolean;
}

export interface Presence {
    view: () => Awake;
    subscribe: (listener: () => void) => () => void;
    stop: () => void;
}

/**
 * Beats now and every 30 seconds after, counted from when each beat starts, with the page's random id and its band at the time. The id lives only in this
 * closure, so it goes with the page.
 */
export function startPresence(api: LiveApi, clock: WallClock, id: string, bandAt: (utc: number) => number): Presence {
    let view: Awake = { count: null, quiet: false, offline: false };
    const listeners = new Set<() => void>();
    let timer = 0;
    let stopped = false;

    const beat = async () => {
        // Beats keep time from when each starts, so a slow answer does not push the next one back.
        timer = clock.setTimeout(() => void beat(), BEAT_MS);
        const answer = await api.beat(id, bandAt(clock.now()));
        if (stopped) return;
        view = answer.ok ? awake(answer.value.awake) : { ...view, offline: true };
        listeners.forEach((listener) => listener());
    };
    void beat();

    return {
        view: () => view,
        subscribe(listener) {
            listeners.add(listener);

            return () => void listeners.delete(listener);
        },
        stop() {
            stopped = true;
            clock.clearTimeout(timer);
        },
    };
}

export const awake = (count: number): Awake => ({ count, quiet: count < QUIET_BELOW, offline: false });

/** An id for this page, as the server takes it: 16 hex digits, from 8 random bytes. */
export function pageId(bytes: Uint8Array = crypto.getRandomValues(new Uint8Array(8))): string {
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
