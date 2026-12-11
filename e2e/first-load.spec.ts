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

    // Every request the page starts, so one still in flight is waited for below rather than missed.
    const requested: string[] = [];
    page.on('request', (request) => requested.push(new URL(request.url()).href));
    // The picker's paint, not the server-rendered premise's: a task queued from the frame that first draws the flag
    // chips runs only after that frame's rendering, so the browser's clock then is past the paint.
    await page.addInitScript(() => {
        new MutationObserver((_, observer) => {
            if (document.querySelector('[aria-label=Controls] button.chip') === null) return;
            observer.disconnect();
            requestAnimationFrame(() => {
                const channel = new MessageChannel();
                channel.port1.onmessage = () => {
                    (window as { pickerPainted?: number }).pickerPainted = performance.now();
                };
                channel.port2.postMessage(null);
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

    const laterUrls = requested.filter((url) => laterFiles.some((file) => url.endsWith(file!)));
    // When each started, by the browser's own clock: wait until every one has finished and has its timing entry.
    let later: { url: string; startTime: number }[] = [];
    await expect
        .poll(async () => {
            later = await page.evaluate(
                (urls) =>
                    performance
                        .getEntriesByType('resource')
                        .filter((entry) => urls.includes(entry.name))
                        .map(({ name, startTime }) => ({ url: name, startTime })),
                laterUrls,
            );
            return new Set(later.map(({ url }) => url)).size;
        })
        .toBe(new Set(laterUrls).size);

    expect(later.filter(({ startTime }) => startTime < painted!)).toEqual([]);
    // The fight's code has arrived by the time its chips can be tapped.
    expect(later.some(({ url }) => url.endsWith(fileOf('FightGame')!))).toBe(true);
});
