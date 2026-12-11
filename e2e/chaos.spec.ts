import { expect, type Page, test } from '@playwright/test';

import type { SessionState } from '../resources/js/game/session.ts';
import { FADE_MS } from '../resources/js/chaos/timing.ts';
import { copy, playerMoves } from '../resources/js/game/data.ts';
import * as play from './play.ts';
import { coveredPoints, openGame, pickFlags, playUntil, SEED_KEY, sessionState } from './play.ts';

declare global {
    interface Window {
        /** Set by a test that keeps every frame slow, until it clears it. */
        __stalled?: boolean;
    }
}

const FIGHTING: readonly SessionState['phase'][] = ['ex-fight', 'cookie-boss', 'self-round'];
const inFightAt = (level: number) => (state: SessionState) =>
    state.chaosLevel === level && FIGHTING.includes(state.phase);

/** Waits for the page to have drawn what the last action asked of it: React renders on its own schedule, two frames on. */
const settle = (page: Page) =>
    page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

const fire = async (page: Page, count: number) => {
    await page.evaluate((hits) => window.__game!.fire(hits), count);
    await settle(page);
};
const advance = async (page: Page, ms: number) => {
    await play.advance(page, ms);
    await settle(page);
};
const playUntilState = async (...args: Parameters<typeof play.playUntilState>) => {
    await play.playUntilState(...args);
    await settle(args[0]);
};
const stats = (page: Page) => page.evaluate(() => window.__game!.stats);
/** The kinds of effect on the stage, each once. */
const kinds = (page: Page) =>
    page.evaluate(() => [
        ...new Set([...document.querySelectorAll('[data-effect]')].map((el) => el.getAttribute('data-effect')!)),
    ]);
const count = (page: Page, kind: string) => page.locator(`[data-effect=${kind}]`).count();

/** Every effect on the stage whose box reaches below the stage's own bottom edge, which is where the panel starts. */
const spilled = (page: Page) =>
    page.evaluate(() => {
        const limit = window.innerHeight * 0.6 + 0.5;

        return [...document.querySelectorAll('[data-effect]')]
            .map((el) => ({ kind: el.getAttribute('data-effect'), bottom: el.getBoundingClientRect().bottom }))
            .filter(({ bottom }) => bottom > limit);
    });

test('no effect reaches the bottom 40% of the screen at any chaos level', async ({ page, viewport }) => {
    await openGame(page);
    await pickFlags(page);
    const seen: Record<number, string[]> = {};

    for (const level of [1, 2, 3, 4, 5]) {
        await playUntilState(page, inFightAt(level), 'best');
        // A few hits at once: enough for a combo, an achievement and, from level 3, a slot spin.
        await fire(page, 6);
        seen[level] = await kinds(page);

        expect(seen[level]!.length, `effects at level ${level}`).toBeGreaterThan(1);
        expect(await spilled(page), `effects below the stage at level ${level}`).toEqual([]);
        expect(await coveredPoints(page, viewport!.height)).toEqual([]);
    }

    expect(seen[1]).toEqual(expect.arrayContaining(['number', 'particles']));
    expect(seen[1]).not.toContain('combo');
    expect(seen[2]).toEqual(expect.arrayContaining(['currency', 'combo', 'banner']));
    expect(seen[2]).not.toContain('slot');
    expect(seen[3]).toEqual(expect.arrayContaining(['second-currency', 'slot']));
    expect(seen[3]).not.toContain('notification');
    expect(seen[4]).toEqual(expect.arrayContaining(['notification', 'ad', 'ticker']));
    expect(seen[5]).toEqual(expect.arrayContaining(['notification', 'ad', 'ticker', 'combo', 'slot']));
});

test('the coins from tapping the flags count in the fight, with the damage dealt', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntilState(page, (state) => state.phase === 'ex-fight' && state.chaosLevel === 2, 'best');
    const { fight } = await sessionState(page);
    const dealt = fight!.enemyMaxHp - fight!.enemyHp;

    expect(dealt).toBeGreaterThan(0);
    await expect(page.locator('[data-effect=currency]')).toHaveText(`${copy.currencies[0]}: ${3 + dealt}`);
});

