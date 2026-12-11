import { describe, expect, it } from 'vite-plus/test';

import { type Item, layerOf } from './items.ts';
import { layersFor } from './levels.ts';

const items: readonly Item[] = [
    { kind: 'number', tone: 'damage', text: '-1', x: 50, y: 42 },
    { kind: 'banner', tone: 'achievement', text: 'x' },
    { kind: 'slot', reels: ['7', '7', '7'], text: 'x' },
    { kind: 'flash' },
];

describe('the layer of an item', () => {
    it('is the layer whose level makes it', () => {
        expect(items.map(layerOf)).toEqual(['numbers', 'achievements', 'slot', null]);
    });

    it('is on from the level that layer first appears at', () => {
        const on = (level: number) =>
            items.filter((item) => layerOf(item) === null || layersFor(level)[layerOf(item)!]).map((item) => item.kind);

        expect(on(0)).toEqual(['flash']);
        expect(on(1)).toEqual(['number', 'flash']);
        expect(on(2)).toEqual(['number', 'banner', 'flash']);
        expect(on(3)).toEqual(['number', 'banner', 'slot', 'flash']);
    });
});
