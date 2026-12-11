import { readFileSync } from 'node:fs';

import { expect, type Page, test } from '@playwright/test';

import { monsterName } from '../resources/js/sprite/name.ts';
import { playedTime } from '../resources/js/ui/played.ts';
import { REVEAL_HOLD_MS } from '../resources/js/ui/timing.ts';
import { advance, inkColour, landLastPart, openGame, pickFlags, playUntil, SEED_KEY } from './play.ts';

const copy = JSON.parse(readFileSync('resources/data/copy.json', 'utf8'));

/** The address the application is configured with in playwright.config.ts, not the one this browser is on. */
const SITE = 'https://donttextthem.lol';

const INSTAGRAM =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 Instagram 345.0.2.5.108 (iPhone14,5; iOS 17_4; en_US; en-US; scale=3.00; 1170x2532; 6)';

const story = (page: Page) => page.getByRole('img', { name: /story image/i });

/** Plays to the end. A visitor who typed `name` on the reveal screen has it there. */
async function finish(page: Page, outcome: 'win' | 'lose', name?: string): Promise<void> {
    await openGame(page);
    await pickFlags(page);
    if (name !== undefined) {
        await landLastPart(page);
        await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
        await advance(page, REVEAL_HOLD_MS);
        await page.getByLabel('Your name (optional)').fill(name);
        await page.getByLabel('Your name (optional)').blur();
        await page.getByRole('button', { name: 'Start' }).click();
    }
    await playUntil(page, outcome === 'win' ? 'result-win' : 'result-lose', outcome === 'win' ? 'best' : 'worst');
    await expect(story(page)).toBeVisible();
    // A browser that shares files shows the picture from the one copy it fetched, so it is blank until that is here.
    await expect.poll(() => story(page).evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
}

/** A browser whose share sheet takes anything, and remembers what it was handed. */
const stubShare = (page: Page, refuse?: string) =>
    page.addInitScript((refusal) => {
        const shared: { files: { name: string; type: string; size: number }[]; text?: string; url?: string }[] = [];
        Object.defineProperty(window, '__shared', { value: shared });
        Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
        Object.defineProperty(navigator, 'share', {
            configurable: true,
            value: async (data: ShareData) => {
                shared.push({
                    files: (data.files ?? []).map((file) => ({ name: file.name, type: file.type, size: file.size })),
                    text: data.text,
                    url: data.url,
                });
                if (refusal !== undefined) throw new DOMException('The share sheet was closed.', refusal);
            },
        });
    }, refuse);

declare global {
    interface Window {
        __shared: { files: { name: string; type: string; size: number }[]; text?: string; url?: string }[];
        __release: () => void;
    }
}

/** What the share sheet is handed as words: a line of the outcome's share lines, with the monster and the time filled in. */
const verdicts = (outcome: 'win' | 'lose', time: string): string[] => {
    const { name } = monsterName(SEED_KEY);
    const lines: string[] =
        outcome === 'win' ? copy.share.win.filter((line: string) => line.includes('{time}')) : copy.share.lose;

    return lines.map((line) => line.replaceAll('{monster}', name).replaceAll('{time}', time));
};

test.describe('the story image', () => {
    test('is asked for once by a browser that shares no files', async ({ page }) => {
        const asked: string[] = [];
        page.on('request', (request) => request.url().includes('/story/') && asked.push(request.url()));
        await finish(page, 'win');
        await expect.poll(() => story(page).evaluate((image: HTMLImageElement) => image.complete)).toBe(true);

        expect(asked).toHaveLength(1);
    });

    test('a win shows it as an ordinary picture, loaded from the server, with a way to save it and a link to copy', async ({
        page,
        context,
    }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        await finish(page, 'win');

        await expect(story(page)).toHaveAttribute('src', new RegExp(`^/story/${SEED_KEY}/win\\.png\\?t=\\d+$`));
        await expect
            .poll(() => story(page).evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight]))
            .toEqual([1080, 1920]);
        await expect(page.getByText('Hold the image to save')).toBeVisible();

        await page.getByRole('button', { name: 'Copy link' }).click();
        await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${SITE}/m/${SEED_KEY}`);
    });

    test('a browser that will not copy leaves the link ready to select', async ({ page }) => {
        await page.addInitScript(() =>
            Object.defineProperty(navigator, 'clipboard', {
                configurable: true,
                value: { writeText: () => Promise.reject(new DOMException('No.', 'NotAllowedError')) },
            }),
        );
        await finish(page, 'win');

        await page.getByRole('button', { name: 'Copy link' }).click();

        await expect(page.getByRole('button', { name: 'Not copied' })).toBeVisible();
        const field = page.getByLabel('Link to this monster');
        await expect(field).toHaveValue(`${SITE}/m/${SEED_KEY}`);
        // Once the selection goes, the text is what is read: ink on the paper field, not paper on paper.
        await expect(field).toHaveCSS('color', inkColour());
        await expect(field).toBeFocused();
        expect(await field.evaluate((input: HTMLInputElement) => input.selectionEnd! - input.selectionStart!)).toBe(
            `${SITE}/m/${SEED_KEY}`.length,
        );
    });

    test('a loss shows the lost story', async ({ page }) => {
        await finish(page, 'lose');

        await expect(story(page)).toHaveAttribute('src', `/story/${SEED_KEY}/lose.png`);
        await expect
            .poll(() => story(page).evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight]))
            .toEqual([1080, 1920]);
    });
});

/** Plays to a win without waiting for the story image to show, which a test that holds or blocks it cannot wait for. */
async function reachWin(page: Page): Promise<void> {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'result-win', 'best');
}

test.describe('the share button', () => {
    test('waits for the story file, and one tap then hands it over', async ({ page }) => {
        let release!: () => void;
        const held = new Promise<void>((resolve) => (release = resolve));
        await page.route('**/story/**', async (route) => {
            await held;
            await route.continue();
        });
        await stubShare(page);
        await reachWin(page);
        const share = page.getByRole('button', { name: 'Share', exact: true });

        await expect(share).toBeDisabled();
        release();
        await expect(share).toBeEnabled();
        await share.click();

        const shared = await page.evaluate(() => window.__shared);
        expect(shared).toHaveLength(1);
        expect(shared[0]!.files).toHaveLength(1);
    });

    test('shares the words and the address when the story file cannot be fetched', async ({ page }) => {
        await page.route('**/story/**', (route) => route.abort());
        await stubShare(page);
        await reachWin(page);
        const share = page.getByRole('button', { name: 'Share', exact: true });

        await expect(share).toBeEnabled();
        await share.click();

        const [shared] = await page.evaluate(() => window.__shared);
        expect(shared!.files).toEqual([]);
        expect(shared!.url).toBe(`${SITE}/m/${SEED_KEY}`);
    });

    test('asks for the story image once, whether or not the browser shares files', async ({ page }) => {
        const asked: string[] = [];
        page.on('request', (request) => request.url().includes('/story/') && asked.push(request.url()));
        await stubShare(page);
        await finish(page, 'win');
        await expect(page.getByRole('button', { name: 'Share', exact: true })).toBeEnabled();
        await expect.poll(() => story(page).evaluate((image: HTMLImageElement) => image.complete)).toBe(true);

        expect(asked).toHaveLength(1);
    });

    test('is not there in a browser that cannot share', async ({ page }) => {
        await page.addInitScript(() =>
            Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }),
        );
        await finish(page, 'win');

        await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Share', exact: true })).toHaveCount(0);
    });

    test('is there when the browser can share, and hands over the story as a file with the words and the address', async ({
        page,
    }) => {
        await stubShare(page);
        await finish(page, 'win');
        await expect.poll(() => story(page).evaluate((image: HTMLImageElement) => image.complete)).toBe(true);
        // The file has to be ready before the tap, which is all the browser gives the sheet to open in.
        await expect
            .poll(async () => {
                await page.getByRole('button', { name: 'Share', exact: true }).click();
                return page.evaluate(() => window.__shared.at(-1)?.files.length);
            })
            .toBe(1);

        const [shared] = await page.evaluate(() => window.__shared.slice(-1));
        expect(shared!.files[0]).toMatchObject({ name: 'story.png', type: 'image/png' });
        expect(shared!.files[0]!.size).toBeGreaterThan(1000);
        expect(shared!.url).toBe(`${SITE}/m/${SEED_KEY}`);
        const played = await page.evaluate(() => window.__game!.played);
        expect(verdicts('win', playedTime(played!))).toContain(shared!.text);
    });

    test('hands over the words of a loss, with the monster filled in', async ({ page }) => {
        await stubShare(page);
        await finish(page, 'lose');
        await page.getByRole('button', { name: 'Share', exact: true }).click();

        const [shared] = await page.evaluate(() => window.__shared.slice(-1));
        expect(verdicts('lose', '')).toContain(shared!.text);
        expect(shared!.url).toBe(`${SITE}/m/${SEED_KEY}`);
    });

    test('goes quietly when the visitor closes the share sheet', async ({ page }) => {
        const failures: string[] = [];
        page.on('pageerror', (error) => failures.push(error.message));
        await stubShare(page, 'AbortError');
        await finish(page, 'win');

        await page.getByRole('button', { name: 'Share', exact: true }).click();
        await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(1);
        await advance(page, 100);

        expect(failures).toEqual([]);
        await expect(page.getByRole('button', { name: 'Share', exact: true })).toBeVisible();
    });
});

test.describe('the name on the story', () => {
    const NAME = 'Zorblax Q';

    /** How many pixels of the name's gold are in the stretch of the picture where the name goes. */
    const goldInTheNameSpot = (page: Page) =>
        page.evaluate(async () => {
            const image = document.querySelector<HTMLImageElement>('img[alt^="The story image"]')!;
            // Decoded by an image element, since a test may take `createImageBitmap` away.
            const picture = new Image();
            picture.src = image.src;
            await picture.decode();
            const canvas = new OffscreenCanvas(picture.naturalWidth, picture.naturalHeight);
            const context = canvas.getContext('2d')!;
            context.drawImage(picture, 0, 0);
            const { data } = context.getImageData(72, 1560, 900, 60);
            let gold = 0;
            for (let at = 0; at < data.length; at += 4) {
                if (data[at] === 255 && data[at + 1] === 210 && data[at + 2] === 63) gold++;
            }

            return gold;
        });

    test('is offered only to a visitor who gave one', async ({ page }) => {
        await finish(page, 'win');

        await expect(page.getByLabel('Put the name on it')).toHaveCount(0);
    });

    test('is drawn on a copy in the browser and shown instead, without a request that carries it', async ({ page }) => {
        const sent: string[] = [];
        page.on('request', (request) => sent.push(`${request.method()} ${request.url()} ${request.postData() ?? ''}`));
        await stubShare(page);
        await finish(page, 'win', NAME);
        const plain = (await story(page).getAttribute('src'))!;
        expect(await goldInTheNameSpot(page)).toBe(0);

        await page.getByLabel('Put the name on it').check();
        // A browser that shares files shows the story from a copy it holds, so the drawn one is the next picture.
        await expect(story(page)).not.toHaveAttribute('src', plain);
        await expect
            .poll(() => story(page).evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight]))
            .toEqual([1080, 1920]);
        expect(await goldInTheNameSpot(page)).toBeGreaterThan(500);

        // What is shared is the copy with the name on it.
        const shownSize = await story(page).evaluate(
            async (image: HTMLImageElement) => (await (await fetch(image.src)).blob()).size,
        );
        await expect
            .poll(async () => {
                await page.getByRole('button', { name: 'Share', exact: true }).click();
                return page.evaluate(() => window.__shared.at(-1)?.files[0]?.size);
            })
            .toBe(shownSize);

        // Taking the tick off brings the server's story back.
        await page.getByLabel('Put the name on it').uncheck();
        await expect(story(page)).toHaveAttribute('src', plain);

        const needles = [NAME, encodeURIComponent(NAME), NAME.replace(' ', '+'), 'zorblax'];
        for (const request of sent) {
            for (const needle of needles) expect(request.toLowerCase(), request).not.toContain(needle.toLowerCase());
        }
    });

    test('is drawn through an image element where the browser cannot make a bitmap', async ({ page }) => {
        await page.addInitScript(() =>
            Object.defineProperty(window, 'createImageBitmap', { value: () => Promise.reject(new Error('no')) }),
        );
        await finish(page, 'win', NAME);

        await page.getByLabel('Put the name on it').check();

        await expect(story(page)).toHaveAttribute('src', /^blob:/);
        expect(await goldInTheNameSpot(page)).toBeGreaterThan(500);
    });

    test('is drawn as typed when the pixel font cannot spell it', async ({ page }) => {
        await finish(page, 'win', 'José');

        await page.getByLabel('Put the name on it').check();

        await expect(story(page)).toHaveAttribute('src', /^blob:/);
        expect(await goldInTheNameSpot(page)).toBeGreaterThan(200);
    });

    test('holds the share button until the copy with the name is drawn', async ({ page }) => {
        await page.addInitScript(() => {
            const toBlob = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'toBlob')!
                .value as HTMLCanvasElement['toBlob'];
            const held: (() => void)[] = [];
            Object.defineProperty(window, '__release', { value: () => held.splice(0).forEach((release) => release()) });
            HTMLCanvasElement.prototype.toBlob = function (done, type, quality) {
                held.push(() => toBlob.call(this, done, type, quality));
            };
        });
        await stubShare(page);
        await finish(page, 'win', NAME);
        const plain = await story(page).getAttribute('src');
        const share = page.getByRole('button', { name: 'Share', exact: true });
        await expect(share).toBeEnabled();

        await page.getByLabel('Put the name on it').check();
        await expect(share).toBeDisabled();
        expect(await page.evaluate(() => window.__shared.length)).toBe(0);

        // The drawing starts once its chunk is in, so the release is repeated until it has something to let go.
        await expect
            .poll(async () => {
                await page.evaluate(() => window.__release());
                return story(page).getAttribute('src');
            })
            .not.toBe(plain);
        await expect(share).toBeEnabled();
        const shownSize = await story(page).evaluate(
            async (image: HTMLImageElement) => (await (await fetch(image.src)).blob()).size,
        );
        await share.click();
        expect(await page.evaluate(() => window.__shared.at(-1)?.files[0]?.size)).toBe(shownSize);
    });

    test('takes the tick off and shares the plain story when the picture cannot be drawn', async ({ page }) => {
        await page.addInitScript(() => {
            HTMLCanvasElement.prototype.toBlob = (done) => done(null);
        });
        await stubShare(page);
        await finish(page, 'win', NAME);
        const plain = (await story(page).getAttribute('src'))!;
        const plainSize = await story(page).evaluate(
            async (image: HTMLImageElement) => (await (await fetch(image.src)).blob()).size,
        );

        await page.getByLabel('Put the name on it').click();

        await expect(page.getByLabel('Put the name on it')).not.toBeChecked();
        await expect(story(page)).toHaveAttribute('src', plain);
        const share = page.getByRole('button', { name: 'Share', exact: true });
        await expect(share).toBeEnabled();
        await share.click();
        expect(await page.evaluate(() => window.__shared.at(-1)?.files[0]?.size)).toBe(plainSize);
    });
});

test.describe('an in-app browser', () => {
    test.use({ userAgent: INSTAGRAM });

    test('is told to open the picture in a real one, with its own address to copy', async ({ page, context }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        await finish(page, 'win');

        const hint = page.getByTestId('in-app-hint');
        await expect(hint).toContainText('Open in your browser');
        const address = hint.getByLabel('Link to the story image');
        await expect(address).toHaveValue(new RegExp(`^${SITE}/story/${SEED_KEY}/win\\.png\\?t=\\d+$`));
        await expect(address).toHaveCSS('color', inkColour());

        await hint.getByRole('button', { name: 'Copy image link' }).click();
        await expect(hint.getByRole('button', { name: 'Copied' })).toBeVisible();
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await address.inputValue());
    });

    test('is not sent to the home page, which would start another game', async ({ page }) => {
        await finish(page, 'lose');

        await expect(page.getByLabel('Link to the story image')).toHaveValue(`${SITE}/story/${SEED_KEY}/lose.png`);
    });
});

test('an ordinary browser is not told to leave', async ({ page }) => {
    await finish(page, 'win');

    await expect(page.getByText('Open in your browser')).toHaveCount(0);
});

test.describe('the missing page', () => {
    test("is a 404 with one of the game's own lines and no cookie", async ({ page, context }) => {
        const response = await page.goto('/no-such-page');

        expect(response!.status()).toBe(404);
        expect(response!.headers()['set-cookie']).toBeUndefined();
        const line = page.locator('main p');
        await expect(line).toBeVisible();
        expect(copy.system.notFound).toContain(await line.innerText());
        expect(await context.cookies()).toEqual([]);
    });
});
