// Usage: npm run golden. Rewrites tests/golden/sprites.json from the sprite generator and data.
// Run it after raising the version in resources/data/sprite.json, and commit the result.
// Exit code: 0 when the file is written or already current, 1 when the art changed without a version raise.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

import { GOLDEN_PATH, goldenFile, goldenUpdateError } from './golden-vectors.ts';

const committed = existsSync(GOLDEN_PATH) ? JSON.parse(readFileSync(GOLDEN_PATH, 'utf8')) : undefined;
const golden = goldenFile();
const error = goldenUpdateError(committed, golden);
if (error !== undefined) {
    console.error(`Did not write ${GOLDEN_PATH}. ${error}`);
    process.exit(1);
}

writeFileSync(GOLDEN_PATH, `${JSON.stringify(golden, null, 4)}\n`);

console.log(`Wrote ${golden.vectors.length} sprite vectors for data version ${golden.version} to ${GOLDEN_PATH}.`);
