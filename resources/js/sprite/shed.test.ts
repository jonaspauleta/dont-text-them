import { describe, expect, it } from 'vite-plus/test';

import { pixelIndex, type Point, type Rows, sprite } from './data.ts';
import { generateSprite, SPRITE_STREAM } from './generate.ts';
import { Prng, seedFrom } from './prng.ts';
import { InvalidSeedKey, parseSeedKey } from './seed.ts';
import { shedSprite } from './shed.ts';

const SEED_KEY = 'closure-coffee.likes-2019-photo.mistake-list';
const [TOP, HELD, BACK] = parseSeedKey(SEED_KEY).map((flag) => flag.id) as [string, string, string];
// The three flags have different types, so the body is the first flag's.
const BODY = sprite.bodies[parseSeedKey(SEED_KEY)[0]!.type];

/** The monster composed by hand, layer by layer, with the parts of `remaining` only. */
function composed(remaining: readonly string[]): Uint8Array {
    const pixels = new Uint8Array(32 * 32);
    const stamp = (rows: Rows, [left, top]: Point) =>
        rows.forEach((row, y) =>
            row.split('').forEach((character, x) => {
                if (character !== '.') pixels[(top + y) * 32 + left + x] = pixelIndex(character);
            }),
        );
    const random = new Prng(seedFrom(SEED_KEY, sprite.version, SPRITE_STREAM));
    const eyes = sprite.eyes[random.below(sprite.eyes.length)]!;
    const mouth = sprite.mouths[random.below(sprite.mouths.length)]!;
    const { top, back } = sprite.frames;

    if (remaining.includes(BACK)) {
        stamp(back.bitmap, [back.x, back.y]);
        stamp(sprite.icons[BACK]!, back.icon);
    }
    stamp(BODY.bitmap, [BODY.x, BODY.y]);
    stamp(eyes, BODY.eyes);
    stamp(mouth, BODY.mouth);
    if (remaining.includes(HELD)) stamp(sprite.icons[HELD]!, BODY.hand);
    if (remaining.includes(TOP)) {
        stamp(top.bitmap, [top.x, top.y]);
        stamp(sprite.icons[TOP]!, top.icon);
    }

    return pixels;
}

describe('shedSprite', () => {
    it('draws the whole monster while every flag remains', () => {
        expect(shedSprite(SEED_KEY, [TOP, HELD, BACK])).toEqual(generateSprite(SEED_KEY));
        expect(generateSprite(SEED_KEY).pixels).toEqual(composed([TOP, HELD, BACK]));
    });

    it.each([
        ['top', [HELD, BACK]],
        ['held', [TOP, BACK]],
        ['back', [TOP, HELD]],
        ['top and held', [BACK]],
        ['held and back', [TOP]],
        ['top and back', [HELD]],
        ['every', []],
    ])('removes the %s part, showing what was under it, and nothing else', (_, remaining) => {
        const whole = generateSprite(SEED_KEY);
        const after = shedSprite(SEED_KEY, remaining);

        expect(after.pixels).not.toEqual(whole.pixels);
        expect(after.pixels).toEqual(composed(remaining));
        expect(after.palette).toEqual(whole.palette);
    });

    it('rejects a flag that is not on the monster', () => {
        expect(() => shedSprite(SEED_KEY, ['always-busy'])).toThrow(InvalidSeedKey);
    });
});
