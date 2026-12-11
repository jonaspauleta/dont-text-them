// Usage: npm run golden. Rewrites tests/golden/sprites.json from the sprite generator and data.
// Run it after raising the version in resources/data/sprite.json, and commit the result.
import { writeFileSync } from 'node:fs';

import { GOLDEN_PATH, goldenFile } from './golden-vectors.ts';

const golden = goldenFile();
writeFileSync(GOLDEN_PATH, `${JSON.stringify(golden, null, 4)}\n`);

console.log(`Wrote ${golden.vectors.length} sprite vectors for data version ${golden.version} to ${GOLDEN_PATH}.`);
