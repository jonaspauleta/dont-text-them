import { expect, test } from '@playwright/test';

const ICONS = [
    { selector: 'link[rel=icon][sizes="48x48"]', href: '/favicon.ico', type: 'image/x-icon' },
    { selector: 'link[rel=icon][type="image/png"][sizes="192x192"]', href: '/icon.png', type: 'image/png' },
    { selector: 'link[rel=apple-touch-icon]', href: '/apple-touch-icon.png', type: 'image/png' },
];

test('the page names its three icons and each one is there', async ({ page, request }) => {
    await page.goto('/');

    for (const icon of ICONS) {
        await expect(page.locator(`head ${icon.selector}`)).toHaveAttribute('href', icon.href);
        const response = await request.get(icon.href);
        expect(response.status()).toBe(200);
        expect(response.headers()['content-type']).toBe(icon.type);
    }
});
