// Usage: npm run golden. Rewrites tests/golden/sprites.json from the sprite generator and data.
// Run it after raising the version in resources/data/sprite.json, and commit the result.
// Exit code: 0 when the file is written or already current, 1 when the art changed without a version raise.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

import { GOLDEN_PATH, goldenFile, goldenUpdateError } from './golden-vectors.ts';

// The baseline is the file in the last commit, not the working tree, so editing or deleting it cannot skip the check.
function committedGolden() {
    const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
    if (git('ls-tree', '--name-only', 'HEAD', '--', GOLDEN_PATH).trim() === '') {
        return undefined;
    }

    return JSON.parse(git('show', `HEAD:${GOLDEN_PATH}`));
}

const golden = goldenFile();
const error = goldenUpdateError(committedGolden(), golden);
if (error !== undefined) {
    console.error(`Did not write ${GOLDEN_PATH}. ${error}`);
    process.exit(1);
}

writeFileSync(GOLDEN_PATH, `${JSON.stringify(golden, null, 4)}\n`);

console.log(`Wrote ${golden.vectors.length} sprite vectors for data version ${golden.version} to ${GOLDEN_PATH}.`);
