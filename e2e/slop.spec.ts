import { readFileSync } from 'node:fs';

import { expect, type Page, test } from '@playwright/test';

import { entryAssets } from '../tools/entry-assets.ts';
import { advance, landLastPart, openGame, pickFlags, playUntil, sessionState } from './play.ts';

const ledger = JSON.parse(readFileSync('slop/ledger.json', 'utf8'));
const facts = JSON.parse(readFileSync('slop/build.json', 'utf8'));
const { slop } = JSON.parse(readFileSync('resources/data/copy.json', 'utf8')) as {
    slop: { footer: string[]; lines: string[] };
};
const manifest = JSON.parse(readFileSync('public/build/manifest.json', 'utf8'));

const messages: string[] = ledger.human_messages.messages;
const both = (measure: string): number => ledger.planning.totals[measure] + ledger.build.totals[measure];
const grouped = (number: number) => number.toLocaleString('en-US');

/** The numbers in a text, with thousands separators taken out: "4,383,250" is 4383250. A name such as "p95" holds none. */
const numbersIn = (text: string): string[] =>
    (text.match(/\b\d{1,3}(?:,\d{3})+\b|\b\d+\b/g) ?? []).map((number) => number.replaceAll(',', ''));

/** Every number the two files hold. Nothing else may appear on the page, except where a number is made from them. */
const knownNumbers = new Set([...numbersIn(JSON.stringify(ledger)), ...numbersIn(JSON.stringify(facts))]);

/** The numbers the lines, the footer and the tiles quote, made from the two files: the planning and the build added together. */
const derived: Record<string, number> = {
    agents: both('agents'),
    tokens: both('subagent_tokens'),
    commits: facts.commits,
    tests: facts.tests.total,
    human_messages: messages.length,
};
const madeFromThem = new Set([
    ...Object.keys(ledger.planning.totals).map((measure) => String(both(measure))),
    ...Object.values(derived).map(String),
]);
const filled = (line: string) => line.replace(/\{(\w+)\}/g, (_, name: string) => grouped(derived[name]!));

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

    expect(await shown('Agents')).toBe(grouped(both('agents')));
    expect(await shown('Tokens')).toBe(grouped(both('subagent_tokens')));
    expect(await shown('Tool calls')).toBe(grouped(both('tool_calls')));
    expect(await shown('Commits')).toBe(grouped(facts.commits));
    expect(await shown('Tests')).toBe(grouped(facts.tests.total));
    expect(await shown('Human messages')).toBe(grouped(messages.length));
});

test('the commit count says which revision it counts', async ({ page }) => {
    await page.goto('/slop');

    await expect(page.locator('#receipts + dl dt', { hasText: 'Commits' })).toHaveText(`Commits at ${facts.revision}`, {
        ignoreCase: true,
    });
});

test('every line quotes its numbers from the two files', async ({ page }) => {
    await page.goto('/slop');

    expect(await page.locator('section[aria-labelledby="receipts"] > ul > li').allTextContents()).toEqual(
        slop.lines.map(filled),
    );
});

test('every number on the page is in the ledger or the build facts', async ({ page }) => {
    await page.goto('/slop');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // The places of the messages count from one to the last: they are the only numbers that no file holds.
    await page.evaluate(() =>
        document.querySelectorAll('section[aria-labelledby="human"] ol > li > span').forEach((place) => place.remove()),
    );

    const shown = numbersIn(await page.locator('body').innerText());

    expect(shown.length).toBeGreaterThan(50);
    expect(shown.filter((number) => !knownNumbers.has(number) && !madeFromThem.has(number))).toEqual([]);
});

test('the messages are counted and numbered in order', async ({ page }) => {
    await page.goto('/slop');
    const human = page.locator('section[aria-labelledby="human"]');

    await expect(human.locator('> p')).toContainText(`${grouped(messages.length)} messages`);
    expect(await human.locator('ol > li > span').allTextContents()).toEqual(
        messages.map((_, place) => String(place + 1)),
    );
});

test('the latency is labelled for what it measures', async ({ page }) => {
    await page.goto('/slop');
    const row = page.locator('dt', { hasText: 'p95 latency' }).locator('..');

    await expect(row.locator('dd')).toHaveText(`${facts.stack_proof.p95_ms} ms`);
});

