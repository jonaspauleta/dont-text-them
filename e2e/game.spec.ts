import { readFileSync } from 'node:fs';

import { expect, type Page, test } from '@playwright/test';

import { advance, openGame, pickFlags, playUntil, SEED_KEY, sessionState } from './play.ts';

const PREMISE = 'Your ex is a pixel monster. Beat it before you text it.';
const copy = JSON.parse(readFileSync('resources/data/copy.json', 'utf8'));

const storage = (page: Page) =>
    page.evaluate(async () => ({
        cookie: document.cookie,
        localStorage: localStorage.length,
        sessionStorage: sessionStorage.length,
        indexedDB: (await indexedDB.databases()).length,
    }));

test('the game page shows the premise and stores nothing', async ({ page, context }) => {
    await page.goto('/');

    // The server fallback carries the same line, so only the mounted page proves the frontend loaded.
    await expect(page.locator('#app').getByText(PREMISE)).toBeVisible();
    await expect(page.locator('#premise')).toHaveCount(0);

    expect(await storage(page)).toEqual({ cookie: '', localStorage: 0, sessionStorage: 0, indexedDB: 0 });
    expect(await context.cookies()).toEqual([]);
});

test('three taps from a cold load reach the reveal', async ({ page }) => {
    await page.goto('/');
    const chips = page.getByLabel('Controls').locator('button.chip');
    await expect(chips).toHaveCount(24);

    await chips.nth(7).click();
    await chips.nth(8).click();
    await expect(page).toHaveURL('/');
    await chips.nth(20).click();

    await expect(page).toHaveURL(/\/m\/[a-z0-9-]+\.[a-z0-9-]+\.[a-z0-9-]+$/);
    await expect(page.getByTestId('monster-name')).toContainText(/^THE .+, Lv\. \d+$/);
});

test('the same address shows the same monster after a reload', async ({ page }) => {
    await page.goto(`/m/${SEED_KEY}`);
    const name = await page.getByTestId('monster-name').textContent();
    expect(name).toMatch(/^THE /);

    await page.reload();
    await expect(page.getByTestId('monster-name')).toHaveText(name!);
    await expect(page).toHaveURL(`/m/${SEED_KEY}`);
});

test('an address that names no monster shows the picker and a line about it', async ({ page }) => {
    await page.goto('/m/not-a-monster');

    await expect(page.getByLabel('Controls').locator('button.chip')).toHaveCount(24);
    const line = await page.getByRole('status').filter({ hasText: /\S/ }).first().textContent();
    expect(copy.system.notFound).toContain(line);

    await pickFlags(page);
    await expect(page).toHaveURL(`/m/${SEED_KEY}`);
    await expect(page.getByRole('status').filter({ hasText: line! })).toHaveCount(0);
});

test('the stage takes the top 60% and the panel the bottom 40%', async ({ page, viewport }) => {
    await page.goto('/');
    const stage = (await page.getByLabel('Stage').boundingBox())!;
    const panel = (await page.getByLabel('Controls').boundingBox())!;

    expect(stage.height).toBeCloseTo(viewport!.height * 0.6, 0);
    expect(panel.y + panel.height).toBeCloseTo(viewport!.height, 0);
    expect(panel.height).toBeCloseTo(viewport!.height * 0.4, 0);
    for (const chip of await page.locator('button.chip').all()) {
        expect((await chip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
});

test('the page does not scroll sideways at 200% zoom', async ({ page }) => {
    await page.setViewportSize({ width: 195, height: 422 });
    await openGame(page);
    await pickFlags(page);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
});

test('the test hooks are not there without ?test=1', async ({ page }) => {
    const requested: string[] = [];
    page.on('request', (request) => requested.push(request.url()));
    await page.goto('/');
    await expect(page.getByLabel('Controls').locator('button.chip')).toHaveCount(24);

    expect(await page.evaluate(() => window.__game)).toBeUndefined();
    expect(requested.filter((url) => url.includes('test-hooks'))).toEqual([]);
});

test('a scripted session wins, and the countdown asks for the phone to be put down', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'countdown', 'best');

    await expect(page.getByRole('button', { name: 'Put the phone down' })).toBeVisible();
    await expect(page.getByRole('timer')).toHaveAccessibleName('5 seconds left');
    await playUntil(page, 'result-win', 'best');

    await expect(page.getByRole('heading', { name: 'You did not text them' })).toBeVisible();
    await expect(page.getByRole('img', { name: /share card/i })).toHaveAttribute('src', `/card/${SEED_KEY}/win.png`);
    expect((await sessionState(page)).flagsRemaining).toEqual([]);
});

test('a scripted session loses, and says nothing was sent', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'lose-reveal', 'worst');
    await expect(page.getByRole('status').filter({ hasText: 'Nothing was sent' })).toBeVisible();

    await playUntil(page, 'result-lose', 'worst');
    await expect(page.getByRole('heading', { name: 'Nothing was sent' })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Nothing was sent' })).toBeVisible();
});

test('the countdown starts over on a touch and finishes after 5 seconds', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'countdown', 'best');

    await advance(page, 3000);
    expect((await sessionState(page)).countdownMs).toBe(2000);
    await page.touchscreen.tap(200, 300);
    expect((await sessionState(page)).countdownMs).toBe(5000);
    expect(copy.countdown.reset).toContain(await page.locator('[role=timer] + p').textContent());

    await advance(page, 4900);
    expect((await sessionState(page)).phase).toBe('countdown');
    await advance(page, 100);
    expect((await sessionState(page)).phase).toBe('quote');
});

test('a full session leaves no cookie and no stored data, and replay returns to the picker', async ({
    page,
    context,
}) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'result-win', 'best');
    expect(await storage(page)).toEqual({ cookie: '', localStorage: 0, sessionStorage: 0, indexedDB: 0 });
    expect(await context.cookies()).toEqual([]);

    await page.getByRole('button', { name: 'New red flags, same you' }).click();
    await expect(page.getByLabel('Controls').locator('button.chip')).toHaveCount(24);
    await expect(page).toHaveURL('/?test=1');
    expect((await sessionState(page)).phase).toBe('picking');
});

test('the whole session plays with every request blocked after the page has loaded', async ({ page, context }) => {
    const fightChunk = page.waitForResponse((response) => response.url().includes('FightScreen'));
    await openGame(page);
    await fightChunk;
    await context.route('**/*', (route) => route.abort());
    const failures: string[] = [];
    page.on('pageerror', (error) => failures.push(error.message));

    await pickFlags(page);
    await playUntil(page, 'result-win', 'best');

    await expect(page.getByRole('button', { name: 'New red flags, same you' })).toBeVisible();
    expect(failures).toEqual([]);
});

test('nothing covers the bottom 40% of the screen in a fight', async ({ page, viewport }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');
    await expect(page.getByLabel('Controls').locator('button.chip')).toHaveCount(5);

    const covered = await page.evaluate((height) => {
        const controls = document.querySelector('[aria-label=Controls]')!;
        const top = height * 0.6 + 4;
        const strays: string[] = [];
        for (let y = top; y < height; y += 24) {
            for (let x = 4; x < window.innerWidth; x += 24) {
                const hit = document.elementFromPoint(x, y);
                if (hit !== null && !controls.contains(hit)) strays.push(`${x},${y}`);
            }
        }

        return strays;
    }, viewport!.height);
    expect(covered).toEqual([]);
});
