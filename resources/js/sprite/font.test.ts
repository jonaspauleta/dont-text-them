import { describe, expect, it } from 'vite-plus/test';

import { copy, enemyMoves, flags, playerMoves, typeChart, types } from '../game/data.ts';
import { sprite } from './data.ts';
import { drawText, hasGlyphs, textBitmap } from './font.ts';

const rowsOf = (bitmap: ReturnType<typeof textBitmap>) =>
    Array.from({ length: bitmap.height }, (_, y) =>
        [...bitmap.pixels.subarray(y * bitmap.width, (y + 1) * bitmap.width)].map((ink) => (ink ? '1' : '.')).join(''),
    );

function everyString(value: unknown): string[] {
    if (typeof value === 'string') return [value];
    if (Array.isArray(value)) return value.flatMap(everyString);
    if (value && typeof value === 'object') return Object.values(value).flatMap(everyString);
    return [];
}

describe('the pixel font', () => {
    it('has a 5 by 7 glyph for every letter, digit and space', () => {
        const required = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 '.split('');
        for (const character of required) expect(sprite.font.glyphs[character], character).toBeDefined();
        for (const [character, rows] of Object.entries(sprite.font.glyphs)) {
            expect(rows, character).toHaveLength(7);
            for (const row of rows) expect(row, character).toMatch(/^[.1]{5}$/);
        }
    });

    it('has a glyph for every character in the game copy, outside placeholders', () => {
        const text = everyString({ types, typeChart, flags, playerMoves, enemyMoves, copy })
            .map((line) => line.replace(/\{[^{}]*\}/g, '').toUpperCase())
            .join('');
        const missing = [...new Set(text)].filter((character) => sprite.font.glyphs[character] === undefined);

        expect(missing).toEqual([]);
    });
});

describe('textBitmap', () => {
    it('draws a known glyph as its rows', () => {
        const bitmap = textBitmap('K');

        expect([bitmap.width, bitmap.height]).toEqual([5, 7]);
        expect(rowsOf(bitmap)).toEqual(sprite.font.glyphs.K);
    });

    it('sets glyphs side by side with one blank column between them', () => {
        // The bottom rows of L, V, full stop, space, 2 and 7.
        expect(rowsOf(textBitmap('LV. 27'))[6]).toBe(['11111', '..1..', '.11..', '.....', '11111', '.1...'].join('.'));
        expect(textBitmap('LV. 27').width).toBe(6 * 6 - 1);
    });

    it('draws lower-case letters as capitals and unknown characters as the fallback', () => {
        expect(textBitmap('wyd')).toEqual(textBitmap('WYD'));
        expect(textBitmap('é')).toEqual(textBitmap('?'));
        expect(textBitmap('')).toEqual({ width: 0, height: 7, pixels: new Uint8Array(0) });
    });
});

describe('hasGlyphs', () => {
    it('is true for text the font draws as written, in either case', () => {
        expect(hasGlyphs('Zorblax Q')).toBe(true);
        expect(hasGlyphs('Who? 007')).toBe(true);
        expect(hasGlyphs('')).toBe(true);
    });

    it('is false as soon as one character would draw as the fallback', () => {
        expect(hasGlyphs('José')).toBe(false);
        expect(hasGlyphs('Zoë')).toBe(false);
        expect(hasGlyphs('Ana 🙂')).toBe(false);
    });
});

describe('drawText', () => {
    it('fills one scaled square per inked pixel, in the given colour', () => {
        const squares: number[][] = [];
        const context = {
            fillStyle: '',
            fillRect: (x: number, y: number, width: number, height: number) => squares.push([x, y, width, height]),
        };

        drawText(context as unknown as CanvasRenderingContext2D, 'I', 10, 20, 3, '#fff');

        expect(context.fillStyle).toBe('#fff');
        expect(squares).toHaveLength(sprite.font.glyphs.I!.join('').split('1').length - 1);
        expect(squares[0]).toEqual([10 + 1 * 3, 20, 3, 3]);
    });
});
