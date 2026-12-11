import { expect, test } from '@playwright/test';

test('the game page shows the premise and stores nothing', async ({ page, context }) => {
    await page.goto('/');

    // The server fallback carries the same line, so only the mounted page proves the frontend loaded.
    await expect(
        page.locator('#app').getByText('Your ex is a pixel monster. Beat it before you text it.'),
    ).toBeVisible();
    await expect(page.locator('#premise')).toHaveCount(0);

    const storage = await page.evaluate(async () => ({
        cookie: document.cookie,
        localStorage: localStorage.length,
        sessionStorage: sessionStorage.length,
        indexedDB: (await indexedDB.databases()).length,
    }));

    expect(storage).toEqual({ cookie: '', localStorage: 0, sessionStorage: 0, indexedDB: 0 });
    expect(await context.cookies()).toEqual([]);
});
