import type { Rgb } from '../sprite/generate.ts';

const INK: Rgb = [0x17, 0x12, 0x1f];
/** The sky's colour before any band is laid over it, and the stage's colour when it is dark. */
export const NIGHT = '#17121f';
const BANDS = 7;
const STARS = 26;

const mix = (from: Rgb, to: Rgb, amount: number): string =>
    `rgb(${from.map((channel, i) => Math.round(channel + (to[i]! - channel) * amount)).join(',')})`;

/** The stage's night: stepped bands of the monster's own shadow colour, a few stars, a moon and a floor to stand on. */
export function drawScene(
    context: CanvasRenderingContext2D,
    width: number,
    height: number,
    unit: number,
    tint: Rgb,
    floorY: number,
): void {
    context.fillStyle = NIGHT;
    context.fillRect(0, 0, width, height);

    const bandHeight = Math.ceil(floorY / BANDS / unit) * unit;
    for (let band = 0; band < BANDS; band++) {
        const top = band * bandHeight;
        context.fillStyle = mix(INK, tint, 0.1 + (band / BANDS) * 0.5);
        context.fillRect(0, top, width, bandHeight);
        // A strip of checkerboard between two bands, so each step is a dither and not a hard edge.
        if (band > 0) {
            context.fillStyle = mix(INK, tint, 0.1 + ((band - 1) / BANDS) * 0.5);
            for (let x = 0; x < width; x += unit * 2) {
                context.fillRect(x + (band % 2) * unit, top, unit, unit);
            }
        }
    }

    context.fillStyle = 'rgba(244,241,234,0.7)';
    for (let star = 0; star < STARS; star++) {
        // A fixed scatter, so the sky is the same on every frame and every visit.
        const x = Math.floor((((star * 7919) % 997) / 997) * (width / unit)) * unit;
        const y = Math.floor((((star * 104729) % 991) / 991) * ((floorY * 0.7) / unit)) * unit;
        context.fillRect(x, y, unit, unit);
    }

    moon(context, Math.round((width * 0.84) / unit) * unit, Math.round((floorY * 0.36) / unit) * unit, unit);

    context.fillStyle = mix(INK, tint, 0.18);
    context.fillRect(0, floorY, width, height - floorY);
    context.fillStyle = mix(INK, tint, 0.55);
    context.fillRect(0, floorY, width, unit);
    // Floor lines that bunch towards the horizon.
    context.fillStyle = mix(INK, tint, 0.32);
    for (let line = 1; line < 6; line++) {
        context.fillRect(0, floorY + Math.round((line * line * unit * 1.4) / unit) * unit, width, unit);
    }
}

/** The pixel ellipse a monster stands on. */
export function drawPlatform(
    context: CanvasRenderingContext2D,
    centerX: number,
    floorY: number,
    radius: number,
    unit: number,
): void {
    const rows = 3;
    for (let row = 0; row < rows; row++) {
        const half = Math.round((radius * Math.sqrt(1 - ((row - 1) / rows) ** 2)) / unit) * unit;
        context.fillStyle = row === 0 ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,0,0.35)';
        context.fillRect(centerX - half, floorY + row * unit, half * 2, unit);
    }
}

function moon(context: CanvasRenderingContext2D, centerX: number, centerY: number, unit: number): void {
    const radius = 5;
    for (let y = -radius; y <= radius; y++) {
        for (let x = -radius; x <= radius; x++) {
            const inDisc = x * x + y * y <= radius * radius;
            const inBite = (x - 3) ** 2 + (y + 1) ** 2 <= (radius - 1) ** 2;
            if (inDisc && !inBite) {
                context.fillStyle = '#f2dfb4';
                context.fillRect(centerX + x * unit, centerY + y * unit, unit, unit);
            }
        }
    }
}
