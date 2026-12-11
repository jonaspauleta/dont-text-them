// The size of the first load: the gzipped JavaScript and CSS needed to reach the flag picker, read from the build in
// public/build, and the size of each part that must load only later. Shared by the budget check and the stats the
// /slop page quotes.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

import { entryAssets } from './entry-assets.ts';

const BUILD_DIR = 'public/build';
const ENTRIES = ['resources/js/app.tsx', 'resources/js/pages/Game.tsx'];

/** The parts kept out of the first load, by the name of their chunk. The cookie boss is part of the fight's chunk. */
const LATER = [
    { part: 'fight and cookie boss', chunk: 'FightGame' },
    { part: 'chaos', chunk: 'Chaos' },
    { part: 'live', chunk: 'client' },
    { part: 'debug', chunk: 'DebugPanel' },
];

export const BUDGET_BYTES = 150_000;

const manifest = () => JSON.parse(readFileSync(`${BUILD_DIR}/manifest.json`, 'utf8'));
const scripts = (files) => files.filter((file) => /\.(js|css)$/.test(file));
const gzipped = (files) => files.reduce((sum, file) => sum + gzipSync(readFileSync(`${BUILD_DIR}/${file}`)).length, 0);

/** The first load in gzipped bytes. Run `npm run build` first. */
export function firstLoadBytes() {
    return gzipped(scripts(entryAssets(manifest(), ENTRIES)));
}

/**
 * Each later part with the gzipped bytes it adds to the first load, and whether the first load already carries its own
 * chunk, which would be a mistake. Run `npm run build` first.
 */
export function laterParts() {
    const chunks = manifest();
    const first = new Set(entryAssets(chunks, ENTRIES));

    const keys = LATER.map(({ chunk }) => {
        const key = Object.keys(chunks).find((name) => chunks[name].name === chunk);
        if (key === undefined) {
            throw new Error(`The build manifest has no chunk named ${chunk}.`);
        }

        return key;
    });
    // A part counts what it brings beyond the first load, less the chunks of the other parts it imports.
    const ownFiles = (key) => [chunks[key].file, ...(chunks[key].css ?? [])];

    return LATER.map(({ part }, index) => {
        const others = new Set(keys.filter((_, at) => at !== index).flatMap(ownFiles));
        const brought = scripts(entryAssets(chunks, [keys[index]])).filter(
            (file) => !first.has(file) && !others.has(file),
        );

        return { part, bytes: gzipped(brought), inFirstLoad: first.has(chunks[keys[index]].file) };
    });
}
