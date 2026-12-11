import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { putName } from './name-on-story.ts';

/** A canvas that records what is drawn on it and hands back a picture when asked for one. */
function stubCanvas() {
    const drawn: { text: string[]; squares: number } = { text: [], squares: 0 };
    const context = {
        drawImage: vi.fn(),
        fillRect: () => drawn.squares++,
        fillText: (text: string) => drawn.text.push(text),
        measureText: (text: string) => ({ width: text.length * 40 }),
        font: '',
        fillStyle: '',
        textBaseline: '',
    };
    const canvas = {
        width: 0,
        height: 0,
        getContext: () => context,
        toBlob: (done: (blob: Blob | null) => void) => done(new Blob(['png'], { type: 'image/png' })),
    };
    vi.stubGlobal('document', { createElement: () => canvas });

    return { canvas, drawn };
}

const bitmap = () => ({ width: 1080, height: 1920, close: vi.fn() });

afterEach(() => vi.unstubAllGlobals());

describe('putName', () => {
    it('draws a name the pixel font can spell in the pixel font', async () => {
        const { drawn } = stubCanvas();
        vi.stubGlobal('createImageBitmap', async () => bitmap());

        await putName(new Blob(['story']), 'Zorblax Q');

        expect(drawn.squares).toBeGreaterThan(0);
        expect(drawn.text).toEqual([]);
    });

    it('draws a name the pixel font cannot spell as typed, in the browser font, never as question marks', async () => {
        const { drawn } = stubCanvas();
        vi.stubGlobal('createImageBitmap', async () => bitmap());

        await putName(new Blob(['story']), 'José');

        expect(drawn.squares).toBe(0);
        expect(drawn.text).toEqual(['José', 'José']);
    });

    it('keeps the canvas size of the story and lets the decoded picture go', async () => {
        const { canvas } = stubCanvas();
        const picture = bitmap();
        vi.stubGlobal('createImageBitmap', async () => picture);

        await putName(new Blob(['story']), 'Zorblax Q');

        expect([canvas.width, canvas.height]).toEqual([1080, 1920]);
        expect(picture.close).toHaveBeenCalledOnce();
    });

    it('decodes through an image element where the browser cannot make a bitmap', async () => {
        const { canvas, drawn } = stubCanvas();
        vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error('no')));
        vi.stubGlobal(
            'Image',
            class {
                naturalWidth = 1080;
                naturalHeight = 1920;
                src = '';
                decode = async () => {};
            },
        );

        await putName(new Blob(['story']), 'Zorblax Q');

        expect([canvas.width, canvas.height]).toEqual([1080, 1920]);
        expect(drawn.squares).toBeGreaterThan(0);
    });

    it('rejects when neither way can decode the story', async () => {
        stubCanvas();
        vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error('no')));
        vi.stubGlobal(
            'Image',
            class {
                src = '';
                decode = () => Promise.reject(new Error('no'));
            },
        );

        await expect(putName(new Blob(['story']), 'Zorblax Q')).rejects.toThrow('no');
    });

    it('rejects when the canvas gives no picture', async () => {
        const { canvas } = stubCanvas();
        canvas.toBlob = (done) => done(null);
        vi.stubGlobal('createImageBitmap', async () => bitmap());

        await expect(putName(new Blob(['story']), 'Zorblax Q')).rejects.toThrow('no picture');
    });
});
