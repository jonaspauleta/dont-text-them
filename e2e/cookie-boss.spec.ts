import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import { COOKIE_TAPS } from '../resources/js/game/session.ts';
import { DEFEAT_BEAT_MS } from '../resources/js/ui/timing.ts';
import {
    advance,
    animationsDone,
    coveredPoints,
    openGame,
    pickFlags,
    playUntil,
    SEED_KEY,
    sessionState,
} from './play.ts';

const copy = JSON.parse(readFileSync('resources/data/copy.json', 'utf8'));

const NO_COOKIES = 'This banner sets zero cookies. It just likes the drama.';

test('the banner slides over the stage with its health bar, an entrance line and every choice switched on', async ({
    page,
    viewport,
}) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'cookie-boss', 'best');

    const banner = page.getByRole('region', { name: 'Cookie banner' });
    await expect(banner).toBeVisible();
    await expect(banner.getByRole('progressbar', { name: 'Banner' })).toHaveAttribute('aria-valuenow', '7');
    expect(copy.cookieBoss.entrance).toContain(await banner.locator('p').textContent());

    const choices = banner.getByRole('list', { name: 'Choices, all on' });
    await expect(choices.getByRole('listitem')).toHaveCount(copy.cookieBoss.toggles.length);
    for (const toggle of copy.cookieBoss.toggles)
        await expect(choices.getByText(toggle, { exact: true })).toHaveCount(1);
    await expect(choices.getByText('ON', { exact: true })).toHaveCount(copy.cookieBoss.toggles.length);
    // It is a list to scroll, not one to read at a glance.
    expect(await choices.evaluate((list) => list.scrollHeight > list.clientHeight)).toBe(true);

    // It stays over the stage: the panel below it is never covered.
    await animationsDone(banner);
    expect(await coveredPoints(page, viewport!.height)).toEqual([]);
});

test('the ex waits in the corner, below the banner, the whole time', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'cookie-boss', 'best');
    const banner = page.getByRole('region', { name: 'Cookie banner' });
    await animationsDone(banner);

    const stage = (await page.getByLabel('Stage').boundingBox())!;
    const box = (await banner.boundingBox())!;
    // The ex stands on the left of the lower half of the stage: the banner ends above it.
    expect(box.y + box.height).toBeLessThanOrEqual(stage.y + stage.height * 0.58);
    const underBanner = await page.evaluate(
        ({ x, y }) =>
            document.elementFromPoint(x, y)?.closest('#cookie-banner, [aria-labelledby=cookie-banner]') != null,
        { x: stage.x + stage.width * 0.15, y: stage.y + stage.height * 0.7 },
    );
    expect(underBanner).toBe(false);
});

test('REJECT ALL runs from the thumb inside the stage and is caught on the seventh tap', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'cookie-boss', 'best');
    const banner = page.getByRole('region', { name: 'Cookie banner' });
    const reject = banner.getByRole('button', { name: 'Reject all' });
    const stage = (await page.getByLabel('Stage').boundingBox())!;
    await animationsDone(banner);

    const log = page.getByLabel('Log');
    const stood: string[] = [];
    for (let tap = 1; tap <= COOKIE_TAPS; tap++) {
        const box = (await reject.boundingBox())!;
        // The whole button is on the stage, and the banner has not covered the panel.
        expect(box.x).toBeGreaterThanOrEqual(stage.x);
        expect(box.x + box.width).toBeLessThanOrEqual(stage.x + stage.width);
        expect(box.y).toBeGreaterThanOrEqual(stage.y);
        expect(box.y + box.height).toBeLessThanOrEqual(stage.y + stage.height);
        stood.push(`${Math.round(box.x)},${Math.round(box.y)}`);

        const thumb = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        await page.touchscreen.tap(thumb.x, thumb.y);
        expect((await sessionState(page)).cookieBoss.taps).toBe(tap);
        if (tap === COOKIE_TAPS) break;

        const after = (await reject.boundingBox())!;
        expect(Math.hypot(after.x + after.width / 2 - thumb.x, after.y + after.height / 2 - thumb.y)).toBeGreaterThan(
            40,
        );
        // Each escape has a line of its own, and the banner answers it with an attack: the log has both, as well as the banner.
        const [rejected, attacked] = await log.getByRole('listitem').allTextContents();
        expect(copy.cookieBoss.reject).toContain(rejected);
        expect(copy.cookieBoss.attacks).toContain(attacked);
        expect(await banner.locator('p').textContent()).toBe(rejected);
        await expect(banner.getByRole('progressbar', { name: 'Banner' })).toHaveAttribute(
            'aria-valuenow',
            String(COOKIE_TAPS - tap),
        );
    }

    // It never ran to the same place twice in a row.
    expect(stood.filter((place, n) => place === stood[n - 1])).toEqual([]);
    expect((await sessionState(page)).phase).toBe('ex-fight');
    await expect(banner).toHaveCount(0);
});

test('the defeat line is read alone, then the true one, and only then does the ex answer', async ({
    page,
    context,
}) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'cookie-boss', 'best');
    await animationsDone(page.getByRole('region', { name: 'Cookie banner' }));

    for (let tap = 0; tap < COOKIE_TAPS; tap++) await page.getByRole('button', { name: 'Reject all' }).click();

    const items = page.getByLabel('Log').getByRole('listitem');
    expect(copy.cookieBoss.defeat).toContain(await items.last().textContent());
    await advance(page, DEFEAT_BEAT_MS - 1);
    expect(copy.cookieBoss.defeat).toContain(await items.last().textContent());

    await advance(page, 1);
    const [older, newest] = await items.allTextContents();
    expect(copy.cookieBoss.defeat).toContain(older);
    expect(newest).toBe(NO_COOKIES);
    // The ex's answer comes when both have had their beat, and not before.
    await advance(page, DEFEAT_BEAT_MS - 1);
    expect((await sessionState(page)).waitingFor).toBe('enemy');
    expect(await items.allTextContents()).toEqual([older, newest]);
    await advance(page, 1);
    expect((await sessionState(page)).waitingFor).toBe('player');
    expect(await context.cookies()).toEqual([]);
    expect(await page.evaluate(() => document.cookie)).toBe('');
});

test('the seed picks the same entrance line for the same monster', async ({ page }) => {
    const entrance = async () => {
        await openGame(page, `/m/${SEED_KEY}`);
        await playUntil(page, 'cookie-boss', 'best');

        return page.getByRole('region', { name: 'Cookie banner' }).locator('p').textContent();
    };

    expect(await entrance()).toBe(await entrance());
});
