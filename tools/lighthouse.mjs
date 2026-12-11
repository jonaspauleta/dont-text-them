// Usage: npm run lighthouse
// Audits the home page with Lighthouse's mobile profile against the release binary, three times, and judges the median
// of each category on its own: performance must reach 90 and accessibility 95. It runs Playwright's Chromium,
// so run `npm run build`, `cargo build --release` and `npx playwright install chromium` first, and have a .env file.
// Exit code: 0 when both medians meet their thresholds, 1 when it does not or an audit fails to run.
import { spawnSync } from 'node:child_process';

import { chromium } from '@playwright/test';

import { THRESHOLDS, medianScores, scoresOf, shortfalls } from './lighthouse-scores.ts';
import { ORIGIN, startReleaseServer } from './release-server.mjs';

const RUNS = 3;
// GitHub's Linux runners forbid the user namespaces Chrome's sandbox needs. Playwright launches without it there too.
const CHROME_FLAGS = ['--headless=new', ...(process.env.CI ? ['--no-sandbox'] : [])].join(' ');

function audit(run) {
    console.log(`lighthouse: run ${run} of ${RUNS}`);
    const result = spawnSync(
        'npx',
        [
            'lighthouse',
            `${ORIGIN}/`,
            '--only-categories=performance,accessibility',
            '--output=json',
            '--output-path=stdout',
            '--quiet',
            `--chrome-flags=${CHROME_FLAGS}`,
        ],
        { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, CHROME_PATH: chromium.executablePath() } },
    );
    if (result.status !== 0) {
        throw new Error(`Lighthouse exited with ${result.status}.\n${result.stderr}`);
    }

    return scoresOf(JSON.parse(result.stdout));
}

let stop = () => {};
try {
    stop = await startReleaseServer();
    const runs = Array.from({ length: RUNS }, (_, index) => ({ run: index + 1, ...audit(index + 1) }));
    for (const { run, performance, accessibility } of runs) {
        console.log(`  run ${run}: performance ${performance}, accessibility ${accessibility}`);
    }

    const median = medianScores(runs);
    const problems = shortfalls(median);
    console.log(
        `lighthouse: median performance ${median.performance} (needs ${THRESHOLDS.performance}), ` +
            `median accessibility ${median.accessibility} (needs ${THRESHOLDS.accessibility}).`,
    );
    for (const problem of problems) {
        console.error(`lighthouse: ${problem}.`);
    }
    process.exitCode = problems.length === 0 ? 0 : 1;
} catch (error) {
    console.error(`lighthouse: ${error.message}`);
    process.exitCode = 1;
} finally {
    stop();
}
