// Usage: npm run slop:stats
// Gathers the build facts that the /slop page quotes and writes them to slop/build.json: the revision it measured and
// the commits up to it, the tests that passed (by running the Rust, unit and browser suites), the first load's size and
// the size of each part that loads later, the lines of Rust and TypeScript and the stack proof's measures.
// It names the revision first and refuses a working tree with changes, then builds the assets (npm run build) and the
// release binary from that checkout and measures those builds, so the numbers cannot describe other code than the
// revision. Commit the file, then run `cargo build --release` again: the binary has the file compiled in. The test
// reports go to a scratch directory under node_modules, which git ignores, and are removed afterwards.
// Exit code: 0 when the file is written, 1 when the tree has changes, a build or suite fails or a source is missing.
import { execSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { BUDGET_BYTES, firstLoadBytes, laterParts } from './first-load.mjs';
import {
    countLines,
    dirtyTreeError,
    parseStackProof,
    passedByCargo,
    passedByPlaywright,
    passedByVitest,
} from './slop-facts.ts';

const OUTPUT = 'slop/build.json';
const SCRATCH_PARENT = 'node_modules/.cache';
mkdirSync(SCRATCH_PARENT, { recursive: true });
const scratch = mkdtempSync(join(SCRATCH_PARENT, 'slop-stats-'));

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
const git = (command) => execSync(`git ${command}`, { encoding: 'utf8' }).trim();

function assertCleanTree() {
    const error = dirtyTreeError(execSync('git status --porcelain', { encoding: 'utf8' }));
    if (error !== undefined) {
        throw new Error(error);
    }
}

/** The lines of every tracked file whose path matches, so nothing ignored or vendored is counted. */
function linesOf(paths) {
    const files = execSync('git ls-files', { encoding: 'utf8' }).split('\n').filter(paths);

    return files.reduce((sum, file) => sum + countLines(read(file)), 0);
}

try {
    const head = git('rev-parse HEAD');
    const revision = git('rev-parse --short HEAD');
    const commits = Number(git('rev-list --count HEAD'));
    assertCleanTree();

    run('npm run build');
    run('cargo build --release');

    const vitestReport = join(scratch, 'vitest.json');
    const playwrightReport = join(scratch, 'playwright.json');

    const rust = passedByCargo(run('cargo test'));
    run(`npx vp test run --reporter=json --outputFile=${vitestReport}`);
    const unit = passedByVitest(JSON.parse(read(vitestReport)));
    run('npx playwright test --reporter=json', { PLAYWRIGHT_JSON_OUTPUT_NAME: playwrightReport });
    const browser = passedByPlaywright(JSON.parse(read(playwrightReport)));

    const parts = laterParts();
    const early = parts.filter(({ inFirstLoad }) => inFirstLoad).map(({ part }) => part);
    if (early.length > 0) {
        throw new Error(`the first load carries ${early.join(', ')}, which must load later; run npm run budget.`);
    }

    const facts = {
        revision,
        commits,
        tests: { rust, unit, browser, total: rust + unit + browser },
        first_load: {
            bytes: firstLoadBytes(),
            budget_bytes: BUDGET_BYTES,
            later: parts.map(({ part, bytes }) => ({ part, bytes })),
        },
        lines: {
            rust: linesOf((file) => /^(src|tests)\/.*\.rs$/.test(file)),
            typescript: linesOf((file) => /\.tsx?$/.test(file)),
        },
        stack_proof: parseStackProof(read('docs/stack-proof.md')),
    };

    // The builds and the suites ran for a while: it must still be the same revision, untouched.
    if (git('rev-parse HEAD') !== head) {
        throw new Error(`HEAD moved from ${revision} while the numbers were measured.`);
    }
    assertCleanTree();

    writeFileSync(OUTPUT, `${JSON.stringify(facts, null, 4)}\n`);
    console.log(`slop-stats: wrote ${OUTPUT}.`);
} catch (error) {
    console.error(`slop-stats: ${error.message}`);
    process.exitCode = 1;
} finally {
    rmSync(scratch, { recursive: true, force: true });
}