test('the combo counter is in scientific notation at level 5 and a plain count before it', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntilState(page, inFightAt(2), 'best');
    await fire(page, 12);
    await expect(page.locator('[data-effect=combo] .fx-combo-count')).toHaveText(/^x\d+$/);

    await playUntilState(page, inFightAt(5), 'best');
    await fire(page, 12);
    await expect(page.locator('[data-effect=combo] .fx-combo-count')).toHaveText(/^x\d\.\de\d$/);
});

test('layers fade out as the level falls through the self rounds, and every effect stops at the countdown', async ({
    page,
}) => {
    await openGame(page);
    await pickFlags(page);

    await playUntilState(page, (state) => state.chaosLevel === 5 && state.phase === 'self-round', 'best');
    await fire(page, 6);
    expect(await kinds(page)).toEqual(expect.arrayContaining(['ticker', 'notification', 'ad', 'slot', 'combo']));

    await playUntilState(page, (state) => state.chaosLevel === 3 && state.phase === 'self-round', 'best');
    await advance(page, 600);
    expect(await kinds(page)).toEqual(expect.arrayContaining(['currency', 'second-currency', 'combo']));
    for (const gone of ['ticker', 'notification', 'ad']) expect(await count(page, gone), gone).toBe(0);

    // A slot spin that is still on the stage when its level goes begins to fade at that moment, not when its time is up.
    await playUntilState(
        page,
        (state) => state.chaosLevel === 3 && state.phase === 'self-round' && state.fight!.enemyHp <= 150,
        'best',
    );
    await fire(page, 5);
    await expect(page.locator('[data-effect=slot]')).not.toHaveAttribute('data-leaving');
    await playUntilState(page, (state) => state.chaosLevel === 1 && state.phase === 'self-round', 'best');
    await expect(page.locator('[data-effect=slot]')).toHaveAttribute('data-leaving', 'true');
    await advance(page, FADE_MS);
    expect(await count(page, 'slot')).toBe(0);
    await advance(page, 3000);
    for (const gone of ['combo', 'currency', 'second-currency', 'slot']) expect(await count(page, gone), gone).toBe(0);
    await fire(page, 2);
    expect(await count(page, 'number')).toBeGreaterThan(0);

    await playUntil(page, 'countdown', 'best');
    await advance(page, 600);
    expect(await kinds(page)).toEqual(['particles']);
    expect((await stats(page)).particles).toBe(0);
    await fire(page, 10);
    expect(await kinds(page)).toEqual(['particles']);
});

test('a tap on a flag answers with a coin pop', async ({ page }) => {
    await openGame(page);
    await expect(page.getByLabel('Controls').locator('button.chip').first()).toBeEnabled();
    expect((await stats(page)).particles).toBe(0);

    await page.getByLabel('Controls').locator('button.chip').first().click();

    expect((await stats(page)).particles).toBeGreaterThan(0);
});

/** What the page really shows as a flash: a wash added to the page, and each time the stage's canvas begins to flash. */
interface Flashes {
    dom: number;
    canvas: number;
}
const watchFlashes = (page: Page) =>
    page.evaluate(() => {
        const seen: Flashes = { dom: 0, canvas: 0 };
        Object.assign(window, { seen });
        new MutationObserver((records) => {
            for (const added of records.flatMap((record) => [...record.addedNodes])) {
                if (added instanceof HTMLElement && added.dataset.effect === 'flash') seen.dom++;
            }
        }).observe(document.body, { childList: true, subtree: true });
        new MutationObserver((records) => {
            for (const record of records) if (record.oldValue !== 'true') seen.canvas++;
        }).observe(document.querySelector('canvas[data-flash]')!, {
            attributes: true,
            attributeFilter: ['data-flash'],
            attributeOldValue: true,
        });
    });
const flashesShown = (page: Page) => page.evaluate(() => (window as unknown as { seen: Flashes }).seen);

/** `times` hits, `ms` of the game's time apart. */
const hitEvery = async (page: Page, ms: number, times: number) => {
    for (let hit = 0; hit < times; hit++) {
        if (hit > 0) await advance(page, ms);
        await fire(page, 1);
    }
};

test('fifty effects in one second show at most three flashes, on the canvas and in the page together', async ({
    page,
}) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');
    await watchFlashes(page);

    await hitEvery(page, 20, 50);

    const { dom, canvas } = await flashesShown(page);
    expect((await stats(page)).flashes).toBe(3);
    expect(dom + canvas).toBeGreaterThan(0);
    expect(dom + canvas).toBeLessThanOrEqual(3);

    // A second later the budget is back.
    await advance(page, 1000);
    await hitEvery(page, 20, 50);
    const later = await flashesShown(page);
    expect((await stats(page)).flashes).toBe(3);
    expect(later.dom + later.canvas).toBeLessThanOrEqual(6);
    expect(later.dom + later.canvas).toBeGreaterThan(dom + canvas);
});

