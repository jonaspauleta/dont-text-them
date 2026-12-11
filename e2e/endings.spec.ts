import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import { COUNTDOWN_MS } from '../resources/js/game/session.ts';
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
    FLAG_LABELS,
    landLastPart,
    openGame,
    pickFlags,
    playUntil,
    playUntilState,
    SEED_KEY,
    sessionState,
    stageImage,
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

        // The beat of silence: nothing moves, nothing is said, and no effect is left on the stage.
        await advance(page, TWIST_SILENCE_MS - 1);
        expect(await stageImage(page)).toBe(down);
        await expect(stage.getByText(copy.twist[0])).toHaveCount(0);
        await expect(page.locator('[data-effect]:not([data-effect=particles])')).toHaveCount(0);
        expect((await page.evaluate(() => window.__game!.stats)).particles).toBe(0);

        // Then the lines, one after another, and the visitor's own monster takes the ex's place.
        await advance(page, 1);
        await expect(stage.getByText(copy.twist[0])).toBeVisible();
        await expect(stage.getByText(copy.twist[1])).toHaveCount(0);
        await advance(page, TWIST_LINE_MS);
        await expect(stage.getByText(copy.twist[1])).toBeVisible();
        expect(await stageImage(page)).not.toBe(down);

        await advance(page, TWIST_MS);
        for (const line of copy.twist) await expect(stage.getByText(line)).toBeVisible();
        await expect(page.getByRole('button', { name: 'Face it' })).toBeVisible();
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
        const images: string[] = [];
        for (const round of [1, 2, 3]) {
            await playUntilState(
                page,
                (state) => state.phase === 'self-round' && state.round === round,
                'best',
                `round ${round}`,
            );
            // Rounds begin together with the same pose in every round: the clock stands still between them.
            expect((await sessionState(page)).flagsRemaining).toHaveLength(4 - round);
            await expect(
                page.getByLabel('Stage').getByText(copy.selfNames[round * 2 - 1], { exact: true }),
            ).toBeVisible();
            images.push(await stageImage(page));
        }

        // Each round's monster has fewer parts than the one before, so no two rounds look alike.
        expect(new Set(images).size).toBe(3);
    });
});

test.describe('the countdown, the quote and the undercut', () => {
    test('the quote appears only after 5 untouched seconds', async ({ page }) => {
        await openGame(page);
        await pickFlags(page);
        await playUntil(page, 'countdown', 'best');

        await advance(page, COUNTDOWN_MS - 1);
        expect((await sessionState(page)).phase).toBe('countdown');
        await page.touchscreen.tap(200, 300);
        await advance(page, COUNTDOWN_MS - 1);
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

        await expect(screen).toHaveCSS('background-color', 'rgb(0, 0, 0)');
        const anything = screen.locator('p, blockquote, button, img');
        await expect(anything.filter({ visible: true })).toHaveCount(0);
        await advance(page, QUOTE_BEAT_MS - 1);
        await expect(anything.filter({ visible: true })).toHaveCount(0);

        await advance(page, 1);
        await expect(screen.getByText(owner.text)).toBeVisible();
        await expect(screen.getByText(owner.attribution)).toBeVisible();
        await expect(screen.getByText(copy.undercut[0])).toBeHidden();
        const quoteTop = (await screen.getByText(owner.text).boundingBox())!.y;

        await advance(page, UNDERCUT_DELAY_MS - 1);
        await expect(screen.getByText(copy.undercut[0])).toBeHidden();
        await advance(page, 1);
        await expect(screen.getByText(copy.undercut[0])).toBeVisible();
        // The quote did not move when the undercut came, and nothing else is on the screen: no button, no card.
        expect((await screen.getByText(owner.text).boundingBox())!.y).toBe(quoteTop);
        await expect(screen.locator('button, img')).toHaveCount(0);
    });

    test('the owner quote comes on the first play of a page load, and another on the next', async ({ page }) => {
        await openGame(page);
        await pickFlags(page);
        await playUntil(page, 'quote', 'best');
        await advance(page, QUOTE_BEAT_MS);
        await expect(page.getByText(owner.text)).toBeVisible();

        await playUntil(page, 'result-win', 'best');
        await page.getByRole('button', { name: 'New red flags, same you' }).click();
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
        await expect(page.getByRole('img', { name: /share card/i })).toHaveAttribute(
            'src',
            `/card/${SEED_KEY}/win.png?t=${seconds}`,
        );
        await expect(page.getByRole('button', { name: 'New red flags, same you' })).toBeVisible();
        await expect(page.getByRole('button', { name: "Build your friend's ex" })).toBeVisible();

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
        await expect(
            footer.getByRole('link', { name: 'If tonight is actually rough, talk to a person.' }),
        ).toHaveAttribute('href', 'https://findahelpline.com');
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
        await expect(page.getByRole('status').filter({ hasText: /sent/i })).toBeVisible();

        await playUntil(page, 'result-lose', 'worst');
        await expect(page.getByRole('img', { name: /, undefeated$/ })).toBeVisible();
        await expect(page.getByRole('status').filter({ hasText: /sent/i })).toBeVisible();
        await expect(page.getByRole('img', { name: /share card/i })).toHaveAttribute(
            'src',
            `/card/${SEED_KEY}/lose.png`,
        );
        const help = page.getByRole('link', { name: 'If tonight is actually rough, talk to a person.' });
        await expect(help).toHaveCount(1);
        await expect(help).toHaveAttribute('href', 'https://findahelpline.com');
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
        await expect(link).toHaveValue(`http://127.0.0.1:8787/m/${SEED_KEY}?from=friend`);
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
        await page.getByRole('button', { name: 'New red flags, same you' }).click();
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
        await page.getByRole('button', { name: 'New red flags, same you' }).click();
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
