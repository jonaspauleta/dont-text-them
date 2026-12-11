import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

/** The chunks that must load only after the picker has painted: the fight with the cookie boss, chaos, live and debug. */
const LATER_CHUNKS = ['FightGame', 'Chaos', 'client', 'DebugPanel'];

const manifest: Record<string, { name?: string; file: string }> = JSON.parse(
    readFileSync('public/build/manifest.json', 'utf8'),
);
const fileOf = (name: string) => Object.values(manifest).find((chunk) => chunk.name === name)?.file;
const laterFiles = LATER_CHUNKS.map(fileOf);

test('the browser asks for no later part before the picker has painted', async ({ page }) => {
    expect(laterFiles).not.toContain(undefined);

    // Every request the page starts, noted as it starts, so one still in flight later is counted too.
    const requested: { url: string; at: number }[] = [];
    page.on('request', (request) => requested.push({ url: new URL(request.url()).pathname, at: Date.now() }));
    // The picker's paint, not the server-rendered premise's: the frame that first draws the flag chips.
    await page.addInitScript(() => {
        new MutationObserver((_, observer) => {
            if (document.querySelector('[aria-label=Controls] button.chip') === null) return;
            observer.disconnect();
            requestAnimationFrame(() => {
                (window as { pickerPainted?: number }).pickerPainted = performance.timeOrigin + performance.now();
            });
        }).observe(document, { childList: true, subtree: true });
    });

    await page.goto('/');
    await expect(page.getByLabel('Controls').locator('button.chip').first()).toBeEnabled();
    let painted: number | null = null;
    await expect
        .poll(
            async () =>
                (painted = await page.evaluate(() => (window as { pickerPainted?: number }).pickerPainted ?? null)),
        )
        .not.toBeNull();

    const later = requested.filter(({ url }) => laterFiles.some((file) => url.endsWith(file!)));
    expect(later.filter(({ at }) => at < painted!)).toEqual([]);
    // The fight's code has arrived by the time its chips can be tapped.
    expect(later.some(({ url }) => url.endsWith(fileOf('FightGame')!))).toBe(true);
});
