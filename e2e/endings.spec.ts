import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import type { Sprite } from '../resources/js/sprite/generate.ts';
import { shedSprite } from '../resources/js/sprite/shed.ts';
import {
    FAKE_SEND_MS,
    FRIEND_GREETING_MS,
    QUOTE_BEAT_MS,
    REVEAL_CARD_MS,
    REVEAL_HOLD_MS,
    TWIST_FALL_MS,
    TWIST_LINE_MS,
    TWIST_SILENCE_MS,
    UNDERCUT_DELAY_MS,
} from '../resources/js/ui/timing.ts';
import {
    advance,
    atRest,
    changedPixels,
    FLAG_LABELS,
    inkColour,
    landLastPart,
    pixelsShowing,
    openGame,
    pickFlags,
    playUntil,
    playUntilState,
    SEED_KEY,
    sessionState,
    spritePixelsChanged,
    stageImage,
    stagePixels,
    standingOn,
    TWIST_MS,
} from './play.ts';

const copy = JSON.parse(readFileSync('resources/data/copy.json', 'utf8'));

const owner = copy.quotes[0];

test.describe('the twist', () => {
    test('the ex falls, the stage is silent, then the lines come as the visitor walks in', async ({ page }) => {
        await openGame(page);
        await pickFlags(page);
        await playUntil(page, 'twist', 'best');
        const stage = page.getByLabel('Stage');

        // The ex goes down: the picture changes through the fall and no line has come.
        const standing = await stageImage(page);
        await advance(page, TWIST_FALL_MS / 2);
        const falling = await stageImage(page);
        await advance(page, TWIST_FALL_MS / 2);
        const down = await stageImage(page);
        expect(new Set([standing, falling, down]).size).toBe(3);
        await expect(stage.getByText(copy.twist[0])).toHaveCount(0);

        // The beat of silence: nothing moves but the idle bob (which comes round every 900 ms), nothing is said, and no
        // effect is left on the stage.
        await advance(page, 900);
        expect(await stageImage(page)).toBe(down);
        await advance(page, TWIST_SILENCE_MS - 900 - 1);
        await expect(stage.getByText(copy.twist[0])).toHaveCount(0);
        await expect(page.locator('[data-effect]:not([data-effect=particles])')).toHaveCount(0);
        expect((await page.evaluate(() => window.__game!.stats)).particles).toBe(0);

        // Then the lines, one after another, and the visitor's own monster takes the ex's place.
        await advance(page, 1);
        await expect(stage.getByText(copy.twist[0])).toBeVisible();
        await expect(stage.getByText(copy.twist[1])).toHaveCount(0);
        await advance(page, TWIST_LINE_MS);
        await expect(stage.getByText(copy.twist[1])).toBeVisible();
        await expect(stage.getByText(copy.twist[0])).toHaveCount(0);
        expect(await stageImage(page)).not.toBe(down);

        await advance(page, TWIST_MS);
        await expect(stage.getByText(copy.twist.at(-1))).toBeVisible();
        await expect(page.getByRole('button', { name: 'Face it' })).toBeVisible();
    });

    test('every line can be read at 200% zoom on a small phone', async ({ page }) => {
        // 320 by 568 CSS pixels at 200% leaves a viewport of 160 by 284.
        await page.setViewportSize({ width: 160, height: 284 });
        await openGame(page);
        await pickFlags(page);
        await playUntil(page, 'twist', 'best');
        const stage = (await page.getByLabel('Stage').boundingBox())!;

        await advance(page, TWIST_FALL_MS + TWIST_SILENCE_MS);
        for (const [n, line] of copy.twist.entries()) {
            if (n > 0) await advance(page, TWIST_LINE_MS);
            const box = (await page.getByLabel('Stage').getByText(line).boundingBox())!;
            expect(box, line).not.toBeNull();
            expect(box.y, line).toBeGreaterThanOrEqual(stage.y);
            expect(box.y + box.height, line).toBeLessThanOrEqual(stage.y + stage.height);
            expect(box.x, line).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width, line).toBeLessThanOrEqual(160);
        }
    });

    test('the button to go on waits for the last line', async ({ page }) => {
        await openGame(page);
        await pickFlags(page);
        await playUntil(page, 'twist', 'best');

        await advance(page, TWIST_MS - 1);
        await expect(page.getByRole('button', { name: 'Face it' })).toHaveCount(0);
        await advance(page, 1);
        await page.getByRole('button', { name: 'Face it' }).click();
        expect((await sessionState(page)).phase).toBe('self-round');
    });

    test('the visitor monster is named from the self names and loses the parts of a flag each round', async ({
        page,
    }) => {
        await openGame(page);
        await pickFlags(page);
        const shown: { width: number; pixels: number[] }[] = [];
        // The flags it carries in each round, in the order of the key: the first of them goes when the round is won.
        const carried = (round: number) => SEED_KEY.split('.').slice(round - 1);
        for (const round of [1, 2, 3]) {
            await playUntilState(
                page,
                (state) => state.phase === 'self-round' && state.round === round,
                'best',
                `round ${round}`,
            );
            expect((await sessionState(page)).flagsRemaining).toEqual(carried(round));
            await expect(page.getByLabel('Stage').getByText(copy.selfNames[round - 1], { exact: true })).toBeVisible();
            // Each picture is taken with the monster at rest, in the same pose, so only its parts can differ.
            await atRest(page);
            shown.push(await stagePixels(page));
        }

        // What the stage draws changes by the parts of the flag that went and by nothing else: the pixels that differ
        // are exactly where the sprite's differing pixels stand on the stage, turned to face the other way.
        for (const round of [1, 2]) {
            const [before, after] = [shown[round - 1]!, shown[round]!];
            const [was, now] = [round, round + 1].map((n) => shedSprite(SEED_KEY, carried(n))) as [Sprite, Sprite];
            const gone = spritePixelsChanged(was, now);
            expect(gone.length, `round ${round} to ${round + 1}`).toBeGreaterThan(0);

            const height = before.pixels.length / 4 / before.width;
            const standing = standingOn(was, { width: before.width, height });
            expect(changedPixels(before.pixels, after.pixels), `round ${round} to ${round + 1}`).toEqual(
                pixelsShowing(gone, was.width, standing, before.width),
            );
        }
    });
});

