import { pixelIndex, type Rows, sprite } from './data.ts';

export interface TextBitmap {
    readonly width: number;
    readonly height: number;
    /** 1 where the text has ink, row by row from the top left. */
    readonly pixels: Uint8Array;
}

const { font } = sprite;

/**
 * One line of text in the pixel font. Letters a to z draw as A to Z (ASCII only, so no locale can change it), and
 * any other character without a glyph draws as the fallback glyph. Text is read one Unicode code point at a time.
 */
export function textBitmap(text: string): TextBitmap {
    const glyphs: Rows[] = [];
    for (const character of text) {
        glyphs.push(glyphFor(character));
    }
    const advance = font.width + font.spacing;
    const width = Math.max(0, glyphs.length * advance - font.spacing);
    const pixels = new Uint8Array(width * font.height);

    glyphs.forEach((rows, n) => {
        rows.forEach((row, y) => {
            row.split('').forEach((character, x) => {
                pixels[y * width + n * advance + x] = pixelIndex(character);
            });
        });
    });

    return { width, height: font.height, pixels };
}

/** Whether every character of `text` has a glyph of its own, so none of them would draw as the fallback. */
export function hasGlyphs(text: string): boolean {
    return Array.from(text).every((character) => glyphOf(character) !== undefined);
}

/** Draws `text` with its top left corner at (x, y), each font pixel a `scale` by `scale` square. */
export function drawText(
    context: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    scale: number,
    color: string,
): void {
    const bitmap = textBitmap(text);
    context.fillStyle = color;
    for (let row = 0; row < bitmap.height; row++) {
        for (let column = 0; column < bitmap.width; column++) {
            if (bitmap.pixels[row * bitmap.width + column] === 1) {
                context.fillRect(x + column * scale, y + row * scale, scale, scale);
            }
        }
    }
}

function glyphOf(character: string): Rows | undefined {
    const code = character.codePointAt(0)!;
    const upper = code >= 0x61 && code <= 0x7a ? String.fromCodePoint(code - 0x20) : character;

    return font.glyphs[upper];
}

function glyphFor(character: string): Rows {
    return glyphOf(character) ?? font.glyphs[font.fallback]!;
}
