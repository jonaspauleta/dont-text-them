// Usage: npm run golden:check -- <base-ref>, for example origin/main (CI passes the commit a pull request is based on).
// Compares tests/golden/sprites.json with the copy at the base. A changed file needs a higher sprite data version, so
// the art cannot change and the fixture be rewritten together at a version that still names the old art.
// Exit code: 0 when the file is unchanged or its version rose, 1 when it changed without a raise or is gone, 2 on bad
// usage or a base that cannot be read.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

import { GOLDEN_PATH, goldenUpdateError } from './golden-vectors.ts';

const base = process.argv[2];
if (base === undefined || process.argv.length > 3) {
    console.error('Usage: npm run golden:check -- <base-ref>');
    process.exit(2);
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

function baseGolden() {
    try {
        git('rev-parse', '--verify', '--quiet', `${base}^{commit}`);
    } catch {
        console.error(`golden:check: cannot read ${base}. Fetch the base branch first.`);
        process.exit(2);
    }
    if (git('ls-tree', '--name-only', base, '--', GOLDEN_PATH).trim() === '') {
        return undefined;
    }

    return JSON.parse(git('show', `${base}:${GOLDEN_PATH}`));
}

const committed = baseGolden();
if (!existsSync(GOLDEN_PATH)) {
    console.error(`golden:check: ${GOLDEN_PATH} is gone.`);
    process.exit(1);
}

const error = goldenUpdateError(committed, JSON.parse(readFileSync(GOLDEN_PATH, 'utf8')));
if (error !== undefined) {
    console.error(`golden:check: ${GOLDEN_PATH} differs from ${base}. ${error}`);
    process.exit(1);
}

console.log(
    `golden:check: ${GOLDEN_PATH} ${committed === undefined ? 'is new' : 'matches or raises the version at'} ${base}.`,
);
