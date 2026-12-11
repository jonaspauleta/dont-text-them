import { describe, expect, it } from 'vite-plus/test';

import { manualClock } from './manual-clock.ts';

describe('manualClock', () => {
    it('runs timers only when time reaches them, earliest first', () => {
        const clock = manualClock();
        const ran: string[] = [];
        clock.setTimeout(() => ran.push('late'), 300);
        clock.setTimeout(() => ran.push('early'), 100);

        clock.advance(99);
        expect(ran).toEqual([]);
        clock.advance(1);
        expect(ran).toEqual(['early']);
        clock.advance(500);
        expect(ran).toEqual(['early', 'late']);
        expect(clock.now()).toBe(600);
    });

    it('runs a timer set by a timer within the same advance, at the right time', () => {
        const clock = manualClock();
        const times: number[] = [];
        const again = () => {
            times.push(clock.now());
            if (times.length < 3) clock.setTimeout(again, 100);
        };
        clock.setTimeout(again, 100);

        clock.advance(1000);
        expect(times).toEqual([100, 200, 300]);
    });

    it('does not run a timer that was cleared', () => {
        const clock = manualClock();
        let ran = false;
        clock.clearTimeout(clock.setTimeout(() => (ran = true), 10));

        clock.advance(100);
        expect(ran).toBe(false);
    });
});
