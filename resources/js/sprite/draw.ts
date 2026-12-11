import type { Sprite } from './generate.ts';

export interface DrawOptions {
    /** Draws every opaque pixel white, for a hit. */
    readonly flash?: boolean;
}

const FLASH: readonly [number, number, number] = [255, 255, 255];

/** The sprite as RGBA bytes, ready for `ImageData`. Index 0 is fully transparent. */
export function spriteRgba(sprite: Sprite, { flash = false }: DrawOptions = {}): Uint8ClampedArray<ArrayBuffer> {
    const rgba = new Uint8ClampedArray(sprite.pixels.length * 4);
    sprite.pixels.forEach((index, pixel) => {
        if (index !== 0) {
            rgba.set([...(flash ? FLASH : sprite.palette[index]!), 255], pixel * 4);
        }
    });

    return rgba;
}

/** Draws `sprite` with its top left corner at (x, y), scaled by a whole number with smoothing off. */
export function drawSprite(
    context: CanvasRenderingContext2D,
    sprite: Sprite,
    x: number,
    y: number,
    scale: number,
    options: DrawOptions = {},
): void {
    if (!Number.isInteger(scale) || scale < 1) {
        throw new RangeError(`Sprites scale by whole numbers only, not ${scale}.`);
    }

    context.imageSmoothingEnabled = false;
    context.drawImage(source(sprite, options.flash ?? false), x, y, sprite.width * scale, sprite.height * scale);
}

// Each sprite is turned into a small canvas once per look, so a frame only scales it.
const sources = { plain: new WeakMap<Sprite, HTMLCanvasElement>(), flash: new WeakMap<Sprite, HTMLCanvasElement>() };

function source(sprite: Sprite, flash: boolean): HTMLCanvasElement {
    const cache = flash ? sources.flash : sources.plain;
    const cached = cache.get(sprite);
    if (cached !== undefined) {
        return cached;
    }

    const canvas = document.createElement('canvas');
    canvas.width = sprite.width;
    canvas.height = sprite.height;
    canvas.getContext('2d')!.putImageData(new ImageData(spriteRgba(sprite, { flash }), sprite.width), 0, 0);
    cache.set(sprite, canvas);

    return canvas;
}

// Motion is in sprite pixels, so it stays on the pixel grid at any scale. Times are in milliseconds.

const BOB_STEP_MS = 450;
const LUNGE_MS = 360;
const LUNGE_REACH = 6;
const HIT_FLASH_MS = 90;
const KNOCKBACK: readonly number[] = [-2, -2, -1, -1];
const KNOCKBACK_STEP_MS = 40;

/** The idle bob: 0 or 1 pixel up, switching every 450 ms. */
export function idleBob(timeMs: number): number {
    return Math.floor(timeMs / BOB_STEP_MS) % 2 === 0 ? 0 : -1;
}

/** How far forward an attacker has lunged, `elapsedMs` after the attack starts: out to 6 pixels and back in 360 ms. */
export function attackLunge(elapsedMs: number): number {
    if (elapsedMs <= 0 || elapsedMs >= LUNGE_MS) {
        return 0;
    }
    const half = LUNGE_MS / 2;

    return Math.round((LUNGE_REACH * (half - Math.abs(elapsedMs - half))) / half);
}

/** A hit: the sprite flashes for 90 ms and is knocked back (negative is backwards) for 160 ms. */
export function hitReaction(elapsedMs: number): { readonly dx: number; readonly flash: boolean } {
    if (elapsedMs < 0) {
        return { dx: 0, flash: false };
    }

    return {
        dx: KNOCKBACK[Math.floor(elapsedMs / KNOCKBACK_STEP_MS)] ?? 0,
        flash: elapsedMs < HIT_FLASH_MS,
    };
}