test('every flash the governor grants is one flash on the screen', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');
    await watchFlashes(page);

    // Hits 300 ms apart: the first three are granted, the fourth is inside their second, the fifth is not.
    await hitEvery(page, 300, 5);

    expect(await flashesShown(page)).toEqual({ dom: 0, canvas: 4 });
});

test('a level-up wash asks the governor too, so it is refused when the flashes are spent', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');
    const before = (await sessionState(page)).chaosLevel;
    await watchFlashes(page);
    await hitEvery(page, 300, 3);

    // The next blow raises the level in the same second as the three flashes that were granted.
    await playUntilState(page, (state) => state.chaosLevel > before, 'best', 'a higher level');

    expect(await flashesShown(page)).toEqual({ dom: 0, canvas: 3 });
    expect((await stats(page)).flashes).toBe(3);
});

/**
 * Makes every frame take 60 ms until `unstall`, with the clock moving along so no particle outlives the frame that threw
 * it. Resolves once eight frames in a row were that slow, which is when the governor sheds what the game puts up by itself.
 */
const stall = (page: Page) =>
    page.evaluate(
        () =>
            new Promise<void>((started) => {
                let frames = 0;
                const slow = () => {
                    const end = performance.now() + 60;
                    while (performance.now() < end);
                    window.__game!.advance(1000);
                    if (++frames === 8) started();
                    if (window.__stalled) requestAnimationFrame(slow);
                };
                window.__stalled = true;
                requestAnimationFrame(slow);
            }),
    );
const unstall = (page: Page) => page.evaluate(() => (window.__stalled = false));

test('an ambient effect already on screen rests while the frames stall, and goes on when they recover', async ({
    page,
}) => {
    await openGame(page);
    await pickFlags(page);
    await playUntilState(page, inFightAt(4), 'best');
    await advance(page, 5000);
    const crawl = page.locator('[data-effect=ticker] .fx-ticker-crawl');
    await expect(crawl).toHaveCount(1);
    const resting = () =>
        page.evaluate(() => {
            const ticker = document.querySelector('[data-effect=ticker]')!;
            const crawling = ticker.querySelector('.fx-ticker-crawl')!;

            return {
                shed: window.__game!.stats.shed,
                playState: getComputedStyle(crawling).animationPlayState,
                visibility: getComputedStyle(ticker).visibility,
                notices: [...document.querySelectorAll('[data-effect=notification], [data-effect=ad]')].map(
                    (effect) => getComputedStyle(effect).visibility,
                ),
            };
        });
    expect(await resting()).toMatchObject({ shed: false, playState: 'running', visibility: 'visible' });

    await stall(page);
    await expect.poll(resting).toMatchObject({ shed: true, playState: 'paused', visibility: 'hidden' });
    expect((await resting()).notices.every((visibility) => visibility === 'hidden')).toBe(true);

    await unstall(page);
    await expect.poll(resting).toMatchObject({ shed: false, playState: 'running', visibility: 'visible' });
});

test('a ticker the governor refused at its start crawls once the frames recover', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntilState(page, inFightAt(3), 'best');
    await advance(page, 2000);
    await stall(page);

    await playUntilState(page, inFightAt(4), 'best');
    await settle(page);
    expect(await count(page, 'ticker')).toBe(0);

    await unstall(page);
    await settle(page);
    await settle(page);
    await advance(page, 5000);

    await expect(page.locator('[data-effect=ticker] .fx-ticker-crawl')).toHaveCount(1);
});

/** Whether any stylesheet on the page has a rule for the debug panel. */
const hasDebugStyles = (page: Page) =>
    page.evaluate(() =>
        [...document.styleSheets].some((sheet) =>
            [...sheet.cssRules].some((rule) => rule.cssText.includes('fx-debug')),
        ),
    );

test('the debug styles come only with the debug panel', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');
    await fire(page, 2);
    expect(await hasDebugStyles(page)).toBe(false);

    await page.goto('/?test=1#debug');
    await page.waitForFunction(() => window.__game !== undefined);
    await expect(page.getByLabel('Debug')).toBeVisible();
    expect(await hasDebugStyles(page)).toBe(true);
});

