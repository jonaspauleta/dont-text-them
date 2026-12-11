import { readFileSync } from 'node:fs';

import { expect, type Locator, type Page, test } from '@playwright/test';

import { types } from '../resources/js/game/data.ts';
import { initialSession, type SessionState, step } from '../resources/js/game/session.ts';
import { allSeedKeys, parseSeedKey } from '../resources/js/sprite/seed.ts';
import { fakeLive } from './fake-live.ts';
import { ENEMY_PAUSE_MS, REVEAL_HOLD_MS } from '../resources/js/ui/timing.ts';
import { advance, animationsDone, landLastPart, openGame, pickFlags, playUntil, sessionState } from './play.ts';

const copy = JSON.parse(readFileSync('resources/data/copy.json', 'utf8'));

/** The screens a phone gives a page: a tall one, and the 664 pixels left in an in-app browser. */
const PHONES = [
    { name: 'a tall phone', width: 390, height: 844 },
    { name: 'an in-app browser', width: 390, height: 664 },
] as const;

/** The ex whose first four moves have the longest names and type lines, so their chips wrap the most. */
const WORDIEST = (() => {
    const typeNames = new Map(types.map((type) => [type.id, type.name]));
    const words = (state: SessionState) =>
        state.moves.reduce((sum, move) => sum + move.name.length + typeNames.get(move.type)!.length, 0);
    const exFight = (seedKey: string) =>
        step(
            parseSeedKey(seedKey).reduce<SessionState>(
                (state, flag) => step(state, { type: 'pick', flagId: flag.id }),
                initialSession,
            ),
            { type: 'continue' },
        );
    const [wordiest] = allSeedKeys()
        .map((seedKey) => ({ seedKey, words: words(exFight(seedKey)) }))
        .sort((a, b) => b.words - a.words);

    return wordiest!.seedKey;
})();

/** The part stands whole inside the window, so a visitor sees it without scrolling. */
async function expectInWindow(page: Page, part: Locator, what: string): Promise<void> {
    const { width, height } = page.viewportSize()!;
    const box = await part.boundingBox();
    expect(box, `${what} is on the page`).not.toBeNull();
    expect(box!.x, `${what} starts inside the window`).toBeGreaterThanOrEqual(0);
    expect(box!.y, `${what} starts inside the window`).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width, `${what} ends inside the window`).toBeLessThanOrEqual(width);
    expect(box!.y + box!.height, `${what} ends inside the window`).toBeLessThanOrEqual(height);
}

/** The control stands whole inside the window, with nothing over it, so a visitor can tap it without scrolling. */
async function expectReachable(page: Page, control: Locator, what: string): Promise<void> {
    await expectInWindow(page, control, what);

    const buried = await control.evaluate((element) => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        const points = [
            [(left + right) / 2, (top + bottom) / 2],
            [left + 2, top + 2],
            [right - 2, top + 2],
            [left + 2, bottom - 2],
            [right - 2, bottom - 2],
        ];

        return points.filter(([x, y]) => {
            const hit = document.elementFromPoint(x!, y!);

            return hit === null || !(element.contains(hit) || hit.contains(element));
        }).length;
    });
    expect(buried, `${what} has something over it`).toBe(0);
}

/** What scrolls inside `within`: every element in it, or it itself, whose contents are taller than it. */
const scrolling = (page: Page, within: string) =>
    page.evaluate((selector) => {
        const root = document.querySelector(selector)!;

        return [root, ...root.querySelectorAll('*')]
            .filter((element) => {
                const { overflowY } = getComputedStyle(element);

                return (overflowY === 'auto' || overflowY === 'scroll') && element.scrollHeight > element.clientHeight;
            })
            .map((element) => element.tagName.toLowerCase() + '.' + element.className);
    }, within);

const controlsOf = (page: Page) => page.getByLabel('Controls');

/** Picks three flags and waits for the name card, with its field and Start. */
async function toTheReveal(page: Page): Promise<void> {
    await openGame(page);
    await pickFlags(page);
    await landLastPart(page);
    await page.waitForFunction(() => window.__game!.state.phase === 'reveal');
    await advance(page, REVEAL_HOLD_MS);
}

