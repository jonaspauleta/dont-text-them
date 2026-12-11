import { expect, it } from 'vite-plus/test';

import { writeToClipboard } from './clipboard.ts';

const clipboard = (writeText: (text: string) => Promise<void>) => ({ writeText }) as Clipboard;

it('says the link was copied when the clipboard takes it', async () => {
    const written: string[] = [];

    expect(
        await writeToClipboard(
            'https://example.test/m/a',
            clipboard(async (text) => void written.push(text)),
        ),
    ).toBe(true);
    expect(written).toEqual(['https://example.test/m/a']);
});

it('says it was not copied when the browser has no clipboard, as in-app browsers often do', async () => {
    expect(await writeToClipboard('https://example.test/m/a', undefined)).toBe(false);
});

it('says it was not copied when the clipboard refuses, whether it rejects or throws', async () => {
    expect(
        await writeToClipboard(
            'x',
            clipboard(() => Promise.reject(new Error('denied'))),
        ),
    ).toBe(false);
    expect(
        await writeToClipboard(
            'x',
            clipboard(() => {
                throw new Error('not allowed');
            }),
        ),
    ).toBe(false);
});
