import { readFileSync } from 'node:fs';

import { expect, type Locator, type Page, test } from '@playwright/test';

import { LAST_SNAP_MS } from '../resources/js/ui/timing.ts';
import {
    advance,
    animationsDone,
    coveredPoints,
    landLastPart,
    openGame,
    pickFlags,
    playUntil,
    SEED_KEY,
    sessionState,
    stageImage,
} from './play.ts';

const PREMISE = 'Your ex is a pixel monster. Beat it before you text it.';
const copy = JSON.parse(readFileSync('resources/data/copy.json', 'utf8'));

const storage = (page: Page) =>
    page.evaluate(async () => ({
        cookie: document.cookie,
        localStorage: localStorage.length,
        sessionStorage: sessionStorage.length,
        indexedDB: (await indexedDB.databases()).length,
    }));

/** The values of the Set-Cookie headers among a response's headers. */
const setCookies = (headers: { name: string; value: string }[]) =>
    headers.filter(({ name }) => name.toLowerCase() === 'set-cookie').map(({ value }) => value);

test('the game page shows the premise and stores nothing', async ({ page, context }) => {
    await page.goto('/');

    // The server fallback carries the same line, so only the mounted page proves the frontend loaded.
    await expect(page.locator('#app').getByText(PREMISE)).toBeVisible();
    await expect(page.locator('#premise')).toHaveCount(0);

    expect(await storage(page)).toEqual({ cookie: '', localStorage: 0, sessionStorage: 0, indexedDB: 0 });
    expect(await context.cookies()).toEqual([]);
});

test('an address that asks for the test hooks plays like any other when the server has not turned them on', async ({
    page,
}) => {
    // The release binary here runs with TEST_HOOKS=true, as playwright.config.ts starts it: this page is served as the public one is.
    await page.route(/\/\?test=1/, async (route) => {
        const response = await route.fetch();
        await route.fulfill({
            response,
            body: (await response.text()).replace('"test_hooks":true', '"test_hooks":false'),
        });
    });
    await page.goto('/?test=1#debug');
    await pickFlags(page);

    // The clock is the real one: the last part lands and the reveal comes without a test moving anything.
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
    expect(await page.evaluate(() => window.__game)).toBeUndefined();
    await expect(page.getByLabel('Debug')).toHaveCount(0);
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
    await expect(page.getByRole('img', { name: /story image/i })).toHaveAttribute(
        'src',
        new RegExp(`^/story/${SEED_KEY}/win\\.png\\?t=\\d+$`),
    );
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

test('the countdown gives the full 5 seconds after a touch between two ticks', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'countdown', 'best');

    await advance(page, 3050);
    await page.touchscreen.tap(200, 300);
    await advance(page, 4999);
    expect((await sessionState(page)).phase).toBe('countdown');
    await advance(page, 1);
    expect((await sessionState(page)).phase).toBe('quote');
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

test('a full session, its story image and a replay leave no cookie and no stored data', async ({ page, context }) => {
    // The jar at the end cannot show a cookie that was refused or deleted, so every response is asked for its header.
    const cookieHeaders: Promise<string[]>[] = [];
    context.on('response', (response) => cookieHeaders.push(response.headersArray().then(setCookies)));
    const story = page.waitForResponse((response) => new URL(response.url()).pathname.startsWith('/story/'));
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'result-win', 'best');
    expect((await story).ok()).toBe(true);

    await page.getByRole('button', { name: 'new red flags, same you' }).click();
    await expect(page.getByLabel('Controls').locator('button.chip')).toHaveCount(24);
    await expect(page).toHaveURL('/?test=1');
    expect((await sessionState(page)).phase).toBe('picking');
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');

    expect(await storage(page)).toEqual({ cookie: '', localStorage: 0, sessionStorage: 0, indexedDB: 0 });
    expect(await context.cookies()).toEqual([]);
    expect(cookieHeaders.length).toBeGreaterThan(5);
    expect((await Promise.all(cookieHeaders)).flat()).toEqual([]);
});

test('the whole session plays with every request blocked from the moment the flags can be tapped', async ({
    page,
    context,
}) => {
    const fetched: string[] = [];
    page.on('response', (response) => fetched.push(response.url()));
    await page.goto('/?test=1');
    await page.waitForFunction(() => window.__game !== undefined);
    // The picker takes taps once the fight's code is here, so the first tap that works is the moment to cut the network.
    await expect(page.getByLabel('Controls').locator('button.chip').first()).toBeEnabled();
    expect(fetched.some((url) => url.includes('FightGame'))).toBe(true);
    await context.route('**/*', (route) => route.abort());
    const failures: string[] = [];
    page.on('pageerror', (error) => failures.push(error.message));

    await pickFlags(page);
    await playUntil(page, 'result-win', 'best');

    await expect(page.getByRole('button', { name: 'new red flags, same you' })).toBeVisible();
    // The story image cannot come, and the ending carries on without it.
    await expect(page.getByRole('img', { name: /story image/i })).toHaveCount(0);
    expect(failures).toEqual([]);
});

test('the flags cannot be tapped until the fight has downloaded', async ({ page }) => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/FightGame*', async (route) => {
        await held;
        await route.continue();
    });
    await page.goto('/');
    const chips = page.getByLabel('Controls').locator('button.chip');

    await expect(chips).toHaveCount(24);
    await expect(chips.first()).toBeDisabled();
    release();
    await expect(chips.first()).toBeEnabled();
});

