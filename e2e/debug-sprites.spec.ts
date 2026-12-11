import { expect, test } from '@playwright/test';

// The sprite sheet exists only when APP_ENV is local, which the browser tests run with.
test('the sprite sheet draws 60 named monsters', async ({ page }) => {
    await page.goto('/debug/sprites');

    await expect(page.locator('canvas')).toHaveCount(60);
    await expect(page.locator('figcaption').first()).toContainText(/^THE [A-Z -]+, Lv\. \d+/);

    const opaquePixels = await page
        .locator('canvas')
        .first()
        .evaluate((canvas: HTMLCanvasElement) => {
            const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);

            return data.filter((_, index) => index % 4 === 3 && data[index] === 255).length;
        });
    expect(opaquePixels).toBeGreaterThan(0);
});
