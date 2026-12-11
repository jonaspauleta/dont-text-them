import spriteJson from '../../data/sprite.json' with { type: 'json' };
import type { TypeId } from '../game/data.ts';

/**
 * A bitmap as rows of text, one character per pixel: `.` is index 0 (transparent), `1` to `9` and `a` to `f` are
 * palette indexes 1 to 15. Font glyphs use `.` and `1` only.
 */
export type Rows = readonly string[];

/** A pixel position on the 32 by 32 sprite, x then y, from the top left. */
export type Point = readonly [number, number];

/** Key position 0 fills the first slot, and so on. `held` sits at the body's hand. */
export type Slot = 'top' | 'held' | 'back';

export interface Body {
    readonly x: number;
    readonly y: number;
    readonly eyes: Point;
    readonly mouth: Point;
    readonly hand: Point;
    readonly bitmap: Rows;
}

/** What holds an icon in the top or back slot. `icon` is where the icon's top left pixel goes. */
export interface Frame {
    readonly x: number;
    readonly y: number;
    readonly icon: Point;
    readonly bitmap: Rows;
}

export interface Font {
    readonly width: number;
    readonly height: number;
    /** Blank columns between two glyphs. */
    readonly spacing: number;
    /** Drawn for any character without a glyph. */
    readonly fallback: string;
    readonly glyphs: Readonly<Record<string, Rows>>;
}

export interface SpriteData {
    /** Raised whenever the art or the generator changes what any seed key draws. */
    readonly version: number;
    readonly width: number;
    readonly height: number;
    /** Palette indexes 1 to 6 for each type: outline, shadow, base, light, belly, belly shadow. */
    readonly palettes: Readonly<Record<TypeId, readonly string[]>>;
    /** Palette indexes 7 to 15, the same for every monster. */
    readonly sharedColors: readonly string[];
    readonly bodies: Readonly<Record<TypeId, Body>>;
    readonly eyes: readonly Rows[];
    readonly mouths: readonly Rows[];
    readonly slots: readonly Slot[];
    readonly frames: Readonly<Record<'top' | 'back', Frame>>;
    /** One icon per flag id, 7 by 7. */
    readonly icons: Readonly<Record<string, Rows>>;
    readonly font: Font;
}

export const sprite = spriteJson as unknown as SpriteData;

/** The palette index of one bitmap character. */
export function pixelIndex(character: string): number {
    return character === '.' ? 0 : Number.parseInt(character, 16);
}
