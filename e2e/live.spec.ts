import { type Page, expect, test } from '@playwright/test';

import { copy } from '../resources/js/game/data.ts';
import { fakeLive } from './fake-live.ts';
import { openGame, pickFlags, playUntil } from './play.ts';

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
        // Both taps in one task, so they are one batch however slow the machine is.
        await page.getByRole('button', { name: 'Hit' }).evaluate((hit: HTMLButtonElement) => {
            hit.click();
            hit.click();
        });

        await expect.poll(() => hits).toEqual(['/api/live/uup/330/hits 2']);
        await expect(page.getByRole('progressbar', { name: 'U UP? HP' })).toHaveAttribute('aria-valuenow', '2390');
        // The build has no Reverb, so the fight goes straight to polling, and says nothing about it.
        expect(errors).toEqual([]);

        await page.getByRole('button', { name: 'Leave' }).click();
        await expect(page.getByRole('button', { name: 'Fight U UP?' })).toBeVisible();
    });
});

test.describe('at 02:30 in +5:30, when the hits do not get through', () => {
    test.use({ timezoneId: 'Asia/Kolkata' });

    test('the panel says the last batch is not confirmed, and the boss stays hittable', async ({ page }) => {
        await page.clock.setFixedTime('2026-12-11T21:00:00Z');
        await fakeLive(page, { awake: 1_204, band: 330 });
        await page.route('**/api/live/uup/*/hits', (route) => route.abort());
        await playToTheEnd(page);

        await page.getByRole('button', { name: 'Fight U UP?' }).click();
        const line = page.getByLabel('Controls').locator('p[aria-live=polite]');
        await expect(line).toContainText('1,204');
        await page.getByRole('button', { name: 'Hit' }).click();

        await expect.poll(async () => copy.system.offline.includes((await line.textContent()) ?? '')).toBe(true);
        await expect(page.getByRole('button', { name: 'Hit' })).toBeEnabled();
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
