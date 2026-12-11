// Usage: after npm run build, run npm run budget. Fails when first-load JS and CSS exceed 150 KB gzipped.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

import { entryAssets } from './entry-assets.ts';

const BUILD_DIR = 'public/build';
const BUDGET_BYTES = 150_000;
const ENTRIES = ['resources/js/app.tsx', 'resources/js/pages/Game.tsx'];

const manifest = JSON.parse(readFileSync(`${BUILD_DIR}/manifest.json`, 'utf8'));
const assets = entryAssets(manifest, ENTRIES).filter((file) => /\.(js|css)$/.test(file));
const total = assets.reduce((sum, file) => sum + gzipSync(readFileSync(`${BUILD_DIR}/${file}`)).length, 0);
const kilobytes = (bytes) => (bytes / 1000).toFixed(1);

console.log(`First load: ${kilobytes(total)} KB gzipped JavaScript and CSS (budget ${kilobytes(BUDGET_BYTES)} KB).`);

if (total > BUDGET_BYTES) {
    console.error('Over budget.');
    process.exit(1);
}