for (const { name, width, height } of PHONES) {
    test.describe(`on ${name}, ${width} by ${height}`, () => {
        test.use({ viewport: { width, height } });

        test('the fight shows both bars, the two-line log and all five moves, with no scrolling and no receipts line', async ({
            page,
        }) => {
            await openGame(page, `/m/${WORDIEST}`);
            await playUntil(page, 'ex-fight', 'best');
            const controls = controlsOf(page);

            // A few turns, so the chips are drawn from more than one set of moves, and the log fills to two lines.
            for (let turn = 0; turn < 3; turn++) {
                await controls.locator('button.chip').first().click();
                await advance(page, ENEMY_PAUSE_MS);
                await expect(page.getByLabel('Log').getByRole('listitem')).toHaveCount(2);

                for (const bar of ['Enemy HP', 'Text urge']) {
                    await expectInWindow(page, page.getByRole('progressbar', { name: bar }), bar);
                }
                for (const line of await page.getByLabel('Log').getByRole('listitem').all()) {
                    await expectInWindow(page, line, 'a log line');
                }
                const chips = controls.locator('button.chip');
                await expect(chips).toHaveCount(5);
                for (const [n, chip] of (await chips.all()).entries()) {
                    await expectReachable(page, chip, `chip ${n + 1}`);
                    expect((await chip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
                }
                expect(await scrolling(page, '[aria-label=Controls]'), `turn ${turn + 1}`).toEqual([]);
                await expect(controls.locator('a[href="/slop"]')).toHaveCount(0);
            }
        });

        test('the reveal shows the name field and Start, with no scrolling and no receipts line', async ({ page }) => {
            await toTheReveal(page);
            const controls = controlsOf(page);

            await expectReachable(page, controls.getByRole('textbox'), 'the name field');
            await expectReachable(page, controls.getByRole('button', { name: 'Start' }), 'Start');
            expect(await scrolling(page, '[aria-label=Controls]')).toEqual([]);
            await expect(controls.locator('a[href="/slop"]')).toHaveCount(0);
        });

        test('the cookie boss shows REJECT ALL and the toggles whole, wherever the button runs', async ({ page }) => {
            await openGame(page);
            await pickFlags(page);
            await playUntil(page, 'cookie-boss', 'best');
            const banner = page.getByRole('region', { name: 'Cookie banner' });
            await animationsDone(banner);
            const reject = banner.getByRole('button', { name: 'Reject all' });

            for (let tap = 0; tap < 4; tap++) {
                await expectReachable(page, reject, `REJECT ALL after ${tap} taps`);
                await expectReachable(page, banner.getByRole('list', { name: 'Choices, all on' }), 'the toggles');
                expect(
                    await banner.evaluate((element) => element.scrollHeight - element.clientHeight),
                ).toBeLessThanOrEqual(0);
                await reject.click();
            }
        });

        test('the countdown shows "Put the phone down", and its words keep clear of MUTE and CALM', async ({
            page,
        }) => {
            await openGame(page);
            await pickFlags(page);
            await playUntil(page, 'countdown', 'best');
            const button = controlsOf(page).getByRole('button', { name: 'Put the phone down' });
            const words = page.getByRole('timer').locator('xpath=../p');
            const switches = [page.getByRole('button', { name: 'Mute' }), page.getByRole('button', { name: 'Calm' })];

            // The first prompt, and then the answer to a touch, which is the longer of the two kinds of line.
            for (const touches of [0, 1]) {
                if (touches > 0) await button.click();
                await expectReachable(page, button, 'Put the phone down');
                await expectInWindow(page, words, 'the prompt');
                const prompt = (await words.boundingBox())!;
                for (const toggle of switches) {
                    const other = (await toggle.boundingBox())!;
                    expect(prompt.y + prompt.height, 'the prompt ends above the switches').toBeLessThanOrEqual(other.y);
                }
            }
            expect(await scrolling(page, '[aria-label=Controls]')).toEqual([]);
            await expect(controlsOf(page).locator('a[href="/slop"]')).toHaveCount(0);
        });

        test('the friend\'s link shows every control, down to "Pick your own flags"', async ({ page }) => {
            await openGame(page);
            await pickFlags(page);
            await playUntil(page, 'result-win', 'best');
            await page.getByRole('button', { name: "Build your friend's ex" }).click();
            await pickFlags(page);
            await advance(page, 400);
            const controls = controlsOf(page);

            await expectReachable(page, controls.getByRole('textbox'), 'the link');
            for (const label of ['Copy link', 'Build another', 'Pick your own flags']) {
                await expectReachable(page, controls.getByRole('button', { name: label }), label);
            }
            expect(await scrolling(page, '[aria-label=Controls]')).toEqual([]);
        });

        test("a friend's link opens on its greeting, whole and without scrolling", async ({ page }) => {
            await openGame(page, `/m/${WORDIEST}?from=friend`);
            const greeting = page.getByRole('status');

            await expect(greeting).toHaveText('Someone built your ex. Beat it.');
            await expectInWindow(page, greeting, 'the greeting');
            expect(
                await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
            ).toBeLessThanOrEqual(0);
        });

        test.describe('at 02:30 in +5:30', () => {
            test.use({ timezoneId: 'Asia/Kolkata' });

            test('the 2am boss fight shows Hit and Leave under the status line', async ({ page }) => {
                await page.clock.setFixedTime('2026-12-11T21:00:00Z');
                await fakeLive(page, { awake: 1_204, band: 330 });
                await openGame(page);
                await pickFlags(page);
                await playUntil(page, 'result-win', 'best');
                await page.getByRole('button', { name: 'Fight U UP?' }).click();
                const controls = controlsOf(page);

                await expect(controls.getByText(/1,204/)).toBeVisible();
                await expectReachable(page, controls.getByRole('button', { name: 'Hit' }), 'Hit');
                await expectReachable(page, controls.getByRole('button', { name: 'Leave' }), 'Leave');
                expect(await scrolling(page, '[aria-label=Controls]')).toEqual([]);
                await expect(controls.locator('a[href="/slop"]')).toHaveCount(0);
            });
        });
    });
}

test.describe('on a phone held sideways, 844 by 390', () => {
    test.use({ viewport: { width: 844, height: 390 } });

    test('the fight uses the width: the moves in one row, and nothing hidden behind a scroll', async ({ page }) => {
        await openGame(page, `/m/${WORDIEST}`);
        await playUntil(page, 'ex-fight', 'best');
        const controls = controlsOf(page);
        await controls.locator('button.chip').first().click();
        await advance(page, ENEMY_PAUSE_MS);

        expect((await controls.boundingBox())!.width).toBeGreaterThan(800);
        const chips = controls.locator('button.chip');
        await expect(chips).toHaveCount(5);
        for (const [n, chip] of (await chips.all()).entries()) await expectReachable(page, chip, `chip ${n + 1}`);
        const rows = new Set(
            await Promise.all((await chips.all()).slice(0, 4).map(async (chip) => (await chip.boundingBox())!.y)),
        );
        expect([...rows]).toHaveLength(1);
        for (const bar of ['Enemy HP', 'Text urge']) {
            await expectInWindow(page, page.getByRole('progressbar', { name: bar }), bar);
        }
        for (const line of await page.getByLabel('Log').getByRole('listitem').all()) {
            await expectInWindow(page, line, 'a log line');
        }
        expect(await scrolling(page, '[aria-label=Controls]')).toEqual([]);
    });
});

// 320 by 568 CSS pixels at 200% zoom leaves a viewport of 160 by 284.
test.describe('at 200% zoom, 160 by 284', () => {
    test.use({ viewport: { width: 160, height: 284 } });

    const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

    test('the picker fits its columns, and the link to the receipts is a whole 44 pixel target in the flow', async ({
        page,
    }) => {
        await openGame(page);
        const controls = controlsOf(page);

        expect(await sideways(page)).toBeLessThanOrEqual(0);
        for (const chip of await controls.locator('button.chip').all()) {
            const box = (await chip.boundingBox())!;
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(160);
        }
        const link = controls.getByRole('link', { name: /\S/ });
        await expectReachable(page, link, 'the link to the receipts');
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        // In the flow of the panel: nothing scrolls it, and nothing clips it.
        const strip = await link.evaluate((element) => {
            const box = element.parentElement!.parentElement!;
            const style = getComputedStyle(box);

            return {
                position: style.position,
                overflowY: style.overflowY,
                clipped: box.scrollHeight > box.clientHeight,
            };
        });
        expect(strip).toEqual({ position: 'static', overflowY: 'visible', clipped: false });
    });

    test('the name field sits under its label, and the fight keeps its bars inside the window', async ({ page }) => {
        await toTheReveal(page);
        const controls = controlsOf(page);

        const label = (await controls.getByText('Your name (optional)').boundingBox())!;
        const field = (await controls.getByRole('textbox').boundingBox())!;
        expect(label.y + label.height).toBeLessThanOrEqual(field.y);
        expect(field.width).toBeGreaterThan(100);
        expect(await sideways(page)).toBeLessThanOrEqual(0);

        await playUntil(page, 'ex-fight', 'best');
        for (const bar of ['Enemy HP', 'Text urge']) {
            const box = (await page.getByRole('progressbar', { name: bar }).boundingBox())!;
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(160);
        }
        expect(await sideways(page)).toBeLessThanOrEqual(0);
    });
});

// 160 by 270: the cookie banner takes most of the stage, and a reject line can scroll out of sight inside it.
test('every escape of the cookie boss is in the log, which stays on the panel', async ({ page }) => {
    await page.setViewportSize({ width: 160, height: 270 });
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'cookie-boss', 'best');
    const banner = page.getByRole('region', { name: 'Cookie banner' });
    await animationsDone(banner);
    const items = page.getByLabel('Log').getByRole('listitem');

    for (let tap = 1; tap <= 6; tap++) {
        await banner.getByRole('button', { name: 'Reject all' }).scrollIntoViewIfNeeded();
        await banner.getByRole('button', { name: 'Reject all' }).click();
        const [reject, attack] = await items.allTextContents();
        expect(copy.cookieBoss.reject, `tap ${tap}`).toContain(reject);
        expect(copy.cookieBoss.attacks, `tap ${tap}`).toContain(attack);
        expect((await sessionState(page)).cookieBoss.taps).toBe(tap);
    }
    await banner.getByRole('button', { name: 'Reject all' }).scrollIntoViewIfNeeded();
    await banner.getByRole('button', { name: 'Reject all' }).click();
    expect(copy.cookieBoss.defeat).toContain(await items.last().textContent());
});
