import { describe, expect, it } from 'vite-plus/test';

import { HIT_STOP_MS, SHAKE_STEP_MS, SHAKE_STEPS } from './timing.ts';

describe('the feel of a hit', () => {
    it('stops the picture for 20 to 50 ms', () => {
        expect(HIT_STOP_MS).toBeGreaterThanOrEqual(20);
        expect(HIT_STOP_MS).toBeLessThanOrEqual(50);
    });

    it('shakes for under 150 ms', () => {
        expect(SHAKE_STEP_MS * SHAKE_STEPS).toBeLessThan(150);
    });
});