test('each part kept out of the first load is listed with its size', async ({ page }) => {
    await page.goto('/slop');
    const row = page.locator('dt', { hasText: 'Loaded later' }).locator('..');

    for (const { part, bytes } of facts.first_load.later) {
        await expect(row.locator('dd')).toContainText(`${part} ${grouped(bytes)} bytes`);
    }
});

test('the build facts link serves the facts this build was compiled with', async ({ page }) => {
    await page.goto('/slop');
    const link = page.getByRole('link', { name: 'the build facts' });

    await expect(link).toHaveAttribute('href', '/slop/build.json');
    expect(await (await page.request.get('/slop/build.json')).json()).toEqual(facts);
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

// 320 by 568 CSS pixels at 200% zoom leaves a viewport of 160 by 284: the bottom 40% is 110 pixels, and the chips are 44 tall.
test('at 200% zoom the line leaves the controls room for their buttons', async ({ page }) => {
    await page.setViewportSize({ width: 160, height: 284 });
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');
    const controls = page.getByLabel('Controls');

    const [line, scroller] = await Promise.all([
        controls.locator('> div').last().boundingBox(),
        controls.locator('> div').first().boundingBox(),
    ]);
    expect(line!.height).toBeLessThanOrEqual(30);
    expect(scroller!.height).toBeGreaterThanOrEqual(80);
});

// The strip is one line tall at that size, so the rest of the line is reached by scrolling it, never cut off.
test('at 200% zoom the whole line can still be read', async ({ page }) => {
    await page.setViewportSize({ width: 160, height: 284 });
    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');
    const strip = page.getByLabel('Controls').locator('> div').last();
    const link = strip.locator('a[href="/slop"]');

    await strip.evaluate((element) => element.scrollTo(0, element.scrollHeight));
    const [stripBox, linkBox] = await Promise.all([strip.boundingBox(), link.boundingBox()]);
    expect(linkBox!.y + linkBox!.height).toBeLessThanOrEqual(stripBox!.y + stripBox!.height);
    expect(slop.footer.map(filled)).toContain(await link.textContent());
});

test('on a phone the whole line shows without scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const strip = page.getByLabel('Controls').locator('> div').last();

    expect(await strip.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(0);
});

test('the receipts page ends with a line from the footer and the way back, and names no one', async ({ page }) => {
    await page.goto('/slop');
    const footer = page.locator('footer');
    const line = footer.locator('a[href="/slop"]');

    expect(slop.footer.map(filled)).toContain(await line.textContent());
    await expect(footer.locator('a[href^="https://instagram.com"], a[href^="https://x.com"]')).toHaveCount(0);
    await expect(footer).not.toContainText(/jonaspauleta|João/);
    await page.getByRole('link', { name: 'The game' }).click();
    await expect(page).toHaveURL('/');
});

test.describe('the line that links to the receipts is on every screen of the game', () => {
    const present = async (page: Page) => {
        const line = page.getByLabel('Controls').locator('a[href="/slop"]');

        await expect(line).toBeVisible();
        expect(slop.footer.map(filled)).toContain(await line.textContent());
    };

    test("on the picker, and on the one that builds a friend's ex", async ({ page }) => {
        await openGame(page);
        await present(page);
        await pickFlags(page);
        await playUntil(page, 'result-win', 'best');
        await page.getByRole('button', { name: "Build your friend's ex" }).click();
        await pickFlags(page);
        await advance(page, 400);
        await expect(page.getByRole('textbox', { name: "Link to your friend's ex" })).toBeVisible();
        await present(page);
    });

    test('on the screen for a fight that failed to download', async ({ page }) => {
        await page.route('**/FightGame*', (route) => route.abort());
        await page.goto('/');
        await expect(page.getByRole('alert')).toBeVisible();
        await present(page);
    });

    test('through the reveal and the fight', async ({ page }) => {
        await openGame(page);
        await pickFlags(page);
        await landLastPart(page);
        await expect.poll(async () => (await sessionState(page)).phase).toBe('reveal');
        await present(page);
        await playUntil(page, 'ex-fight', 'best');
        await present(page);
    });

    test('on the error page, which leads to the receipts', async ({ page }) => {
        await page.goto('/no-such-page');
        const line = page.locator('a[href="/slop"]');

        await expect(line).toBeVisible();
        await line.click();
        await expect(page).toHaveURL('/slop');
    });
});