test('a fight that fails to download says so, and plays on after another try, in a fresh page', async ({ page }) => {
    await page.route('**/FightGame*', (route) => route.abort());
    await page.goto('/');

    const line = await page.getByRole('alert').textContent();
    expect(copy.system.offline).toContain(line);
    await page.unroute('**/FightGame*');
    // A failed import can stay failed for the document that asked for it, so the try is a reload of this address.
    await page.evaluate(() => Object.assign(window, { oldDocument: true }));
    await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Try again' }).click()]);
    expect(await page.evaluate(() => 'oldDocument' in window)).toBe(false);
    await pickFlags(page);

    await expect(page.getByTestId('monster-name')).toContainText(/^THE /);
    await expect(page.getByRole('alert')).toHaveCount(0);
});

/** The colours on the stage's canvas, as one string per distinct pixel colour. */
const stageColours = (page: Page) =>
    page.evaluate(
        () =>
            new Promise<string[]>((resolve) =>
                // Two frames on, so the canvas has been drawn since the clock last moved.
                requestAnimationFrame(() =>
                    requestAnimationFrame(() => {
                        const canvas = document.querySelector('[aria-label=Stage] canvas') as HTMLCanvasElement;
                        const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
                        const colours = new Set<string>();
                        for (let i = 0; i < data.length; i += 4)
                            colours.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
                        resolve([...colours]);
                    }),
                ),
            ),
    );

test('the stage goes dark for the 700 ms hold and the monster comes back after it', async ({ page }) => {
    await openGame(page, `/m/${SEED_KEY}`);
    await page.waitForFunction(() => window.__game!.state.phase === 'reveal');

    await advance(page, 699);
    expect(await stageColours(page)).toHaveLength(1);

    await advance(page, 1);
    expect((await stageColours(page)).length).toBeGreaterThan(8);
});

test('the reveal shows the canonical monster, wherever the picks put its parts', async ({ page }) => {
    // The same three flags, picked in the reverse of their sorted order, so the picker's slots are not the monster's.
    await openGame(page);
    await page.evaluate(() => {
        for (const flagId of ['situationship', 'love-bombing', 'hot-and-cold'])
            window.__game!.dispatch({ type: 'pick', flagId });
    });
    await landLastPart(page);
    await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
    await advance(page, 700);
    await expect(page.getByTestId('monster-name')).toBeVisible();
    const picked = await stageImage(page);

    await openGame(page, `/m/${SEED_KEY}`);
    await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
    // The first monster has stood through the last part's beat as well, and its idle bob depends on the clock.
    await advance(page, LAST_SNAP_MS + 700);
    await expect(page.getByTestId('monster-name')).toBeVisible();

    expect(picked).toBe(await stageImage(page));
});

test('the third part stays on the lit stage for a beat before the stage goes dark', async ({ page }) => {
    await openGame(page);
    await page.evaluate(() => {
        for (const flagId of ['situationship', 'love-bombing', 'hot-and-cold'])
            window.__game!.dispatch({ type: 'pick', flagId });
    });
    await page.waitForFunction(() => window.__game!.state.picked.length === 3);

    expect((await stageColours(page)).length).toBeGreaterThan(8);
    await advance(page, LAST_SNAP_MS - 1);
    expect((await sessionState(page)).phase).toBe('picking');
    expect((await stageColours(page)).length).toBeGreaterThan(8);

    await advance(page, 1);
    await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
    expect(await stageColours(page)).toHaveLength(1);
});

test('the reveal holds 700 ms before the name card and the Start button', async ({ page }) => {
    await openGame(page, `/m/${SEED_KEY}`);
    await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
    const start = page.getByLabel('Controls').getByRole('button', { name: 'Start' });

    await advance(page, 699);
    await expect(page.getByTestId('monster-name')).toHaveCount(0);
    await expect(start).toHaveCount(0);

    await advance(page, 1);
    await expect(page.getByTestId('monster-name')).toBeVisible();
    await expect(start).toBeVisible();
    await advance(page, 3800);
    expect((await sessionState(page)).phase).toBe('ex-fight');
});

