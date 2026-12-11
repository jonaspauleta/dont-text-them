import type { Flag, TypeId } from '../game/data.ts';
import { type Point, type Rows, type Slot, pixelIndex, sprite } from './data.ts';
import { Prng, seedFrom } from './prng.ts';
import { parseSeedKey } from './seed.ts';

export type Rgb = readonly [number, number, number];

export interface Sprite {
    readonly width: number;
    readonly height: number;
    /** Palette indexes, row by row from the top left. 0 is transparent. */
    readonly pixels: Uint8Array;
    /** 16 colours, one per palette index. Index 0 is transparent and stored as black. */
    readonly palette: readonly Rgb[];
}

/** The randomness stream the sprite draws from (see `seedFrom`). */
export const SPRITE_STREAM = 'sprite';

export function generateSprite(seedKey: string): Sprite {
    return drawMonster(seedKey, () => true);
}

/**
 * Draws the monster of `seedKey` with the parts of the flags `shown` accepts. Body, palette and face never depend on
 * which flags are shown, so shedding a flag removes its part and nothing else.
 *
 * `placed` is for a monster still being put together: it names the slot each flag fills, where the finished monster fills
 * them by key position. Nothing else about the drawing changes.
 *
 * The algorithm, which the Rust renderer repeats exactly:
 * 1. The body comes from the dominant type: the first type, in key order, held by two or more of the three flags, or
 *    else the first flag's type. The palette comes from the first type in key order that is not the dominant one, or
 *    the dominant type when all three flags share it.
 * 2. A generator seeded with `seedFrom(seedKey, version, 'sprite')` draws the eyes, then the mouth, each with
 *    `below(count)`.
 * 3. Layers are stamped onto a blank 32 by 32 canvas in this order, each non-zero pixel replacing what is under it:
 *    the back slot's frame and icon, the body, the eyes and mouth at the body's anchors, the held slot's icon at the
 *    body's hand, then the top slot's frame and icon. The flag at key position i fills `slots[i]`.
 */
export function drawMonster(
    seedKey: string,
    shown: (flag: Flag) => boolean,
    placed?: ReadonlyMap<string, Slot>,
): Sprite {
    const flags = parseSeedKey(seedKey);
    const [dominant, minor] = dominantTypes(flags.map((flag) => flag.type));
    const body = sprite.bodies[dominant];
    const random = new Prng(seedFrom(seedKey, sprite.version, SPRITE_STREAM));
    const eyes = sprite.eyes[random.below(sprite.eyes.length)]!;
    const mouth = sprite.mouths[random.below(sprite.mouths.length)]!;

    const pixels = new Uint8Array(sprite.width * sprite.height);
    const stamp = (rows: Rows, [left, top]: Point) => {
        rows.forEach((row, y) => {
            row.split('').forEach((character, x) => {
                const index = pixelIndex(character);
                if (index !== 0) {
                    pixels[(top + y) * sprite.width + left + x] = index;
                }
            });
        });
    };
    const iconIn = (slot: Slot) => {
        const flag =
            placed === undefined
                ? flags[sprite.slots.indexOf(slot)]!
                : flags.find((flag) => placed.get(flag.id) === slot);

        return flag !== undefined && shown(flag) ? sprite.icons[flag.id] : undefined;
    };
    const framed = (slot: 'top' | 'back') => {
        const icon = iconIn(slot);
        const frame = sprite.frames[slot];
        if (icon !== undefined) {
            stamp(frame.bitmap, [frame.x, frame.y]);
            stamp(icon, frame.icon);
        }
    };

    framed('back');
    stamp(body.bitmap, [body.x, body.y]);
    stamp(eyes, body.eyes);
    stamp(mouth, body.mouth);
    const held = iconIn('held');
    if (held !== undefined) {
        stamp(held, body.hand);
    }
    framed('top');

    return { width: sprite.width, height: sprite.height, pixels, palette: palette(minor) };
}

export function dominantTypes(types: readonly TypeId[]): [dominant: TypeId, minor: TypeId] {
    const dominant = types.find((type) => types.filter((other) => other === type).length > 1) ?? types[0]!;

    return [dominant, types.find((type) => type !== dominant) ?? dominant];
}

function palette(type: TypeId): Rgb[] {
    return [[0, 0, 0], ...[...sprite.palettes[type], ...sprite.sharedColors].map(rgb)];
}

function rgb(hex: string): Rgb {
    const channel = (start: number) => Number.parseInt(hex.slice(start, start + 2), 16);

    return [channel(1), channel(3), channel(5)];
}
