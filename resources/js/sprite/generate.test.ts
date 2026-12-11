import { describe, expect, it } from 'vite-plus/test';

import { sprite } from './data.ts';
import { drawMonster, generateSprite } from './generate.ts';
import { allSeedKeys, parseSeedKey } from './seed.ts';
import { bodySilhouette, shows, silhouette } from './test-helpers.ts';

const hexOf = ([r, g, b]: readonly number[]) =>
    `#${[r, g, b].map((channel) => channel!.toString(16).padStart(2, '0')).join('')}`;

// Types: never-happened and youre-angry are gaslight, love-bombing is hot.
const MIXED = 'love-bombing.never-happened.youre-angry';

describe('generateSprite', () => {
    it('draws a 32 by 32 sprite in at most 16 colours', () => {
        const monster = generateSprite(MIXED);

        expect([monster.width, monster.height]).toEqual([32, 32]);
        expect(monster.pixels).toHaveLength(32 * 32);
        expect(monster.palette).toHaveLength(16);
        expect(Math.max(...monster.pixels)).toBeLessThan(16);
    });

    it('gives the same sprite for the same key every time', () => {
        expect(generateSprite(MIXED)).toEqual(generateSprite(MIXED));
    });

    it('takes the body from the type two flags share and the palette from the other type', () => {
        const bare = drawMonster(MIXED, () => false);

        expect(silhouette(bare)).toEqual(bodySilhouette(sprite.bodies.gaslight));
        expect(bare.palette.slice(1).map(hexOf)).toEqual([...sprite.palettes.hot, ...sprite.sharedColors]);
    });

    it('takes the body from the first flag and the palette from the second when all types differ', () => {
        // Types in key order: ambiguity, self-esteem, hot.
        const bare = drawMonster('always-busy.replies-k.wyd-every-11-days', () => false);

        expect(silhouette(bare)).toEqual(bodySilhouette(sprite.bodies.ambiguity));
        expect(bare.palette.slice(1, 7).map(hexOf)).toEqual(sprite.palettes['self-esteem']);
    });

    it('shows each flag icon in the slot of its key position', () => {
        const seedKey = 'always-busy.replies-k.wyd-every-11-days';
        const monster = generateSprite(seedKey);
        const [top, held, back] = parseSeedKey(seedKey);

        expect(sprite.slots).toEqual(['top', 'held', 'back']);
        expect(shows(monster, sprite.icons[top!.id]!, sprite.frames.top.icon)).toBe(true);
        expect(shows(monster, sprite.icons[held!.id]!, sprite.bodies.ambiguity.hand)).toBe(true);
        expect(shows(monster, sprite.icons[back!.id]!, sprite.frames.back.icon)).toBe(true);
    });

    it('draws every one of the 2,024 monsters, and no two alike', () => {
        const seen = new Map<string, string>();
        for (const seedKey of allSeedKeys()) {
            const pixels = generateSprite(seedKey).pixels.join(',');
            expect(seen.get(pixels), seedKey).toBeUndefined();
            seen.set(pixels, seedKey);
        }

        expect(seen.size).toBe(2024);
    });
});
