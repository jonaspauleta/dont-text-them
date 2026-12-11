/** The live layer's time: the real date, because 2am is a time of day, and timers that run while the game's clock stands still. */
export interface WallClock {
    /** Milliseconds since the epoch. */
    now: () => number;
    setTimeout: (callback: () => void, ms: number) => number;
    clearTimeout: (handle: number) => void;
}

export const wallClock: WallClock = {
    now: () => Date.now(),
    setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms) as unknown as number,
    clearTimeout: (handle) => globalThis.clearTimeout(handle),
};
