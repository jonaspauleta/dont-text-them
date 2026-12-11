import { expect, type Page, test } from '@playwright/test';

import type { SessionState } from '../resources/js/game/session.ts';
import { playerMoves } from '../resources/js/game/data.ts';
import * as play from './play.ts';
import { coveredPoints, openGame, pickFlags, playUntil, SEED_KEY, sessionState } from './play.ts';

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

    await playUntilState(page, (state) => state.chaosLevel === 1 && state.phase === 'self-round', 'best');
    // A slot spin that began at level 3 still has its few seconds on the stage.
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

test('fifty effects in one second let at most three flashes through', async ({ page }) => {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');
    await page.evaluate(() => {
        const seen = { flashes: 0 };
        Object.assign(window, { seen });
        new MutationObserver((records) => {
            for (const added of records.flatMap((record) => [...record.addedNodes])) {
                if (added instanceof HTMLElement && added.dataset.effect === 'flash') seen.flashes++;
            }
        }).observe(document.body, { childList: true, subtree: true });
    });

    const reported: number[] = [];
    for (let batch = 0; batch < 5; batch++) {
        await fire(page, 10);
        reported.push((await stats(page)).flashes);
        await advance(page, 190);
    }

    expect(Math.max(...reported)).toBe(3);
    expect(await page.evaluate(() => (window as unknown as { seen: { flashes: number } }).seen.flashes)).toBe(3);

    // A second later the budget is back.
    await advance(page, 1000);
    await fire(page, 50);
    expect((await stats(page)).flashes).toBe(3);
    expect(await page.evaluate(() => (window as unknown as { seen: { flashes: number } }).seen.flashes)).toBe(6);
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

/** An audio context that only counts what is played on it, so a test can hear what the page does. */
async function listenForSound(page: Page) {
    await page.addInitScript(() => {
        const audio = { contexts: 0, voices: 0, cuts: 0 };
        Object.assign(window, { audio });
        const param = () => ({ setValueAtTime() {}, exponentialRampToValueAtTime() {} });
        class Counting {
            currentTime = 0;
            destination = {};
            constructor() {
                audio.contexts++;
            }
            resume() {
                return Promise.resolve();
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
    });

    return () => page.evaluate(() => (window as unknown as { audio: Record<string, number> }).audio);
}

test('sound starts at the first tap, can be muted, and stops at the countdown', async ({ page }) => {
    const heard = await listenForSound(page);
    await openGame(page);
    await expect(page.getByLabel('Controls').locator('button.chip').first()).toBeEnabled();
    expect(await heard()).toMatchObject({ contexts: 0, voices: 0 });

    await page.getByLabel('Controls').locator('button.chip').first().click();
    const first = await heard();
    expect(first.contexts).toBe(1);
    expect(first.voices).toBeGreaterThan(0);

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
