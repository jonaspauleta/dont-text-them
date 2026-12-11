import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:8787';

export default defineConfig({
    testDir: 'e2e',
    forbidOnly: !!process.env.CI,
    reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
    use: { baseURL, trace: 'retain-on-failure' },
    projects: [
        {
            name: 'phone',
            use: {
                browserName: 'chromium',
                viewport: { width: 390, height: 844 },
                hasTouch: true,
                isMobile: true,
            },
        },
    ],
    webServer: {
        command: './target/release/dont-text-them',
        env: { SERVER_PORT: '8787', LOG_LEVEL: 'warn' },
        url: `${baseURL}/up`,
        reuseExistingServer: false,
    },
});