test('a debug panel that will not load costs the game nothing', async ({ page }) => {
    const errors: Error[] = [];
    page.on('pageerror', (error) => errors.push(error));
    await page.route(/DebugPanel/, (route) => route.abort());
    await page.goto('/?test=1#debug');
    await page.waitForFunction(() => window.__game !== undefined);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');
    await fire(page, 2);

    await expect(page.getByLabel('Debug')).toHaveCount(0);
    expect(await count(page, 'number')).toBeGreaterThan(0);
    expect(errors).toEqual([]);
});

/** What the page's animations are doing, as the browser computes it. */
const motion = (page: Page) =>
    page.evaluate(() => {
        const animation = (selector: string) => {
            const el = document.querySelector(selector);

            return el === null ? null : getComputedStyle(el).animationName;
        };

        return {
            number: animation('.fx-number'),
            strip: animation('.fx-strip'),
            notice: animation('.fx-notice'),
            crawl: document.querySelector('.fx-ticker-crawl') !== null,
            line: document.querySelector('.fx-ticker-line') !== null,
        };
    });

test('CALM turns the shakes, spins and bursts into fades and keeps the numbers', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntilState(page, inFightAt(4), 'best');
    await fire(page, 6);

    expect(await motion(page)).toEqual({
        number: 'fx-in, fx-rise',
        strip: 'fx-spin',
        notice: 'fx-slide',
        crawl: true,
        line: false,
    });
    expect((await stats(page)).flashes).toBe(3);

    await page.getByRole('button', { name: 'Calm' }).click();
    await expect(page.getByRole('button', { name: 'Calm' })).toHaveAttribute('aria-pressed', 'true');

    expect(await motion(page)).toEqual({ number: 'fx-in', strip: 'none', notice: 'fx-in', crawl: false, line: true });
    const before = await count(page, 'number');
    await advance(page, 1100);
    await fire(page, 4);
    expect(await count(page, 'number')).toBeGreaterThan(0);
    expect(before).toBeGreaterThan(0);
    expect((await stats(page)).flashes).toBe(0);
    expect(await count(page, 'flash')).toBe(0);
});

test('a device that asks for reduced motion starts the game calm', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openGame(page);
    await pickFlags(page);
    await playUntilState(page, inFightAt(3), 'best');
    await fire(page, 6);

    await expect(page.getByRole('button', { name: 'Calm' })).toHaveAttribute('aria-pressed', 'true');
    expect(await motion(page)).toMatchObject({ number: 'fx-in', strip: 'none' });
    expect((await stats(page)).flashes).toBe(0);
    expect(await count(page, 'number')).toBeGreaterThan(0);
});

/** The box the particles cover on their canvas, in canvas pixels, or null when none is in the air. */
const particleBox = (page: Page) =>
    page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-effect=particles]')!;
        const { data, width, height } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
        let box: { left: number; top: number; right: number; bottom: number } | null = null;
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                if (data[(y * width + x) * 4 + 3] === 0) continue;
                box = box
                    ? {
                          left: Math.min(box.left, x),
                          top: Math.min(box.top, y),
                          right: Math.max(box.right, x),
                          bottom: Math.max(box.bottom, y),
                      }
                    : { left: x, top: y, right: x, bottom: y };
            }
        }

        return box;
    });

test('what is already in the air stops where it is, and fades, when CALM comes on', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');
    await fire(page, 2);
    await advance(page, 100);
    const early = await particleBox(page);
    await advance(page, 100);
    const flying = await particleBox(page);
    expect(early).not.toBeNull();
    expect(flying).not.toEqual(early);

    await page.getByRole('button', { name: 'Calm' }).click();
    await advance(page, 100);
    expect(await particleBox(page)).toEqual(flying);
    await advance(page, 100);
    expect(await particleBox(page)).toEqual(flying);
    await advance(page, 400);
    expect(await particleBox(page)).toBeNull();
    expect((await stats(page)).particles).toBe(0);
});

test('the same when the device starts asking for reduced motion in the middle of the game', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');
    await fire(page, 2);
    await advance(page, 200);
    const flying = await particleBox(page);
    expect(flying).not.toBeNull();

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.getByRole('button', { name: 'Calm' })).toHaveAttribute('aria-pressed', 'true');
    await advance(page, 150);
    expect(await particleBox(page)).toEqual(flying);
    await advance(page, 500);
    expect(await particleBox(page)).toBeNull();
});

