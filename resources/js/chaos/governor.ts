/** The most flashes the page may show in any rolling second. */
export const MAX_FLASHES_PER_SECOND = 3;
/** A frame longer than this is a slow one, and particles are the first thing to go. */
export const SLOW_FRAME_MS = 20;
export const MAX_PARTICLES = 80;
/** A frame this long is not just slow but stalled: below 25 frames a second, which a steady 30 is not. */
export const STALLED_FRAME_MS = 40;
/** Stalled frames in a row, with no particles left to drop, before the ambient effects go too. */
export const SLOW_STREAK = 6;

const SECOND_MS = 1000;
const FPS_WINDOW = 30;

/** Every kind of effect that asks the governor before it starts. */
export type Effect = 'flash' | 'shake' | 'number' | 'banner' | 'slot' | 'notification' | 'ad' | 'ticker' | 'sound';

/**
 * What the game puts up by itself. It goes when frames stay stalled, after the particles. What answers a tap (the
 * shake and hit stop, the slot, numbers, banners and sound) stays, because a tap's answer is not optional.
 */
const AMBIENT: ReadonlySet<Effect> = new Set(['notification', 'ad', 'ticker']);

export interface GovernorStats {
    /** Flashes let through in the last second. */
    readonly flashes: number;
    /** The ambient effects are being shed. */
    readonly shed: boolean;
    readonly particles: number;
    readonly fps: number;
}

/** The one authority every effect asks before it starts. */
export interface Governor {
    /**
     * Asks to start `effect`. A yes for a flash counts against the second's budget, so ask once per flash and only when it
     * will be shown.
     */
    allow: (effect: Effect) => boolean;
    /** Takes the time of a frame in the page's own frame clock (the one `requestAnimationFrame` hands out). */
    frame: (timestamp: number) => void;
    /** The page was hidden or shown: the next frame's gap measures the wait, not a frame, so it is not counted. */
    resetFrames: () => void;
    /** The most particles that may be alive right now: all of the budget, or half of what is alive after a slow frame. */
    particleLimit: () => number;
    /** How many of `wanted` new particles may start. */
    allowParticles: (wanted: number) => number;
    /** The particle field says how many are alive. */
    setParticles: (live: number) => void;
    /** The ambient effects are shed: frames stay stalled and no particles are left to drop. The ones on screen should rest. */
    shedding: () => boolean;
    /** Calls `listener` whenever `shedding` changes, and gives back a way to stop. */
    subscribe: (listener: () => void) => () => void;
    stats: () => GovernorStats;
}

/** `now` is the clock the flash budget is counted on, so a test can move it by hand. */
export function createGovernor(now: () => number): Governor {
    let flashes: number[] = [];
    let particles = 0;
    let slow = false;
    let stalledStreak = 0;
    let shed = false;
    const listeners = new Set<() => void>();
    let lastFrame: number | null = null;
    const gaps: number[] = [];

    const judge = () => {
        const now = stalledStreak >= SLOW_STREAK && particles === 0;
        if (now === shed) return;
        shed = now;
        listeners.forEach((listener) => listener());
    };

    const recentFlashes = () => {
        const cutoff = now() - SECOND_MS;
        flashes = flashes.filter((at) => at > cutoff);

        return flashes.length;
    };
    const particleLimit = () => (slow ? Math.floor(particles / 2) : MAX_PARTICLES);

    return {
        allow(effect) {
            if (effect === 'flash') {
                if (recentFlashes() >= MAX_FLASHES_PER_SECOND) return false;
                flashes.push(now());

                return true;
            }

            return !(AMBIENT.has(effect) && shed);
        },
        frame(timestamp) {
            if (lastFrame !== null) {
                const gap = timestamp - lastFrame;
                slow = gap > SLOW_FRAME_MS;
                stalledStreak = gap > STALLED_FRAME_MS ? stalledStreak + 1 : 0;
                gaps.push(gap);
                if (gaps.length > FPS_WINDOW) gaps.shift();
            }
            lastFrame = timestamp;
            judge();
        },
        resetFrames() {
            lastFrame = null;
            slow = false;
            stalledStreak = 0;
            judge();
        },
        particleLimit,
        allowParticles: (wanted) => Math.max(0, Math.min(wanted, particleLimit() - particles)),
        setParticles(live) {
            particles = live;
            judge();
        },
        shedding: () => shed,
        subscribe(listener) {
            listeners.add(listener);

            return () => void listeners.delete(listener);
        },
        stats() {
            const mean = gaps.reduce((sum, gap) => sum + gap, 0) / (gaps.length || 1);

            return {
                flashes: recentFlashes(),
                shed,
                particles,
                fps: gaps.length === 0 ? 0 : Math.round(SECOND_MS / mean),
            };
        },
    };
}
