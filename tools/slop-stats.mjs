// Usage: npm run slop:stats
// Gathers the build facts that the /slop page quotes and writes them to slop/build.json: the commit count, the tests
// that passed (by running the Rust, unit and browser suites), the first load's size, the lines of Rust and TypeScript
// and the stack proof's measures. It reads the build in public/build and starts the release binary for the browser
// tests, so run `npm run build` and `cargo build --release` first, and build again afterwards: the binary has the
// file compiled in.
// Exit code: 0 when the file is written, 1 when a suite fails or a source is missing.
import { execSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { BUDGET_BYTES, firstLoadBytes } from './first-load.mjs';
import { countLines, parseStackProof, passedByCargo, passedByPlaywright, passedByVitest } from './slop-facts.ts';

const OUTPUT = 'slop/build.json';
const scratch = mkdtempSync(join(tmpdir(), 'slop-stats-'));

/** Runs a command and returns its output, or throws with the output when it fails. */
function run(command, env = {}) {
    console.error(`slop-stats: ${command}`);
    const result = spawnSync(command, {
        shell: true,
        encoding: 'utf8',
        maxBuffer: 1 << 28,
        env: { ...process.env, ...env },
    });
    if (result.status !== 0) {
        throw new Error(`${command} failed (exit ${result.status}).\n${result.stdout}\n${result.stderr}`);
    }

    return `${result.stdout}\n${result.stderr}`;
}

const read = (path) => readFileSync(path, 'utf8');

/** The lines of every tracked file whose path matches, so nothing ignored or vendored is counted. */
function linesOf(paths) {
    const files = execSync('git ls-files', { encoding: 'utf8' }).split('\n').filter(paths);

    return files.reduce((sum, file) => sum + countLines(read(file)), 0);
}

try {
    const vitestReport = join(scratch, 'vitest.json');
    const playwrightReport = join(scratch, 'playwright.json');

    const rust = passedByCargo(run('cargo test'));
    run(`npx vp test run --reporter=json --outputFile=${vitestReport}`);
    const unit = passedByVitest(JSON.parse(read(vitestReport)));
    run('npx playwright test --reporter=json', { PLAYWRIGHT_JSON_OUTPUT_NAME: playwrightReport });
    const browser = passedByPlaywright(JSON.parse(read(playwrightReport)));

    const facts = {
        commits: Number(execSync('git rev-list --count HEAD', { encoding: 'utf8' })),
        tests: { rust, unit, browser, total: rust + unit + browser },
        first_load: { bytes: firstLoadBytes(), budget_bytes: BUDGET_BYTES },
        lines: {
            rust: linesOf((file) => /^(src|tests)\/.*\.rs$/.test(file)),
            typescript: linesOf((file) => /^(resources\/js|e2e|tools)\/.*\.(ts|tsx|mjs)$/.test(file)),
        },
        stack_proof: parseStackProof(read('docs/stack-proof.md')),
    };

    writeFileSync(OUTPUT, `${JSON.stringify(facts, null, 4)}\n`);
    console.log(`slop-stats: wrote ${OUTPUT}.`);
} catch (error) {
    console.error(`slop-stats: ${error.message}`);
    process.exitCode = 1;
} finally {
    rmSync(scratch, { recursive: true, force: true });
}
