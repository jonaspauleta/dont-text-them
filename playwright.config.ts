import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:8787';
const PUBLIC_URL = 'https://donttextthem.lol';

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
        // The public address is not the one the tests open: a friend's link must carry the configured one. The hooks are
        // off unless a server is started for tests.
        env: { SERVER_PORT: '8787', LOG_LEVEL: 'warn', APP_URL: PUBLIC_URL, TEST_HOOKS: 'true' },
        url: `${baseURL}/up`,
        reuseExistingServer: false,
    },
});
