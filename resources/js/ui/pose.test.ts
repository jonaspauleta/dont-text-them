import { describe, expect, it } from 'vite-plus/test';

import { type Blow, motionTime, pose, type PoseInput } from './pose.ts';
import { HIT_STOP_MS, SHAKE_STEP_MS, SHAKE_STEPS } from './timing.ts';

/** The idle bob changes pose every 450 ms: a blow that starts just before a change shows whether the stop holds it. */
const BOB_CHANGE = 450;
const START = BOB_CHANGE - 10;

const blow = (overrides: Partial<Blow> = {}): Blow => ({
    knock: true,
    shake: true,
    stop: true,
    flash: 'sprite',
    start: START,
    ...overrides,
});
const posed = (time: number, overrides: Partial<PoseInput> = {}) =>
    pose({ time, scale: 4, unit: 4, calm: false, motion: null, blow: blow(), ...overrides });

describe('the feel of a hit', () => {
    it('stops the picture for 20 to 50 ms', () => {
        expect(HIT_STOP_MS).toBeGreaterThanOrEqual(20);
        expect(HIT_STOP_MS).toBeLessThanOrEqual(50);
    });

    it('shakes for under 150 ms', () => {
        expect(SHAKE_STEP_MS * SHAKE_STEPS).toBeLessThan(150);
    });
});

describe('the hit stop', () => {
    it('holds the sprite where it was for the whole stop, though the clock goes on', () => {
        const atImpact = posed(START);

        for (const into of [1, HIT_STOP_MS / 2, HIT_STOP_MS - 1]) {
            expect(posed(START + into), `${into} ms in`).toEqual(atImpact);
        }
        // Without the stop the idle bob would have stepped a few milliseconds in.
        expect(posed(START + HIT_STOP_MS - 1, { blow: blow({ stop: false, knock: false, shake: false }) }).dy).not.toBe(
            atImpact.dy,
        );
    });

    it('lets the knockback and the shake begin only when the stop is over', () => {
        expect(posed(START + HIT_STOP_MS - 1)).toMatchObject({ dx: 0, shake: 0 });
        expect(posed(START + HIT_STOP_MS)).toMatchObject({ dx: -8, shake: 4 });
    });

    it('goes on from the clock once it is over', () => {
        expect(motionTime(START + HIT_STOP_MS, blow())).toBe(START + HIT_STOP_MS);
        expect(motionTime(START + 1000, blow())).toBe(START + 1000);
    });

    it('holds nothing without a stop, before the blow or in calm mode', () => {
        expect(motionTime(START + 10, blow({ stop: false }))).toBe(START + 10);
        expect(motionTime(START + 10, null)).toBe(START + 10);
        expect(motionTime(START - 5, blow())).toBe(START - 5);
        expect(motionTime(START + 10, blow(), true)).toBe(START + 10);
    });

    it('holds a lunge in the air as well', () => {
        const motion = { kind: 'lunge', start: START - 100 } as const;
        const atImpact = posed(START, { motion });

        expect(atImpact.dy).not.toBe(0);
        expect(posed(START + HIT_STOP_MS - 1, { motion })).toEqual(atImpact);
    });
});

describe('the shake', () => {
    it('is four steps to alternate sides, and then still', () => {
        const sides = Array.from({ length: SHAKE_STEPS }, (_, step) =>
            Math.sign(posed(START + HIT_STOP_MS + step * SHAKE_STEP_MS).shake),
        );

        expect(sides).toEqual([1, -1, 1, -1]);
        expect(posed(START + HIT_STOP_MS + SHAKE_STEPS * SHAKE_STEP_MS).shake).toBe(0);
    });

    it('does not happen when the blow does not shake', () => {
        expect(posed(START + HIT_STOP_MS, { blow: blow({ shake: false }) }).shake).toBe(0);
    });
});

describe('the flash', () => {
    it('lasts 90 ms from the impact, stop included', () => {
        expect(posed(START).flash).toBe(true);
        expect(posed(START + HIT_STOP_MS).flash).toBe(true);
        expect(posed(START + 89).flash).toBe(true);
        expect(posed(START + 90).flash).toBe(false);
    });

    it('washes the stage only for a flash of the whole stage', () => {
        expect(posed(START).wash).toBe(false);
        expect(posed(START, { blow: blow({ flash: 'stage' }) })).toMatchObject({ flash: true, wash: true });
        expect(posed(START + 90, { blow: blow({ flash: 'stage' }) })).toMatchObject({ flash: false, wash: false });
    });

    it('is not there when the governor said no', () => {
        expect(posed(START, { blow: blow({ flash: 'none' }) })).toMatchObject({ flash: false, wash: false });
    });
});

describe('calm', () => {
    it('dims the sprite for a moment and moves nothing', () => {
        const dimmed = posed(START + 50, { calm: true, blow: blow({ flash: 'none' }) });

        expect(dimmed).toEqual({ dx: 0, dy: 0, shake: 0, flash: false, wash: false, dim: true });
        expect(posed(START + 500, { calm: true }).dim).toBe(false);
    });
});
