import { drawText, textBitmap } from '../sprite/font.ts';

/** Where the name goes: in the empty stretch of the story between the verdict and the credit (`src/card/layout.rs`). */
const LEFT = 72;
const TOP = 1560;
const MAX_SCALE = 6;
const COLOR = '#ffd23f';
const SHADOW = '#8c1d2c';

/**
 * A copy of the story with `name` drawn on it in the game's pixel font, as a PNG. The story comes in as a blob of this
 * page's own, so the canvas stays clean; any failure rejects, and the caller keeps the plain story.
 */
export async function putName(story: Blob, name: string): Promise<Blob> {
    const picture = await createImageBitmap(story);
    const canvas = document.createElement('canvas');
    canvas.width = picture.width;
    canvas.height = picture.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(picture, 0, 0);
    picture.close();

    const scale = Math.min(MAX_SCALE, Math.floor((canvas.width - 2 * LEFT) / textBitmap(name).width));
    drawText(context, name, LEFT + scale, TOP + scale, scale, SHADOW);
    drawText(context, name, LEFT, TOP, scale, COLOR);

    return new Promise((resolve, reject) =>
        canvas.toBlob(
            (blob) => (blob === null ? reject(new Error('The canvas gave no picture.')) : resolve(blob)),
            'image/png',
        ),
    );
}