test.describe('the countdown, the quote and the undercut', () => {
    test('the quote appears only after 5 untouched seconds', async ({ page }) => {
        await openGame(page);
        await pickFlags(page);
        await playUntil(page, 'countdown', 'best');

        await advance(page, 4999);
        expect((await sessionState(page)).phase).toBe('countdown');
        await page.touchscreen.tap(200, 300);
        await advance(page, 4999);
        expect((await sessionState(page)).phase).toBe('countdown');
        await expect(page.getByText(owner.text)).toHaveCount(0);

        await advance(page, 1);
        expect((await sessionState(page)).phase).toBe('quote');
    });

    test('the screen is black and silent, then the quote stands alone, and two seconds later the undercut', async ({
        page,
    }) => {
        await openGame(page);
        await pickFlags(page);
        await playUntil(page, 'quote', 'best');
        const screen = page.getByRole('main');

        await expect(screen.locator('..')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
        const anything = screen.locator('p, blockquote, button, img');
        await expect(anything.filter({ visible: true })).toHaveCount(0);
        await advance(page, QUOTE_BEAT_MS - 1);
        await expect(anything.filter({ visible: true })).toHaveCount(0);

        await advance(page, 1);
        await expect(screen.getByText(owner.text)).toBeVisible();
        await expect(screen.getByText(owner.attribution)).toBeVisible();
        await expect(screen.getByText(copy.undercut[0])).toBeHidden();
        const quoteTop = (await screen.getByText(owner.text).boundingBox())!.y;

        await advance(page, 1999);
        await expect(screen.getByText(copy.undercut[0])).toBeHidden();
        await advance(page, 1);
        await expect(screen.getByText(copy.undercut[0])).toBeVisible();
        // The quote did not move when the undercut came, and nothing else is on the screen: no button, no card.
        expect((await screen.getByText(owner.text).boundingBox())!.y).toBe(quoteTop);
        await expect(screen.locator('button, img')).toHaveCount(0);
    });

    test('the black covers the whole window on a wide screen, not only the column the words keep to', async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await openGame(page);
        await pickFlags(page);
        await playUntil(page, 'quote', 'best');
        await advance(page, QUOTE_BEAT_MS);

        // What shows at each corner and beside the column: the first background painted behind that point.
        const grounds = await page.evaluate(() =>
            [
                [4, 4],
                [1275, 4],
                [4, 795],
                [1275, 795],
                [100, 400],
                [1180, 400],
            ].map(([x, y]) => {
                for (let el = document.elementFromPoint(x!, y!); el !== null; el = el.parentElement) {
                    const ground = getComputedStyle(el).backgroundColor;
                    if (ground !== 'rgba(0, 0, 0, 0)') return ground;
                }

                return 'none';
            }),
        );
        expect(grounds).toEqual(Array(6).fill('rgb(0, 0, 0)'));
        const words = (await page.getByText(owner.text).boundingBox())!;
        expect(words.x).toBeGreaterThan(400);
        expect(words.x + words.width).toBeLessThan(880);
    });

    test('the owner quote comes on the first play of a page load, and another on the next', async ({ page }) => {
        await openGame(page);
        await pickFlags(page);
        await playUntil(page, 'quote', 'best');
        await advance(page, QUOTE_BEAT_MS);
        await expect(page.getByText(owner.text)).toBeVisible();

        await playUntil(page, 'result-win', 'best');
        await page.getByRole('button', { name: 'new red flags, same you' }).click();
        await pickFlags(page);
        await playUntil(page, 'quote', 'best');
        await advance(page, QUOTE_BEAT_MS + UNDERCUT_DELAY_MS);

        const quote = page.getByRole('main').locator('blockquote p');
        await expect(quote).toBeVisible();
        expect(copy.quotes.slice(1).map((entry: { text: string }) => entry.text)).toContain(await quote.textContent());
        expect(copy.undercut.slice(1)).toContain(await page.getByRole('status').textContent());
        await expect(page.getByRole('status')).toBeVisible();

        await page.reload();
        await openGame(page);
        await pickFlags(page);
        await playUntil(page, 'quote', 'best');
        await advance(page, QUOTE_BEAT_MS);
        await expect(page.getByText(owner.text)).toBeVisible();
    });
});

