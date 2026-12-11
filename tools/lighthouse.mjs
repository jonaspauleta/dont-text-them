// Usage: npm run lighthouse
// Audits the home page with Lighthouse's mobile profile against the release binary, three times, and judges the run
// with the median performance score: performance must reach 90 and accessibility 95. It runs Playwright's Chromium,
// so run `npm run build`, `cargo build --release` and `npx playwright install chromium` first, and have a .env file.
// Exit code: 0 when the median run meets both thresholds, 1 when it does not or an audit fails to run.
import { spawn, spawnSync } from 'node:child_process';

import { chromium } from '@playwright/test';

import { THRESHOLDS, medianRun, scoresOf, shortfalls } from './lighthouse-scores.ts';

const PORT = '8787';
const ORIGIN = `http://127.0.0.1:${PORT}`;
const RUNS = 3;

const server = spawn('./target/release/dont-text-them', {
    env: { ...process.env, SERVER_PORT: PORT, LOG_LEVEL: 'warn', APP_URL: 'https://donttextthem.lol' },
    stdio: 'inherit',
});

async function waitUntilUp(deadline = Date.now() + 15_000) {
    while (Date.now() < deadline) {
        try {
            if ((await fetch(`${ORIGIN}/up`)).ok) {
                return;
            }
        } catch {
            // Not listening yet.
        }
        await new Promise((resolve) => setTimeout(resolve, 200));
    }
    throw new Error(`the server did not answer on ${ORIGIN}/up`);
}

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
            '--chrome-flags=--headless=new',
        ],
        { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, CHROME_PATH: chromium.executablePath() } },
    );
    if (result.status !== 0) {
        throw new Error(`Lighthouse exited with ${result.status}.\n${result.stderr}`);
    }

    return scoresOf(JSON.parse(result.stdout));
}

try {
    await waitUntilUp();
    const runs = Array.from({ length: RUNS }, (_, index) => ({ run: index + 1, ...audit(index + 1) }));
    for (const { run, performance, accessibility } of runs) {
        console.log(`  run ${run}: performance ${performance}, accessibility ${accessibility}`);
    }

    const median = medianRun(runs);
    const problems = shortfalls(median);
    console.log(
        `lighthouse: median run ${median.run}, performance ${median.performance} (needs ${THRESHOLDS.performance}), ` +
            `accessibility ${median.accessibility} (needs ${THRESHOLDS.accessibility}).`,
    );
    for (const problem of problems) {
        console.error(`lighthouse: ${problem}.`);
    }
    process.exitCode = problems.length === 0 ? 0 : 1;
} catch (error) {
    console.error(`lighthouse: ${error.message}`);
    process.exitCode = 1;
} finally {
    server.kill();
}
