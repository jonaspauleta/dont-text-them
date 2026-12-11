/** Where the game gets its time and timers, so a browser test can drive a whole session without waiting. */
export interface Clock {
    /** Milliseconds from any fixed starting point. */
    now: () => number;
    setTimeout: (callback: () => void, ms: number) => number;
    clearTimeout: (handle: number) => void;
}

export const realClock: Clock = {
    now: () => performance.now(),
    setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms) as unknown as number,
    clearTimeout: (handle) => globalThis.clearTimeout(handle),
};
