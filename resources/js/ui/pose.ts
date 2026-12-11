import { attackLunge, hitReaction, idleBob } from '../sprite/draw.ts';
import { HIT_STOP_MS, SHAKE_STEP_MS, SHAKE_STEPS } from './timing.ts';

/** What a blow does to the stage: the monster is knocked back, the picture shakes or stops for a beat, something flashes. */
export interface Feel {
    readonly knock: boolean;
    readonly shake: boolean;
    readonly stop: boolean;
    /** Which flash the governor allowed: none, the sprite's own, or the whole stage's (the sprite's as well). */
    readonly flash: 'none' | 'sprite' | 'stage';
}

/** A blow that has landed, `start` being the game's time at the impact. */
export interface Blow extends Feel {
    readonly start: number;
}

/** The monster's own motion, begun at `start`. */
export interface Motion {
    readonly kind: 'lunge' | 'snap';
    readonly start: number;
}

export interface PoseInput {
    /** The game's time. */
    readonly time: number;
    /** Screen pixels to a sprite pixel, and to a step of the scene. */
    readonly scale: number;
    readonly unit: number;
    readonly calm: boolean;
    readonly motion: Motion | null;
    readonly blow: Blow | null;
}

/** Where the monster is drawn and what is drawn over it, all in screen pixels. */
export interface Pose {
    /** The monster's offset: knocked back, and bobbing or lunging. */
    readonly dx: number;
    readonly dy: number;
    /** The whole picture's offset. */
    readonly shake: number;
    /** The sprite is drawn white. */
    readonly flash: boolean;
    /** The whole stage is washed white. */
    readonly wash: boolean;
    /** Calm mode's answer to a blow: the sprite dims where it would have moved. */
    readonly dim: boolean;
}

const SNAP_MS = 140;
const SNAP_HOP = -3;
/** Calm mode dims the monster for this long where a blow would otherwise move it. */
const DIM_MS = 120;

/**
 * The time the monster's motion runs on. For the hit stop's length after an impact it stands still, then it goes on from
 * the game's clock, so the bob and a lunge are held with everything else.
 */
export function motionTime(time: number, blow: Blow | null, calm = false): number {
    if (calm || blow === null || !blow.stop) return time;
    const elapsed = time - blow.start;

    return elapsed >= 0 && elapsed < HIT_STOP_MS ? blow.start : time;
}

/** The pose of the monster at `time`: pure, so the draw loop only has to paint it. */
export function pose({ time, scale, unit, calm, motion, blow }: PoseInput): Pose {
    const held = motionTime(time, blow, calm);
    let dy = calm ? 0 : idleBob(held) * scale;
    if (motion !== null && !calm) {
        const elapsed = held - motion.start;
        if (motion.kind === 'lunge') dy += attackLunge(elapsed) * scale;
        if (motion.kind === 'snap' && elapsed >= 0 && elapsed < SNAP_MS) dy += SNAP_HOP * scale;
    }
    if (blow === null) return { dx: 0, dy, shake: 0, flash: false, wash: false, dim: false };

    const elapsed = time - blow.start;
    if (calm) return { dx: 0, dy, shake: 0, flash: false, wash: false, dim: elapsed >= 0 && elapsed < DIM_MS };

    // The knockback and the shake begin when the stop is over.
    const moving = elapsed - (blow.stop ? HIT_STOP_MS : 0);
    const step = Math.floor(moving / SHAKE_STEP_MS);
    const flash = blow.flash !== 'none' && hitReaction(elapsed).flash;

    return {
        dx: blow.knock ? hitReaction(moving).dx * scale : 0,
        dy,
        shake: blow.shake && step >= 0 && step < SHAKE_STEPS ? (step % 2 === 0 ? 1 : -1) * unit : 0,
        flash,
        wash: flash && blow.flash === 'stage',
        dim: false,
    };
}
