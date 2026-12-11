import { type Page, expect, test } from '@playwright/test';

import { copy } from '../resources/js/game/data.ts';
import { openGame, pickFlags, playUntil } from './play.ts';

/** A boss as the server sends it, in the band at `offset`. */
const boss = (offset: number, health = 2_400) => ({
    offset,
    generation: 1,
    health,
    max_health: 2_400,
    hits: 2_400 - health,
});

/**
 * Answers the live endpoints in the browser, so a test decides who is awake and what the boss is, and the page's clock
 * and time zone decide whether it is 2am. Returns the hits the page sends, as `path count`, each checked to carry the id
 * the page beats with.
 */
async function fakeLive(page: Page, { awake = 1_204, band = null as number | null, echoes = null as object | null }) {
    const hits: string[] = [];
    let beatId: unknown = null;
    await page.route('**/api/live/beat', (route) => {
        beatId = (route.request().postDataJSON() as { id: unknown }).id;

        return route.fulfill({ json: { awake } });
    });
    await page.route('**/api/live/resisted', (route) => route.fulfill({ json: { resisted: 1 } }));
    await page.route('**/api/live/state?*', (route) => {
        const offset = Number(new URL(route.request().url()).searchParams.get('offset'));
        const up = band !== null && offset === band;

        return route.fulfill({
            json: { awake, resisted: 1, boss: up ? { ...boss(offset), awake, echoes } : null },
        });
    });
    await page.route('**/api/live/uup/*/hits', (route) => {
        const request = route.request();
        const { id, count } = request.postDataJSON() as { id: unknown; count: unknown };
        hits.push(`${new URL(request.url()).pathname} ${id === beatId ? count : `another id: ${String(id)}`}`);

        return route.fulfill({ json: boss(Number(request.url().split('/').at(-2)), 2_390) });
    });

    return hits;
}

async function playToTheEnd(page: Page): Promise<void> {
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'result-win', 'best');
}

test('the whole session plays with the live endpoints blocked, and the strip says it is offline', async ({ page }) => {
    await page.route('**/api/live/**', (route) => route.abort());
    const failures: string[] = [];
    page.on('pageerror', (error) => failures.push(error.message));

    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');
    await expect(page.getByTestId('live-strip')).toBeVisible();
    expect(copy.system.offline).toContain(await page.getByTestId('live-strip').textContent());
    await playUntil(page, 'result-win', 'best');

    await expect(page.getByRole('button', { name: 'new red flags, same you' })).toBeVisible();
    expect(failures).toEqual([]);
});

test('an open page beats from the picker on, before any fight', async ({ page }) => {
    await fakeLive(page, {});
    const beat = page.waitForRequest('**/api/live/beat');

    await openGame(page);

    expect((await beat).postDataJSON()).toMatchObject({ id: expect.stringMatching(/^[0-9a-f]{16}$/) });
});

test('the strip in a fight counts who is awake', async ({ page }) => {
    await fakeLive(page, { awake: 1_204 });
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');

    await expect(page.getByTestId('live-strip')).toContainText('1,204');
});

test('the strip goes quiet under five awake', async ({ page }) => {
    await fakeLive(page, { awake: 3 });
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');

    await expect(page.getByTestId('live-strip')).toBeVisible();
    expect(copy.live.quiet).toContain(await page.getByTestId('live-strip').textContent());
});

test.describe('at 02:30 in +5:30', () => {
    test.use({ timezoneId: 'Asia/Kolkata' });

    test('the result screen offers the boss, and the fight is the band’s, echoes labelled', async ({ page }) => {
        await page.clock.setFixedTime('2026-12-11T21:00:00Z');
        const hits = await fakeLive(page, { awake: 3, band: 330, echoes: { total: 41, hits: [[1800, 41]] } });
        const errors: string[] = [];
        page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
        await playToTheEnd(page);

        await page.getByRole('button', { name: 'Fight U UP?' }).click();
        await expect(page.getByRole('progressbar', { name: 'U UP? HP' })).toHaveAttribute('aria-valuenow', '2400');
        await expect(page.getByTestId('echo-label')).toHaveText('3 awake, 41 echoes from last night.');
        await page.getByRole('button', { name: 'Hit' }).click();
        await page.getByRole('button', { name: 'Hit' }).click();

        await expect.poll(() => hits).toEqual(['/api/live/uup/330/hits 2']);
        await expect(page.getByRole('progressbar', { name: 'U UP? HP' })).toHaveAttribute('aria-valuenow', '2390');
        // The build has no Reverb, so the fight goes straight to polling, and says nothing about it.
        expect(errors).toEqual([]);

        await page.getByRole('button', { name: 'Leave' }).click();
        await expect(page.getByRole('button', { name: 'Fight U UP?' })).toBeVisible();
    });
});

test.describe('in Lisbon, across the daylight saving changes', () => {
    test.use({ timezoneId: 'Europe/Lisbon' });

    test('the boss comes at the hour the clocks show', async ({ page }) => {
        await page.clock.setFixedTime('2026-03-29T00:30:00Z');
        const hits = await fakeLive(page, { band: 60 });
        await playToTheEnd(page);
        const elsewhere = page.getByTestId('boss-elsewhere');
        const fight = page.getByRole('button', { name: 'Fight U UP?' });

        // 00:30 in winter time. At 01:00 UTC the clocks jump from 01:00 to 02:00, so 2am is half an hour away.
        await expect(elsewhere).toContainText('Yours starts in 30m 00s.');

        // 02:30 in summer time: the boss is up, in the +1:00 band.
        await page.clock.setFixedTime('2026-03-29T01:30:00Z');
        await fight.click();
        await page.getByRole('button', { name: 'Hit' }).click();
        await expect.poll(() => hits).toEqual(['/api/live/uup/60/hits 1']);
        await page.getByRole('button', { name: 'Leave' }).click();

        // 01:30 in winter time again, after the clocks went back: 2am is still half an hour away.
        await page.clock.setFixedTime('2026-10-25T01:30:00Z');
        await expect(elsewhere).toContainText('Yours starts in 30m 00s.');
        await expect(fight).toHaveCount(0);

        // 02:30 in winter time: the boss is up again, now in the UTC band.
        await page.clock.setFixedTime('2026-10-25T02:30:00Z');
        await expect(fight).toBeVisible();
    });
});
