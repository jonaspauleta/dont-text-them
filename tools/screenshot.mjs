// Usage: node tools/screenshot.mjs
// Photographs the game for the README: a phone-sized window, three flags picked and one move into the fight against the
// ex, written to docs/game.png. It drives the release binary through the browser tests' own helpers, so run
// `npm run build` and `cargo build --release` first, and have a .env file.
// Exit code: 0 when the picture is written, 1 when the game could not be driven there.
import { chromium } from '@playwright/test';

import { advance, openGame, pickFlags, playUntil } from '../e2e/play.ts';
import { ORIGIN, startReleaseServer } from './release-server.mjs';

const OUTPUT = 'docs/game.png';

let stop = () => {};
let browser;
try {
    stop = await startReleaseServer();
    browser = await chromium.launch();
    const page = await browser.newPage({ baseURL: ORIGIN, viewport: { width: 390, height: 844 }, isMobile: true });

    await openGame(page);
    await pickFlags(page);
    await playUntil(page, 'ex-fight', 'best');
    await advance(page, 700);
    await page.getByLabel('Controls').locator('button.chip').first().click();
    await advance(page, 1500);

    await page.screenshot({ path: OUTPUT });
    console.log(`screenshot: wrote ${OUTPUT}.`);
} catch (error) {
    console.error(`screenshot: ${error.message}`);
    process.exitCode = 1;
} finally {
    await browser?.close();
    stop();
}