test.describe('the results', () => {
    test('a win shows the monster, the verdict, the time played, both ways on and the credit', async ({ page }) => {
        await openGame(page);
        await pickFlags(page);
        await playUntil(page, 'result-win', 'best');
        const played = (await page.evaluate(() => window.__game!.played))!;
        const seconds = Math.max(1, Math.round(played / 1000));
        const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

        await expect(page.getByRole('img', { name: /, defeated$/ })).toBeVisible();
        await expect(page.getByRole('status')).toContainText(time);
        await expect(page.getByText('Time played')).toContainText(time);
        await expect(page.getByRole('img', { name: /story image/i })).toHaveAttribute(
            'src',
            `/story/${SEED_KEY}/win.png?t=${seconds}`,
        );
        await expect(page.getByRole('button', { name: 'new red flags, same you', exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name: "Build your friend's ex", exact: true })).toBeVisible();

        const footer = page.locator('footer');
        await expect(footer.locator('p').first()).toHaveText('built by João · @jonaspauleta');
        await expect(footer.getByRole('link', { name: 'João on Instagram' })).toHaveAttribute(
            'href',
            'https://instagram.com/jonaspauleta',
        );
        await expect(footer.getByRole('link', { name: '@jonaspauleta on X' })).toHaveAttribute(
            'href',
            'https://x.com/jonaspauleta',
        );
        const help = page.getByRole('link', { name: 'If tonight is actually rough, talk to a person.' });
        await expect(help).toHaveCount(1);
        await expect(
            footer.getByRole('link', { name: 'If tonight is actually rough, talk to a person.' }),
        ).toHaveAttribute('href', 'https://findahelpline.com');
    });

    test('a two-hour fight reads as two hours, and the story is asked for no time rather than a wrong one', async ({
        page,
    }) => {
        await openGame(page);
        await pickFlags(page);
        await playUntil(page, 'ex-fight', 'best');
        await advance(page, 2 * 60 * 60 * 1000);
        await playUntil(page, 'result-win', 'best');

        const played = (await page.evaluate(() => window.__game!.played))!;
        expect(played).toBeGreaterThanOrEqual(2 * 60 * 60 * 1000);
        await expect(page.getByText('Time played')).toContainText(/ 120:\d\d$/);
        await expect(page.getByRole('img', { name: /story image/i })).toHaveAttribute(
            'src',
            `/story/${SEED_KEY}/win.png`,
        );
    });

    test('a loss says nothing was sent within 3 seconds of the draft, and keeps a quiet line for a rough night', async ({
        page,
    }) => {
        expect(FAKE_SEND_MS).toBeLessThanOrEqual(3000);
        await openGame(page);
        await pickFlags(page);
        await playUntil(page, 'lose-draft', 'worst');
        await expect(page.getByText('Sending')).toBeVisible();

        await advance(page, 3000);
        expect((await sessionState(page)).phase).toBe('lose-reveal');
        await expect(page.getByRole('status').filter({ hasText: 'Nothing was sent' })).toBeVisible();

        await playUntil(page, 'result-lose', 'worst');
        await expect(page.getByRole('img', { name: /, undefeated$/ })).toBeVisible();
        await expect(page.getByRole('status').filter({ hasText: 'Nothing was sent' })).toBeVisible();
        await expect(page.getByRole('img', { name: /story image/i })).toHaveAttribute(
            'src',
            `/story/${SEED_KEY}/lose.png`,
        );
        // Two places: under the verdict, and in the footer.
        const help = page.getByRole('link', { name: 'If tonight is actually rough, talk to a person.' });
        await expect(help).toHaveCount(2);
        for (const link of await help.all()) await expect(link).toHaveAttribute('href', 'https://findahelpline.com');
        await expect(page.locator('footer').getByRole('link', { name: 'If tonight is actually rough' })).toHaveCount(1);
        await expect(page.locator('footer').getByRole('link', { name: '@jonaspauleta on X' })).toBeVisible();
    });
});

