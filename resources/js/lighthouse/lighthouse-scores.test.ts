import { describe, expect, it } from 'vite-plus/test';

import { medianRun, scoresOf, shortfalls } from '../../../tools/lighthouse-scores.ts';

describe('lighthouse scores', () => {
    it('reads each category out of 100 and counts an unscored one as 0', () => {
        const report = { categories: { performance: { score: 0.934 }, accessibility: { score: null } } };

        expect(scoresOf(report)).toEqual({ performance: 93, accessibility: 0 });
    });

    it('takes the run with the median performance score', () => {
        const runs = [
            { performance: 99, accessibility: 100, run: 1 },
            { performance: 80, accessibility: 100, run: 2 },
            { performance: 92, accessibility: 96, run: 3 },
        ];

        expect(medianRun(runs).run).toBe(3);
    });

    it('refuses to take the median of nothing', () => {
        expect(() => medianRun([])).toThrow('no runs');
    });

    it('names each category below its threshold', () => {
        expect(shortfalls({ performance: 90, accessibility: 95 })).toEqual([]);
        expect(shortfalls({ performance: 89, accessibility: 94 })).toEqual([
            'performance 89 is below 90',
            'accessibility 94 is below 95',
        ]);
    });
});
