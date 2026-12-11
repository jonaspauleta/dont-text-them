import { type Body, pixelIndex, type Point, type Rows } from './data.ts';
import type { Sprite } from './generate.ts';

/** The palette indexes of `sprite` inside the box at `origin` with the size of `rows`, as bitmap rows. */
function region(sprite: Sprite, rows: Rows, [left, top]: Point): string[] {
    return rows.map((row, y) =>
        row
            .split('')
            .map((_, x) => {
                const index = sprite.pixels[(top + y) * sprite.width + left + x]!;

                return index === 0 ? '.' : index.toString(16);
            })
            .join(''),
    );
}

/** Which of the 32 by 32 pixels are opaque, as rows of `#` and `.`. */
export function silhouette(sprite: Sprite): string[] {
    return Array.from({ length: sprite.height }, (_, y) =>
        [...sprite.pixels.subarray(y * sprite.width, (y + 1) * sprite.width)]
            .map((index) => (index === 0 ? '.' : '#'))
            .join(''),
    );
}

/** The silhouette `body` has on its own, placed on the 32 by 32 canvas. */
export function bodySilhouette(body: Body): string[] {
    return Array.from({ length: 32 }, (_, y) =>
        Array.from({ length: 32 }, (_, x) => {
            const character = body.bitmap[y - body.y]?.[x - body.x] ?? '.';

            return pixelIndex(character) === 0 ? '.' : '#';
        }).join(''),
    );
}

/** True when every opaque pixel of `rows` shows in `sprite` at `origin`. */
export function shows(sprite: Sprite, rows: Rows, origin: Point): boolean {
    const found = region(sprite, rows, origin);

    return rows.every((row, y) =>
        row.split('').every((character, x) => pixelIndex(character) === 0 || found[y]![x] === character),
    );
}