test.describe("a friend's ex", () => {
    test('three picks make a link to the monster, and nothing is picked for the visitor or fought', async ({
        page,
        context,
    }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        await openGame(page);
        await pickFlags(page);
        await playUntil(page, 'result-win', 'best');
        await page.getByRole('button', { name: "Build your friend's ex" }).click();

        await expect(page.getByRole('heading', { name: "Build your friend's ex" })).toBeVisible();
        await expect(page.getByLabel('Controls').locator('button.chip')).toHaveCount(24);
        // Nobody picks for someone building a friend's: the idle timer is off.
        await advance(page, 60_000);
        expect((await sessionState(page)).picked).toEqual([]);

        await pickFlags(page);
        await advance(page, 400);
        const link = page.getByRole('textbox', { name: "Link to your friend's ex" });
        // The address the application is configured with, not the one this browser happens to be on.
        await expect(link).toHaveValue(`https://donttextthem.lol/m/${SEED_KEY}?from=friend`);
        // Once the selection goes, the text is what is read: ink on the paper field, not paper on paper.
        await expect(link).toHaveCSS('color', inkColour());
        await expect(page).toHaveURL('/?test=1');
        expect((await sessionState(page)).phase).toBe('picking');

        await page.getByRole('button', { name: 'Copy link' }).click();
        await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await link.inputValue());

        await page.getByRole('button', { name: 'Build another' }).click();
        await expect(page.getByLabel('Controls').locator('button.chip')).toHaveCount(24);
        await expect(page.getByRole('heading', { name: "Build your friend's ex" })).toBeVisible();
        await page.getByRole('button', { name: FLAG_LABELS[0] }).click();
        await expect(page.getByRole('textbox', { name: "Link to your friend's ex" })).toHaveCount(0);
    });

    test('the visitor can leave friend mode for a game of their own', async ({ page }) => {
        await openGame(page);
        await pickFlags(page);
        await playUntil(page, 'result-win', 'best');
        await page.getByRole('button', { name: "Build your friend's ex" }).click();
        await pickFlags(page);
        await advance(page, 400);
        await page.getByRole('button', { name: 'Pick your own flags' }).click();

        await expect(page.getByRole('heading', { name: "Build your friend's ex" })).toHaveCount(0);
        await pickFlags(page);
        await landLastPart(page);
        await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
        await expect(page).toHaveURL(`/m/${SEED_KEY}?test=1`);
    });

    test('opening a friend link greets the visitor before the reveal, once', async ({ page }) => {
        await openGame(page, `/m/${SEED_KEY}?from=friend`);

        await expect(page.getByRole('status')).toHaveText('Someone built your ex. Beat it.');
        await expect(page.getByTestId('monster-name')).toHaveCount(0);
        expect((await sessionState(page)).phase).toBe('picking');
        await advance(page, FRIEND_GREETING_MS - 1);
        await expect(page.getByRole('status')).toHaveText('Someone built your ex. Beat it.');

        await advance(page, 1);
        await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
        await advance(page, REVEAL_HOLD_MS);
        await expect(page.getByTestId('monster-name')).toBeVisible();
        await expect(page.getByText('Someone built your ex. Beat it.')).toHaveCount(0);

        // The next game is the visitor's own: no greeting, and the address is theirs again.
        await playUntil(page, 'result-win', 'best');
        await page.getByRole('button', { name: 'new red flags, same you' }).click();
        await expect(page).toHaveURL('/?test=1');
        await pickFlags(page);
        await landLastPart(page);
        await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
        await expect(page.getByText('Someone built your ex. Beat it.')).toHaveCount(0);
    });

    test('a plain monster link has no greeting', async ({ page }) => {
        await openGame(page, `/m/${SEED_KEY}`);
        await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
        await expect(page.getByText('Someone built your ex. Beat it.')).toHaveCount(0);
    });
});