test('the picker keeps waiting while someone moves between the flags with the keyboard', async ({ page }) => {
    await openGame(page);
    // The wait starts when the flags can be tapped, so the clock moves only from then.
    await expect(page.getByLabel('Controls').locator('button.chip').first()).toBeEnabled();
    await advance(page, 5000);
    await page.keyboard.press('Tab');
    await advance(page, 5000);
    expect((await sessionState(page)).phase).toBe('picking');

    await advance(page, 1000);
    await landLastPart(page);
    await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
});

test('picks dispatched through the hooks in one go all count', async ({ page }) => {
    await openGame(page);
    await page.evaluate(() => window.__game!.dispatch({ type: 'pick', flagId: 'hot-and-cold' }));
    await page.waitForFunction(() => window.__game!.state.picked.length === 1);
    expect((await sessionState(page)).chaosLevel).toBe(1);

    await page.evaluate(() => {
        for (const flagId of ['love-bombing', 'situationship']) window.__game!.dispatch({ type: 'pick', flagId });
    });
    await landLastPart(page);
    await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
    expect((await sessionState(page)).seedKey).toBe(SEED_KEY);
});

test('a fourth pick dispatched with the third does not strand the session', async ({ page }) => {
    await openGame(page);
    await page.evaluate(() => {
        for (const flagId of ['love-bombing', 'situationship', 'hot-and-cold', 'never-happened'])
            window.__game!.dispatch({ type: 'pick', flagId });
    });

    await landLastPart(page);
    await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
    expect((await sessionState(page)).seedKey).toBe(SEED_KEY);
});

test('a slow download does not pick the flags for someone who could not tap them', async ({ page }) => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/FightGame*', async (route) => {
        await held;
        await route.continue();
    });
    await openGame(page);
    await advance(page, 10000);
    release();
    const chips = page.getByLabel('Controls').locator('button.chip');
    await expect(chips.first()).toBeEnabled();

    expect(await sessionState(page)).toMatchObject({ phase: 'picking', picked: [] });
    await expect(page).toHaveURL('/?test=1');
    // The wait starts when the first tap is possible.
    await advance(page, 5999);
    expect((await sessionState(page)).phase).toBe('picking');
    await advance(page, 1);
    await landLastPart(page);
    await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
});

test('replaying the same three flags in the same order gives the last part its beat again', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'result-lose', 'worst');
    await page.getByRole('button', { name: 'new red flags, same you' }).click();
    await expect(page.getByLabel('Controls').locator('button.chip')).toHaveCount(24);

    await pickFlags(page);
    await advance(page, LAST_SNAP_MS - 1);
    expect((await sessionState(page)).phase).toBe('picking');
    await advance(page, 1);
    await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
});

test('playing again after an unknown address does not bring its warning back', async ({ page }) => {
    await openGame(page, '/m/not-a-monster');
    await expect(page.getByRole('status').filter({ hasText: /^404/ })).toHaveCount(1);
    await pickFlags(page);
    await playUntil(page, 'result-win', 'best');
    await page.getByRole('button', { name: 'new red flags, same you' }).click();

    await expect(page.getByLabel('Controls').locator('button.chip')).toHaveCount(24);
    await expect(page.getByRole('status').filter({ hasText: /^404/ })).toHaveCount(0);
});

// Where on REJECT ALL the thumb lands, as shares of its width and height: its edges as well as its middle.
const TOUCHES = [
    [0.5, 0.5],
    [0, 0],
    [1, 1],
    [1, 0],
    [0, 1],
    [0.5, 0],
    [0.5, 1],
] as const;

/**
 * Taps REJECT ALL seven times on a small screen, on its middle, corners and edges. Before each tap `reach` does what the
 * visitor does to see the button; the button must then stand whole in the part of the banner that shows. After each
 * escape, with nothing scrolled, it must still stand there, and the place the thumb tapped must be off it.
 */
