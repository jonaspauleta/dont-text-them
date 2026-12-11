// The size of the first load: the gzipped JavaScript and CSS needed to reach the flag picker, read from the build in
// public/build. Shared by the budget check and the stats the /slop page quotes.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

import { entryAssets } from './entry-assets.ts';

const BUILD_DIR = 'public/build';
const ENTRIES = ['resources/js/app.tsx', 'resources/js/pages/Game.tsx'];

export const BUDGET_BYTES = 150_000;

/** The first load in gzipped bytes. Run `npm run build` first. */
export function firstLoadBytes() {
    const manifest = JSON.parse(readFileSync(`${BUILD_DIR}/manifest.json`, 'utf8'));
    const assets = entryAssets(manifest, ENTRIES).filter((file) => /\.(js|css)$/.test(file));

    return assets.reduce((sum, file) => sum + gzipSync(readFileSync(`${BUILD_DIR}/${file}`)).length, 0);
}