test.describe('the name', () => {
    test('is optional, at most 16 characters and shown on the name card', async ({ page }) => {
        await openGame(page, `/m/${SEED_KEY}`);
        await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
        await advance(page, REVEAL_HOLD_MS);
        await expect(page.getByTestId('owner')).toHaveCount(0);

        const field = page.getByLabel('Your name (optional)');
        await field.fill('Maria Antonieta da Silva Pereira');
        await expect(field).toHaveValue('Maria Antonieta ');
        await expect(page.getByTestId('owner')).toHaveText("Maria Antonieta's ex");
        await field.fill('');
        await expect(page.getByTestId('owner')).toHaveCount(0);
    });

    test('keeps the name card up while it is typed, and starts the fight a while after', async ({ page }) => {
        await openGame(page, `/m/${SEED_KEY}`);
        await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
        await advance(page, REVEAL_HOLD_MS);

        await page.getByLabel('Your name (optional)').focus();
        await advance(page, REVEAL_CARD_MS * 3);
        expect((await sessionState(page)).phase).toBe('reveal');

        await page.getByLabel('Your name (optional)').blur();
        await advance(page, REVEAL_CARD_MS);
        expect((await sessionState(page)).phase).toBe('ex-fight');
    });

    test('never leaves the browser: not in the address, a request, a cookie or storage', async ({ page, context }) => {
        const name = 'Zorblax Q';
        const sent: string[] = [];
        page.on('request', (request) => sent.push(`${request.method()} ${request.url()} ${request.postData() ?? ''}`));
        page.on('websocket', (socket) => sent.push(socket.url()));
        await openGame(page);
        await pickFlags(page);
        await landLastPart(page);
        await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
        await advance(page, REVEAL_HOLD_MS);

        await page.getByLabel('Your name (optional)').fill(name);
        await expect(page.getByTestId('owner')).toHaveText(`${name}'s ex`);
        await page.getByLabel('Your name (optional)').blur();
        await page.getByRole('button', { name: 'Start' }).click();
        await playUntil(page, 'result-win', 'best');
        await page.getByRole('button', { name: 'new red flags, same you' }).click();
        await pickFlags(page);
        await playUntil(page, 'result-win', 'best');
        await advance(page, 1000);

        const needles = [name, encodeURIComponent(name), name.replace(' ', '+'), 'zorblax'];
        for (const request of sent) {
            for (const needle of needles) expect(request.toLowerCase(), request).not.toContain(needle.toLowerCase());
        }
        expect(sent.length).toBeGreaterThan(0);
        expect(page.url().toLowerCase()).not.toContain('zorblax');
        expect(await context.cookies()).toEqual([]);
        expect(
            await page.evaluate(() => ({
                cookie: document.cookie,
                local: localStorage.length,
                session: sessionStorage.length,
            })),
        ).toEqual({ cookie: '', local: 0, session: 0 });

        // A reload forgets it: the name lives in this page load only.
        await openGame(page, `/m/${SEED_KEY}`);
        await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
        await advance(page, REVEAL_HOLD_MS);
        await expect(page.getByLabel('Your name (optional)')).toHaveValue('');
        await expect(page.getByTestId('owner')).toHaveCount(0);
    });
});
