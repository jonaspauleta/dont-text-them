import { describe, expect, it } from 'vite-plus/test';

import { medianScores, scoresOf, shortfalls } from '../../../tools/lighthouse-scores.ts';

describe('lighthouse scores', () => {
    it('reads each category out of 100 and counts an unscored one as 0', () => {
        const report = { categories: { performance: { score: 0.934 }, accessibility: { score: null } } };

        expect(scoresOf(report)).toEqual({ performance: 93, accessibility: 0 });
    });

    it('takes the median of each category on its own', () => {
        const runs = [
            { performance: 99, accessibility: 100 },
            { performance: 80, accessibility: 100 },
            { performance: 92, accessibility: 96 },
        ];

        expect(medianScores(runs)).toEqual({ performance: 92, accessibility: 100 });
    });

    it('fails accessibility when two runs miss it, whichever run has the median performance', () => {
        const runs = [
            { performance: 91, accessibility: 94 },
            { performance: 95, accessibility: 100 },
            { performance: 99, accessibility: 94 },
        ];

        expect(shortfalls(medianScores(runs))).toEqual(['accessibility 94 is below 95']);
    });

    it('refuses to take the median of nothing', () => {
        expect(() => medianScores([])).toThrow('no runs');
    });

    it('names each category below its threshold', () => {
        expect(shortfalls({ performance: 90, accessibility: 95 })).toEqual([]);
        expect(shortfalls({ performance: 89, accessibility: 94 })).toEqual([
            'performance 89 is below 90',
            'accessibility 94 is below 95',
        ]);
    });
});
