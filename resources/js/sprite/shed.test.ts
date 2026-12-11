import { describe, expect, it } from 'vite-plus/test';

import { sprite, type Frame, type Point, type Rows } from './data.ts';
import { generateSprite } from './generate.ts';
import { InvalidSeedKey, parseSeedKey } from './seed.ts';
import { shedSprite } from './shed.ts';
import { shows } from './test-helpers.ts';

const SEED_KEY = 'closure-coffee.likes-2019-photo.mistake-list';
const [TOP, HELD, BACK] = parseSeedKey(SEED_KEY).map((flag) => flag.id) as [string, string, string];
// The three flags have different types, so the body is the first flag's.
const HAND = sprite.bodies[parseSeedKey(SEED_KEY)[0]!.type].hand;

interface Box {
    readonly rows: Rows;
    readonly at: Point;
}

const frameBox = (frame: Frame): Box => ({ rows: frame.bitmap, at: [frame.x, frame.y] });
const iconBox = (id: string, at: Point): Box => ({ rows: sprite.icons[id]!, at });

/** The pixels of `after` that differ from `before`, as [x, y] pairs. */
function changed(before: Uint8Array, after: Uint8Array): Point[] {
    const points: Point[] = [];
    before.forEach((index, pixel) => {
        if (after[pixel] !== index) points.push([pixel % 32, Math.floor(pixel / 32)]);
    });

    return points;
}

const inside = ([x, y]: Point, boxes: readonly Box[]) =>
    boxes.some(
        ({ rows, at: [left, top] }) => x >= left && y >= top && y < top + rows.length && x < left + rows[0]!.length,
    );

describe('shedSprite', () => {
    it('draws the whole monster while every flag remains', () => {
        expect(shedSprite(SEED_KEY, [TOP, HELD, BACK])).toEqual(generateSprite(SEED_KEY));
    });

    it.each([
        ['top', TOP, () => [frameBox(sprite.frames.top), iconBox(TOP, sprite.frames.top.icon)]],
        ['held', HELD, () => [iconBox(HELD, HAND)]],
        ['back', BACK, () => [frameBox(sprite.frames.back), iconBox(BACK, sprite.frames.back.icon)]],
    ])('removes the %s part of a shed flag and nothing else', (_, shed, partOf) => {
        const whole = generateSprite(SEED_KEY);
        const remaining = [TOP, HELD, BACK].filter((id) => id !== shed);
        const after = shedSprite(SEED_KEY, remaining);
        const differences = changed(whole.pixels, after.pixels);

        expect(differences.length).toBeGreaterThan(0);
        expect(differences.filter((point) => !inside(point, partOf()))).toEqual([]);
        expect(after.palette).toEqual(whole.palette);
    });

    it('keeps the parts of the flags that remain', () => {
        const after = shedSprite(SEED_KEY, [HELD]);

        expect(shows(after, sprite.icons[HELD]!, HAND)).toBe(true);
        expect(shows(after, sprite.icons[TOP]!, sprite.frames.top.icon)).toBe(false);
        expect(shows(after, sprite.icons[BACK]!, sprite.frames.back.icon)).toBe(false);
    });

    it('rejects a flag that is not on the monster', () => {
        expect(() => shedSprite(SEED_KEY, ['always-busy'])).toThrow(InvalidSeedKey);
    });
});