async function catchTheBanner(page: Page, reach: (banner: Locator, taps: number) => Promise<void>) {
    const width = page.viewportSize()!.width;
    const banner = page.getByRole('region', { name: 'Cookie banner' });
    const reject = banner.getByRole('button', { name: 'Reject all' });
    const shown = () =>
        banner.evaluate((element) => {
            const { top } = element.getBoundingClientRect();

            return { top: top + element.clientTop, bottom: top + element.clientTop + element.clientHeight };
        });
    for (let taps = 1; taps <= 7; taps++) {
        await reach(banner, taps);
        const box = (await reject.boundingBox())!;
        const before = await shown();
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        expect(box.y, `tap ${taps}`).toBeGreaterThanOrEqual(before.top - 0.5);
        expect(box.y + box.height, `tap ${taps}`).toBeLessThanOrEqual(before.bottom + 0.5);

        const [across, down] = TOUCHES[taps - 1]!;
        // A pixel inside the edge, so the tap is on the button and not beside it.
        const thumb = { x: box.x + 1 + across * (box.width - 2), y: box.y + 1 + down * (box.height - 2) };
        await page.touchscreen.tap(thumb.x, thumb.y);
        expect((await sessionState(page)).cookieBoss.taps).toBe(taps);
        if (taps === 7) break;

        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        const moved = (await reject.boundingBox())!;
        const after = await shown();
        const where = `tap ${taps}: ${JSON.stringify({ box, thumb, moved, after })}`;
        expect(moved.y, where).toBeGreaterThanOrEqual(after.top - 0.5);
        expect(moved.y + moved.height, where).toBeLessThanOrEqual(after.bottom + 0.5);
        const onIt =
            thumb.x >= moved.x &&
            thumb.x <= moved.x + moved.width &&
            thumb.y >= moved.y &&
            thumb.y <= moved.y + moved.height;
        expect(onIt, `${where}: the thumb is still on the button`).toBe(false);
    }
    expect((await sessionState(page)).phase).toBe('ex-fight');
}

const bringTheBanner = async (page: Page, width: number, height: number) => {
    await page.setViewportSize({ width, height });
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'cookie-boss', 'best');
    const banner = page.getByRole('region', { name: 'Cookie banner' });
    await expect(banner).toHaveCSS('overflow-y', 'auto');
    await animationsDone(banner);

    return banner;
};

// 320 by 568 CSS pixels at 200% leaves a viewport of 160 by 284; a 280 px wide phone at 200% leaves 140 across.
for (const [width, height] of [
    [160, 284],
    [140, 400],
] as const) {
    test(`the cookie banner can be beaten at ${width} by ${height}, however far it is scrolled`, async ({ page }) => {
        await bringTheBanner(page, width, height);
        // However far the visitor has scrolled the banner back, the button stands whole in the part of it that shows.
        await catchTheBanner(page, (banner, taps) =>
            banner.evaluate((element, top) => element.scrollTo(0, top), taps % 2 === 0 ? 0 : 12),
        );
    });
}

test('on a screen too short for the button and a line at once, the banner can still be read and beaten', async ({
    page,
}) => {
    const banner = await bringTheBanner(page, 160, 240);
    // Scrolled to, the entrance line and the list of choices are not hidden behind the room the button runs in.
    for (const part of [banner.locator('p[aria-live]'), banner.getByRole('list', { name: 'Choices, all on' })]) {
        const hidden = await part.evaluate((element) => {
            element.scrollIntoView({ block: 'nearest' });
            const { left, right, top, bottom } = element.getBoundingClientRect();
            const shown = element.closest('section')!.getBoundingClientRect();
            const middle = {
                x: (left + right) / 2,
                y: (Math.max(top, shown.top) + Math.min(bottom, shown.bottom)) / 2,
            };

            return !element.contains(document.elementFromPoint(middle.x, middle.y));
        });
        expect(hidden).toBe(false);
    }
    await catchTheBanner(page, async (banner) => {
        await banner.getByRole('button', { name: 'Reject all' }).scrollIntoViewIfNeeded();
    });
});

test('nothing covers the bottom 40% of the screen in a fight', async ({ page, viewport }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');
    await expect(page.getByLabel('Controls').locator('button.chip')).toHaveCount(5);

    expect(await coveredPoints(page, viewport!.height)).toEqual([]);
});

test('BLOCK looks switched off, can be pressed, and says it is not ready without spending the turn', async ({
    page,
}) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');
    const block = page.getByRole('button', { name: 'BLOCK', exact: true });
    const before = (await sessionState(page)).fight!;

    await expect(block).toBeEnabled();
    await expect(block).not.toHaveAttribute('aria-disabled');
    await expect(block).toHaveCSS('background-color', 'rgb(216, 210, 196)');
    await block.click();

    await expect(page.getByLabel('Log').getByRole('listitem').last()).toHaveText("You're not ready.");
    const after = await sessionState(page);
    expect(after).toMatchObject({ phase: 'ex-fight', waitingFor: 'player' });
    expect(after.fight!.turn).toBe(before.turn);
});
