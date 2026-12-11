import { describe, expect, it } from 'vite-plus/test';

import { buzz } from './vibrate.ts';

describe('buzz', () => {
    it('vibrates for the time it is given where the device can', () => {
        const calls: number[] = [];
        buzz(30, { vibrate: (ms: number) => calls.push(ms) > 0 });

        expect(calls).toEqual([30]);
    });

    it('does nothing where the device cannot, and does not fail', () => {
        expect(() => buzz(30, {})).not.toThrow();
    });
});
