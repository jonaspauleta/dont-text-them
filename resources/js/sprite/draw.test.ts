import { describe, expect, it } from 'vite-plus/test';

import { attackLunge, drawSprite, hitReaction, idleBob, spriteRgba } from './draw.ts';
import type { Sprite } from './generate.ts';

const TINY: Sprite = {
    width: 2,
    height: 1,
    pixels: new Uint8Array([0, 2]),
    palette: [
        [0, 0, 0],
        [1, 1, 1],
        [10, 20, 30],
    ],
};

describe('spriteRgba', () => {
    it('turns palette indexes into colours, with index 0 transparent', () => {
        expect([...spriteRgba(TINY)]).toEqual([0, 0, 0, 0, 10, 20, 30, 255]);
    });

    it('draws every opaque pixel white in a flash', () => {
        expect([...spriteRgba(TINY, { flash: true })]).toEqual([0, 0, 0, 0, 255, 255, 255, 255]);
    });
});

describe('drawSprite', () => {
    it('only scales by whole numbers', () => {
        const context = {} as CanvasRenderingContext2D;

        expect(() => drawSprite(context, TINY, 0, 0, 2.5)).toThrow(RangeError);
        expect(() => drawSprite(context, TINY, 0, 0, 0)).toThrow(RangeError);
    });
});

describe('motion', () => {
    it('bobs one pixel up and back every 450 ms', () => {
        expect([0, 449, 450, 899, 900].map(idleBob)).toEqual([0, 0, -1, -1, 0]);
    });

    it('lunges out to 6 pixels and back within 360 ms', () => {
        expect([0, 60, 180, 300, 360, 1000].map(attackLunge)).toEqual([0, 2, 6, 2, 0, 0]);
    });

    it('flashes briefly and knocks the sprite back on a hit', () => {
        expect([0, 50, 100, 150, 200].map(hitReaction)).toEqual([
            { dx: -2, flash: true },
            { dx: -2, flash: true },
            { dx: -1, flash: false },
            { dx: -1, flash: false },
            { dx: 0, flash: false },
        ]);
        expect(hitReaction(-1)).toEqual({ dx: 0, flash: false });
    });
});
