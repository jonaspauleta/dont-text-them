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

    await page.goto('/');
    await expect(page.getByLabel('Controls').locator('button.chip').first()).toBeEnabled();

    const { paint, fetched } = await page.evaluate(() => ({
        paint: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
        fetched: performance
            .getEntriesByType('resource')
            .map((entry) => ({ url: new URL(entry.name).pathname, start: entry.startTime })),
    }));
    expect(paint).not.toBeNull();

    const early = fetched.filter(({ url, start }) => laterFiles.some((file) => url.endsWith(file!)) && start < paint!);
    expect(early).toEqual([]);
    // The fight's code has arrived by the time its chips can be tapped.
    expect(fetched.some(({ url }) => url.endsWith(fileOf('FightGame')!))).toBe(true);
});
