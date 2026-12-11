import { readFileSync } from 'node:fs';

import { expect, type Page, test } from '@playwright/test';

import { entryAssets } from '../tools/entry-assets.ts';

const ledger = JSON.parse(readFileSync('slop/ledger.json', 'utf8'));
const facts = JSON.parse(readFileSync('slop/build.json', 'utf8'));
const lines = JSON.parse(readFileSync('resources/data/slop.json', 'utf8'));
const manifest = JSON.parse(readFileSync('public/build/manifest.json', 'utf8'));

const messages: string[] = ledger.human_messages.messages;
const both = (measure: string): number => ledger.planning.totals[measure] + ledger.build.totals[measure];

/** The numbers in a text, with thousands separators taken out: "4,383,250" is 4383250. */
const numbersIn = (text: string): string[] =>
    (text.match(/\d{1,3}(?:,\d{3})+|\d+/g) ?? []).map((number) => number.replaceAll(',', ''));

/**
 * Every number the two files hold, and what is made from them: the planning and the build added together, how many
 * messages there are, and the place of each message in the list. The lines of slop.json may write a number of
 * their own (an error code, a step), so those count too.
 */
const knownNumbers = new Set([
    ...numbersIn(JSON.stringify(ledger)),
    ...numbersIn(JSON.stringify(facts)),
    ...numbersIn(JSON.stringify(lines.lines)),
    ...['agents', 'subagent_tokens', 'tool_calls'].map((measure) => String(both(measure))),
    ...messages.map((_, position) => String(position + 1)),
]);

const storage = (page: Page) =>
    page.evaluate(async () => ({
        cookie: document.cookie,
        localStorage: localStorage.length,
        sessionStorage: sessionStorage.length,
        indexedDB: (await indexedDB.databases()).length,
    }));

test('the receipts are the numbers in the ledger', async ({ page }) => {
    await page.goto('/slop');
    const receipts = page.locator('#receipts + dl');
    const shown = async (label: string) =>
        (await receipts.locator('div', { hasText: label }).locator('dd').textContent())!;
    const grouped = (number: number) => number.toLocaleString('en-US');

    expect(await shown('Agents')).toBe(grouped(both('agents')));
    expect(await shown('Tokens')).toBe(grouped(both('subagent_tokens')));
    expect(await shown('Tool calls')).toBe(grouped(both('tool_calls')));
    expect(await shown('Commits')).toBe(grouped(facts.commits));
    expect(await shown('Tests')).toBe(grouped(facts.tests.total));
    expect(await shown('Human messages')).toBe(grouped(messages.length));
});

test('every number on the page is in the ledger or the build facts', async ({ page }) => {
    await page.goto('/slop');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const shown = numbersIn(await page.locator('main').innerText());

    expect(shown.length).toBeGreaterThan(50);
    expect(shown.filter((number) => !knownNumbers.has(number))).toEqual([]);
});

test('the origin comes first and the sections follow in order', async ({ page }) => {
    await page.goto('/slop');

    await expect(page.locator('main > section').first().getByRole('paragraph')).toHaveText(
        'A bored developer had not used all of his Claude Code credits by the end of the week. He had some to spare. So here we are, building slop.',
    );
    expect(await page.locator('main > section > h2').allTextContents()).toEqual([
        'Origin',
        'Receipts',
        'The complete human contribution',
        'How it was made',
    ]);
});

test('every human message is on the page, word for word and in order', async ({ page }) => {
    await page.goto('/slop');
    const shown = page.locator('section[aria-labelledby="human"] ol > li > p');

    // textContent keeps the line breaks and the capitals exactly as stored.
    expect(await shown.evaluateAll((items) => items.map((item) => item.textContent))).toEqual(messages);
});

test('the page stores nothing and sets no cookie', async ({ page, context }) => {
    const response = await page.goto('/slop');

    expect(await response!.headerValue('set-cookie')).toBeNull();
    expect(await storage(page)).toEqual({ cookie: '', localStorage: 0, sessionStorage: 0, indexedDB: 0 });
    expect(await context.cookies()).toEqual([]);
});

test('the page loads none of the game', async ({ page }) => {
    const loaded: string[] = [];
    page.on('request', (request) => {
        const { pathname } = new URL(request.url());
        if (pathname.startsWith('/build/')) loaded.push(pathname.slice('/build/'.length));
    });

    await page.goto('/slop');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const own = entryAssets(manifest, ['resources/js/app.tsx', 'resources/js/pages/Slop.tsx']);
    expect(loaded.length).toBeGreaterThan(0);
    expect(loaded.filter((file) => !own.includes(file))).toEqual([]);
});

test('the game page links to the receipts with a line from the footer', async ({ page }) => {
    await page.goto('/');
    const controls = page.getByLabel('Controls');
    const link = controls.getByRole('link', { name: /\S/ });

    await expect(link).toHaveAttribute('href', '/slop');
    await expect(link).not.toContainText(/[{}]/);
    // The strip sits inside the panel, below the chips, and does not cover them.
    const [panel, strip, chip] = await Promise.all([
        controls.boundingBox(),
        link.boundingBox(),
        controls.locator('button.chip').first().boundingBox(),
    ]);
    expect(strip!.y + strip!.height).toBeLessThanOrEqual(panel!.y + panel!.height);
    expect(strip!.y).toBeGreaterThanOrEqual(chip!.y + chip!.height);

    await link.click();
    await expect(page).toHaveURL('/slop');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('the receipts page ends with the same line and the way back', async ({ page }) => {
    await page.goto('/slop');

    await expect(page.locator('footer').getByRole('link', { name: /\S/ }).last()).toHaveAttribute('href', '/slop');
    await page.getByRole('link', { name: 'The game' }).click();
    await expect(page).toHaveURL('/');
});
