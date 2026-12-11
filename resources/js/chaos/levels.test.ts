import { describe, expect, it } from 'vite-plus/test';

import { type Layers, layersFor } from './levels.ts';

const on = (level: number): string[] =>
    Object.entries(layersFor(level))
        .filter(([, active]) => active)
        .map(([layer]) => layer)
        .sort();

describe('layersFor', () => {
    it('is calm at level 0', () => {
        expect(on(0)).toEqual([]);
    });

    it('adds damage numbers, coin pops, a shake and a hit stop at level 1', () => {
        expect(on(1)).toEqual(['coins', 'hitStop', 'numbers', 'shake']);
    });

    it('adds the combo counter, a currency and the achievements at level 2', () => {
        expect(on(2)).toEqual(['achievements', 'coins', 'combo', 'currency', 'hitStop', 'numbers', 'shake']);
    });

    it('adds the slot spin and a second currency at level 3', () => {
        expect(on(3)).toEqual([...on(2), 'secondCurrency', 'slot'].sort());
    });

    it('adds notifications, ads and the ticker at level 4', () => {
        expect(on(4)).toEqual([...on(3), 'ads', 'notifications', 'ticker'].sort());
    });

    it('turns every layer on at level 5, with confetti and the combo in scientific notation', () => {
        const everything = Object.keys(layersFor(5)).sort();

        expect(on(5)).toEqual(everything);
        expect(on(5)).toEqual([...on(4), 'confetti', 'scientific'].sort());
    });

    it('never takes a layer away as the level rises', () => {
        for (let level = 1; level <= 5; level++) {
            const before = layersFor(level - 1);
            const after = layersFor(level);
            for (const layer of Object.keys(before) as (keyof Layers)[]) {
                if (before[layer]) expect(after[layer], `${layer} at level ${level}`).toBe(true);
            }
        }
    });

    it('keeps a level outside 0 to 5 inside it', () => {
        expect(layersFor(-3)).toEqual(layersFor(0));
        expect(layersFor(9)).toEqual(layersFor(5));
    });
});
