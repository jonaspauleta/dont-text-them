import { attackLunge, hitReaction, idleBob } from '../sprite/draw.ts';
import { HIT_STOP_MS, SHAKE_STEP_MS, SHAKE_STEPS, TWIST_FALL_MS, TWIST_WALK_MS } from './timing.ts';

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
    /** A fall stays down once it has landed; a walk-in ends on the spot the monster stands. */
    readonly kind: 'lunge' | 'snap' | 'fall' | 'walk';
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
    /** The stage's width in screen pixels: how far off to one side a walk starts. */
    readonly span: number;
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
    /** How far the sprite has turned over, in radians clockwise, about its middle. */
    readonly tilt: number;
    /** How much of the sprite shows, from 0 to 1: it grows faint as it falls and fades in as it arrives. */
    readonly fade: number;
    /** How far the sprite stands from its place, towards the right of the screen. */
    readonly slide: number;
}

const SNAP_MS = 140;
/** A fall turns the monster over in this many steps, one pixel-art frame each, and leaves it this faint. */
const FALL_STEPS = 6;
const FALL_FADE = 0.45;
/** A walk covers this much of the stage's width, hopping every HOP_MS. */
const WALK_REACH = 0.6;
const HOP_MS = 150;
const HOP_HEIGHT = 2;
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

/** The way a fall looks `elapsed` ms in, as a share of the way down: it speeds up, and moves in whole steps. */
const fallen = (elapsed: number) =>
    Math.round(Math.min(1, Math.max(0, elapsed / TWIST_FALL_MS)) ** 2 * FALL_STEPS) / FALL_STEPS;

/** The arrival of a walk `elapsed` ms in, from 0 (far off) to 1 (here). */
const arrived = (elapsed: number) => Math.min(1, Math.max(0, elapsed / TWIST_WALK_MS));

/** The pose of the monster at `time`: pure, so the draw loop only has to paint it. */
export function pose({ time, scale, unit, calm, motion, blow, span }: PoseInput): Pose {
    const held = motionTime(time, blow, calm);
    let dy = calm ? 0 : idleBob(held) * scale;
    let tilt = 0;
    let fade = 1;
    let slide = 0;
    if (motion !== null) {
        const elapsed = held - motion.start;
        if (!calm) {
            if (motion.kind === 'lunge') dy += attackLunge(elapsed) * scale;
            if (motion.kind === 'snap' && elapsed >= 0 && elapsed < SNAP_MS) dy += SNAP_HOP * scale;
        }
        // Calm mode keeps the story and drops the movement: the ex goes faint where it fell, the other fades in where it stands.
        if (motion.kind === 'fall') {
            fade = 1 - FALL_FADE * fallen(elapsed);
            tilt = calm ? 0 : fallen(elapsed) * (Math.PI / 2);
        }
        if (motion.kind === 'walk') {
            const left = 1 - arrived(elapsed);
            fade = calm ? 1 - left : 1;
            if (!calm) {
                slide = Math.round((left * span * WALK_REACH) / unit) * unit;
                if (left > 0) dy -= (Math.floor(elapsed / HOP_MS) % 2) * HOP_HEIGHT * scale;
            }
        }
    }
    const resting = { dx: 0, dy, shake: 0, flash: false, wash: false, dim: false, tilt, fade, slide };
    if (blow === null) return resting;

    const elapsed = time - blow.start;
    if (calm) return { ...resting, dim: elapsed >= 0 && elapsed < DIM_MS };

    // The knockback and the shake begin when the stop is over.
    const moving = elapsed - (blow.stop ? HIT_STOP_MS : 0);
    const step = Math.floor(moving / SHAKE_STEP_MS);
    const flash = blow.flash !== 'none' && hitReaction(elapsed).flash;

    return {
        ...resting,
        dx: blow.knock ? hitReaction(moving).dx * scale : 0,
        shake: blow.shake && step >= 0 && step < SHAKE_STEPS ? (step % 2 === 0 ? 1 : -1) * unit : 0,
        flash,
        wash: flash && blow.flash === 'stage',
    };
}