test('each tap on the cookie banner is answered on the stage', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'cookie-boss', 'best');
    await advance(page, 5000);
    expect(await count(page, 'number')).toBe(0);
    expect((await stats(page)).particles).toBe(0);

    for (let taps = 1; taps <= 3; taps++) {
        await page.getByRole('button', { name: 'Reject all' }).click();
        await settle(page);
        await expect(page.locator('[data-effect=number]', { hasText: '-1' })).toHaveCount(taps);
        expect((await stats(page)).particles).toBeGreaterThan(0);
    }
});

/** An audio context that only counts what is played on it, so a test can hear what the page does. */
async function listenForSound(page: Page, refusals = 0) {
    await page.addInitScript((refused) => {
        const audio = { contexts: 0, voices: 0, cuts: 0, refusals: refused };
        Object.assign(window, { audio });
        const param = () => ({ setValueAtTime() {}, exponentialRampToValueAtTime() {} });
        class Counting {
            currentTime = 0;
            destination = {};
            state = 'suspended';
            constructor() {
                audio.contexts++;
            }
            resume() {
                // A browser that is not yet sure of the visitor's tap says no, and a later tap may say yes.
                if (audio.refusals > 0) return Promise.reject(new Error(`${audio.refusals--} more taps first`));
                // And one that is sure takes a moment, which the tap's own sound has to wait out.
                return new Promise<void>((done) =>
                    setTimeout(() => {
                        this.state = 'running';
                        done();
                    }, 30),
                );
            }
            createGain() {
                return { gain: param(), connect() {} };
            }
            createOscillator() {
                audio.voices++;

                return {
                    type: '',
                    frequency: param(),
                    connect() {},
                    start() {},
                    stop(at: number) {
                        if (at === 0) audio.cuts++;
                    },
                    onended: null,
                };
            }
        }
        Object.assign(window, { AudioContext: Counting });
    }, refusals);

    return () => page.evaluate(() => (window as unknown as { audio: Record<string, number> }).audio);
}

test('sound starts at the first tap, can be muted, and stops at the countdown', async ({ page }) => {
    const heard = await listenForSound(page);
    await openGame(page);
    await expect(page.getByLabel('Controls').locator('button.chip').first()).toBeEnabled();
    expect(await heard()).toMatchObject({ contexts: 0, voices: 0 });

    await page.getByLabel('Controls').locator('button.chip').first().click();
    await expect.poll(async () => (await heard()).voices, { message: 'the first tap is heard' }).toBeGreaterThan(0);
    expect((await heard()).contexts).toBe(1);

    await page.getByLabel('Controls').locator('button.chip').nth(1).click();
    await page.getByLabel('Controls').locator('button.chip').nth(2).click();
    await playUntil(page, 'ex-fight', 'best');
    const mute = page.getByRole('button', { name: 'Mute' });
    await expect(mute).toHaveAttribute('aria-pressed', 'false');
    await mute.click();
    await expect(mute).toHaveAttribute('aria-pressed', 'true');
    const muted = await heard();
    await fire(page, 5);
    expect((await heard()).voices).toBe(muted.voices);

    await mute.click();
    await fire(page, 1);
    const unmuted = await heard();
    expect(unmuted.voices).toBeGreaterThan(muted.voices);

    await playUntil(page, 'countdown', 'best');
    const atCountdown = await heard();
    expect(atCountdown.cuts).toBeGreaterThan(unmuted.cuts);
    await fire(page, 5);
    await advance(page, 1000);
    expect((await heard()).voices).toBe(atCountdown.voices);
});

test('a browser that refuses to start the sound at the first tap gets it at the next', async ({ page }) => {
    const heard = await listenForSound(page, 1);
    const errors: Error[] = [];
    page.on('pageerror', (error) => errors.push(error));
    await openGame(page);
    const chips = page.getByLabel('Controls').locator('button.chip');
    await expect(chips.first()).toBeEnabled();

    await chips.first().click();
    expect(await heard()).toMatchObject({ contexts: 1, voices: 0 });

    await chips.nth(1).click();
    await expect.poll(async () => (await heard()).voices, { message: 'the second tap is heard' }).toBeGreaterThan(0);
    expect((await heard()).contexts).toBe(1);
    expect(errors).toEqual([]);
});

