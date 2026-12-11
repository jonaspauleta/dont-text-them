import { drawText, hasGlyphs, textBitmap } from '../sprite/font.ts';

/** Where the name goes: in the empty stretch of the story between the verdict and the credit (`src/card/layout.rs`). */
const LEFT = 72;
const TOP = 1560;
const MAX_SCALE = 6;
const COLOR = '#ffd23f';
const SHADOW = '#8c1d2c';
/** The size of a name the pixel font cannot spell, which the browser's own font draws instead. */
const FALLBACK_SIZE = 7 * MAX_SCALE;

/** A picture the canvas can draw, and how to let it go. */
interface Picture {
    readonly source: CanvasImageSource;
    readonly width: number;
    readonly height: number;
    release(): void;
}

/** The story as a picture: decoded to a bitmap, or through an image element where the browser cannot do that. */
async function decode(story: Blob): Promise<Picture> {
    try {
        const bitmap = await createImageBitmap(story);

        return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch {
        const url = URL.createObjectURL(story);
        const image = new Image();
        try {
            image.src = url;
            await image.decode();
        } catch (error) {
            URL.revokeObjectURL(url);
            throw error;
        }

        return {
            source: image,
            width: image.naturalWidth,
            height: image.naturalHeight,
            release: () => URL.revokeObjectURL(url),
        };
    }
}

/**
 * Writes `name` as it was typed: in the game's pixel font when the font has every one of its characters, and in the
 * browser's own font when it has not, so the name on the picture is never a different name.
 */
function drawName(context: CanvasRenderingContext2D, name: string, width: number): void {
    const room = width - 2 * LEFT;
    if (hasGlyphs(name)) {
        const scale = Math.min(MAX_SCALE, Math.floor(room / textBitmap(name).width));
        drawText(context, name, LEFT + scale, TOP + scale, scale, SHADOW);
        drawText(context, name, LEFT, TOP, scale, COLOR);

        return;
    }

    context.font = `bold ${FALLBACK_SIZE}px monospace`;
    context.textBaseline = 'top';
    const size = Math.min(FALLBACK_SIZE, Math.floor((FALLBACK_SIZE * room) / context.measureText(name).width));
    context.font = `bold ${size}px monospace`;
    context.fillStyle = SHADOW;
    context.fillText(name, LEFT + size / 8, TOP + size / 8);
    context.fillStyle = COLOR;
    context.fillText(name, LEFT, TOP);
}

/**
 * A copy of the story with `name` drawn on it, as a PNG. The story comes in as a blob of this page's own, so the canvas
 * stays clean; any failure rejects, and the caller keeps the plain story.
 */
export async function putName(story: Blob, name: string): Promise<Blob> {
    const picture = await decode(story);
    try {
        const canvas = document.createElement('canvas');
        canvas.width = picture.width;
        canvas.height = picture.height;
        const context = canvas.getContext('2d')!;
        context.drawImage(picture.source, 0, 0);
        drawName(context, name, canvas.width);

        return await new Promise((resolve, reject) =>
            canvas.toBlob(
                (blob) => (blob === null ? reject(new Error('The canvas gave no picture.')) : resolve(blob)),
                'image/png',
            ),
        );
    } finally {
        picture.release();
    }
}
