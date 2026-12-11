import { expect, test } from '@playwright/test';

test('the game page shows the premise and stores nothing', async ({ page, context }) => {
    await page.goto('/');

    await expect(page.getByText('Your ex is a pixel monster. Beat it before you text it.')).toBeVisible();

    const storage = await page.evaluate(async () => ({
        cookie: document.cookie,
        localStorage: localStorage.length,
        sessionStorage: sessionStorage.length,
        indexedDB: (await indexedDB.databases()).length,
    }));

    expect(storage).toEqual({ cookie: '', localStorage: 0, sessionStorage: 0, indexedDB: 0 });
    expect(await context.cookies()).toEqual([]);
});