test('the mute and CALM switches stay on the stage, above the panel, on every screen of the game', async ({
    page,
    viewport,
}) => {
    await openGame(page);
    await pickFlags(page);

    const stageBottom = viewport!.height * 0.6;
    for (const phase of ['reveal', 'ex-fight', 'cookie-boss', 'twist', 'countdown'] as const) {
        await playUntil(page, phase, 'best');
        for (const name of ['Mute', 'Calm']) {
            const box = (await page.getByRole('button', { name }).boundingBox())!;
            expect(box.y + box.height, `${name} in ${phase}`).toBeLessThanOrEqual(stageBottom);
            expect(box.height).toBeGreaterThanOrEqual(44);
        }
    }
    expect((await sessionState(page)).phase).toBe('countdown');
});

test('at 200% zoom on a small phone the banner leaves the switches and REJECT ALL all within reach', async ({
    page,
}) => {
    await page.setViewportSize({ width: 160, height: 284 });
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'cookie-boss', 'best');

    // A click only lands if nothing else is on top of the button at the point it presses.
    await page.getByRole('button', { name: 'Mute' }).click();
    await expect(page.getByRole('button', { name: 'Mute' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Calm' }).click();
    await expect(page.getByRole('button', { name: 'Calm' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Reject all' }).click();
    expect((await sessionState(page)).cookieBoss.taps).toBe(1);
});

test('the debug panel loads only for #debug, and keeps up with the game', async ({ page }) => {
    const plain: string[] = [];
    page.on('request', (request) => plain.push(request.url()));
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');
    expect(plain.some((url) => url.includes('Chaos'))).toBe(true);
    expect(plain.filter((url) => url.includes('DebugPanel'))).toEqual([]);
    await expect(page.getByLabel('Debug')).toHaveCount(0);

    const asked: string[] = [];
    page.on('request', (request) => asked.push(request.url()));
    await page.goto('/?test=1#debug');
    await page.waitForFunction(() => window.__game !== undefined);
    const panel = page.getByLabel('Debug');
    await expect(panel).toBeVisible();
    for (const label of ['Frames per second', 'Flashes per second', 'Particles', 'Chaos level']) {
        await expect(panel).toContainText(label);
    }
    expect(asked.some((url) => url.includes('DebugPanel'))).toBe(true);

    await pickFlags(page);
    await expect(page).toHaveURL(/\/m\/[a-z0-9.-]+\?test=1#debug$/);
    await playUntilState(page, inFightAt(1), 'best');
    await expect(panel).toBeVisible();
    await expect(panel.locator('div', { hasText: 'Chaos level' }).locator('dd')).toHaveText('1');
    await fire(page, 3);
    await expect(panel.locator('div', { hasText: 'Flashes per second' }).locator('dd')).toHaveText('3');
});

test('a hit answers within 100 ms of the tap, on the real clock', async ({ page }) => {
    await page.goto(`/m/${SEED_KEY}`);
    await expect(page.getByLabel('Controls').locator('button.chip').first()).toBeEnabled();
    await page.getByRole('button', { name: 'Start' }).click();
    const chips = page.getByLabel('Controls').locator('button.chip');
    await expect(chips).toHaveCount(5);
    const names = await chips.locator('span:first-child').allTextContents();
    const hitting = playerMoves.findIndex((move) => move.power > 0 && names.includes(move.name));
    const chip = chips.filter({ hasText: playerMoves[hitting]!.name }).first();

    await page.evaluate(() => {
        const result: { tapped: number; answered: number | null } = { tapped: 0, answered: null };
        Object.assign(window, { result });
        document.addEventListener('pointerdown', (event) => (result.tapped = event.timeStamp), {
            capture: true,
            once: true,
        });
        new MutationObserver((records, observer) => {
            const added = records.flatMap((record) => [...record.addedNodes]);
            if (!added.some((node) => node instanceof HTMLElement && node.dataset.effect === 'number')) return;
            observer.disconnect();
            result.answered = performance.now() - result.tapped;
        }).observe(document.body, { childList: true, subtree: true });
    });
    await chip.click();

    await page.waitForFunction(
        () => (window as unknown as { result: { answered: number | null } }).result.answered !== null,
    );
    const took = await page.evaluate(() => (window as unknown as { result: { answered: number } }).result.answered);
    expect(took).toBeLessThan(100);
});
