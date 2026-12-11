import { describe, expect, it } from 'vite-plus/test';

import { flags } from '../game/data.ts';
import { pixelIndex, sprite } from '../sprite/data.ts';
import { generateSprite } from '../sprite/generate.ts';
import { buildSeedKey } from '../sprite/seed.ts';
import { silhouette } from '../sprite/test-helpers.ts';
import { previewSprite } from './preview.ts';

const opaque = (picked: string[]) => silhouette(previewSprite(picked)).join('').split('#').length - 1;

/** Where the icon of `flagId` shows in the top slot's frame: the palette index of each opaque icon pixel, and the sprite's. */
function topIcon(flagId: string, drawn: Uint8Array) {
    const [left, top] = sprite.frames.top.icon;
    const icon = sprite.icons[flagId]!;
    const opaquePixels = icon.flatMap((row, y) =>
        row
            .split('')
            .flatMap((character, x) => (pixelIndex(character) === 0 ? [] : [[x, y, pixelIndex(character)] as const])),
    );

    return {
        expected: opaquePixels.map(([, , index]) => index),
        drawn: opaquePixels.map(([x, y]) => drawn[(top + y) * sprite.width + left + x]),
    };
}

describe('previewSprite', () => {
    it('draws every flag picked first, and the bare body when nothing is picked', () => {
        expect(opaque([])).toBeGreaterThan(0);
        for (const flag of flags) expect(opaque([flag.id]), flag.id).toBeGreaterThan(0);
    });

    it('adds a part for each flag picked', () => {
        const [a, b] = ['hot-and-cold', 'love-bombing'];
        expect(opaque([a!, b!])).toBeGreaterThan(opaque([a!]));
        expect(opaque([a!, b!])).toBeGreaterThan(opaque([]));
    });

    it("keeps the first pick's colours while the rest are of its type", () => {
        const [first, second] = flags.filter((flag) => flag.type === flags[0]!.type);

        expect(previewSprite([first!.id, second!.id]).palette).toEqual(previewSprite([first!.id]).palette);
    });

    it('puts the first pick in the top slot and leaves it there when more arrive', () => {
        const [first, second] = flags.map((flag) => flag.id).sort();
        // Whichever side of the first pick the second sorts to, the first stays in the top slot.
        for (const [early, late] of [
            [first!, second!],
            [second!, first!],
        ]) {
            const alone = topIcon(early!, previewSprite([early!]).pixels);
            const joined = topIcon(early!, previewSprite([early!, late!]).pixels);

            expect(alone.drawn).toEqual(alone.expected);
            expect(joined.drawn).toEqual(alone.expected);
        }
    });

    it('keeps the pick order with three flags in, so it is not yet the finished monster', () => {
        // Picked in the reverse of their sorted order: the canonical monster has hot-and-cold on top.
        const picked = ['situationship', 'love-bombing', 'hot-and-cold'];
        const drawn = previewSprite(picked);
        const top = topIcon('situationship', drawn.pixels);

        expect(top.drawn).toEqual(top.expected);
        expect(drawn.pixels).not.toEqual(generateSprite(buildSeedKey(picked)).pixels);
        expect(drawn.palette).toEqual(generateSprite(buildSeedKey(picked)).palette);
    });
});
