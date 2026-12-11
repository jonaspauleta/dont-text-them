import { describe, expect, it } from 'vite-plus/test';

import { flags, types } from '../game/data.ts';
import { pixelIndex, type Point, type Rows, sprite } from './data.ts';

const fits = (rows: Rows, [x, y]: Point) =>
    x >= 0 && y >= 0 && x + rows[0]!.length <= sprite.width && y + rows.length <= sprite.height;

function expectBitmap(rows: Rows, label: string) {
    expect(rows.length, label).toBeGreaterThan(0);
    for (const row of rows) {
        expect(row, label).toMatch(/^[.1-9a-f]+$/);
        expect(row.length, label).toBe(rows[0]!.length);
    }
}

describe('sprite data', () => {
    it('has a positive whole version and a 32 by 32 canvas', () => {
        expect(Number.isInteger(sprite.version) && sprite.version > 0).toBe(true);
        expect([sprite.width, sprite.height]).toEqual([32, 32]);
    });

    it('gives every type six colours and shares nine more, 16 indexes in all', () => {
        for (const type of types) {
            expect(sprite.palettes[type.id], type.id).toHaveLength(6);
        }
        expect(sprite.sharedColors).toHaveLength(9);
        for (const color of [...Object.values(sprite.palettes).flat(), ...sprite.sharedColors]) {
            expect(color).toMatch(/^#[0-9a-f]{6}$/);
        }
    });

    it('gives every type a body whose parts sit on the canvas', () => {
        expect(Object.keys(sprite.bodies).sort()).toEqual(types.map((type) => type.id).sort());
        for (const [type, body] of Object.entries(sprite.bodies)) {
            expectBitmap(body.bitmap, type);
            expect(fits(body.bitmap, [body.x, body.y]), type).toBe(true);
            for (const eyes of sprite.eyes) expect(fits(eyes, body.eyes), type).toBe(true);
            for (const mouth of sprite.mouths) expect(fits(mouth, body.mouth), type).toBe(true);
            for (const icon of Object.values(sprite.icons)) expect(fits(icon, body.hand), type).toBe(true);
        }
    });

    it('draws faces and frames as valid bitmaps that fit', () => {
        for (const rows of [...sprite.eyes, ...sprite.mouths]) expectBitmap(rows, rows.join('/'));
        for (const [slot, frame] of Object.entries(sprite.frames)) {
            expectBitmap(frame.bitmap, slot);
            expect(fits(frame.bitmap, [frame.x, frame.y]), slot).toBe(true);
            expect(fits(sprite.icons['always-busy']!, frame.icon), slot).toBe(true);
        }
        expect([...sprite.slots].sort()).toEqual(['back', 'held', 'top']);
    });

    it('has one 7 by 7 icon for each of the 24 flags, no two alike', () => {
        expect(Object.keys(sprite.icons).sort()).toEqual(flags.map((flag) => flag.id).sort());
        for (const [id, icon] of Object.entries(sprite.icons)) {
            expectBitmap(icon, id);
            expect([icon[0]!.length, icon.length], id).toEqual([7, 7]);
            expect(
                icon
                    .join('')
                    .split('')
                    .some((character) => pixelIndex(character) !== 0),
                id,
            ).toBe(true);
        }
        expect(new Set(Object.values(sprite.icons).map((icon) => icon.join('/'))).size).toBe(24);
    });

    it('reads bitmap characters as palette indexes', () => {
        expect('.19af'.split('').map(pixelIndex)).toEqual([0, 1, 9, 10, 15]);
    });
});
