// The golden sprite vectors: tools/golden.mjs writes them to tests/golden/sprites.json and
// resources/js/sprite/golden.test.ts checks TypeScript against them. The Rust renderer will be checked against them too.
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

import { sprite } from '../resources/js/sprite/data.ts';
import { generateSprite, type Sprite } from '../resources/js/sprite/generate.ts';
import { monsterName } from '../resources/js/sprite/name.ts';
import { allSeedKeys, sampleSeedKeys } from '../resources/js/sprite/seed.ts';

export const GOLDEN_COUNT = 200;
export const GOLDEN_PATH = 'tests/golden/sprites.json';

export interface GoldenVector {
    seedKey: string;
    /** SHA-256, in hex, of the 1,024 pixel bytes followed by the 48 palette bytes (16 colours as R, G, B). */
    sha256: string;
    name: string;
    level: number;
}

export interface GoldenFile {
    version: number;
    /** SHA-256, in hex, of resources/data/sprite.json without its version, so art the vectors miss (the font) counts. */
    dataSha256: string;
    /** SHA-256, in hex, of every sprite's pixel bytes then palette bytes, for all 2,024 keys in alphabetical order. */
    allSpritesSha256: string;
    rule: string;
    vectors: GoldenVector[];
}

/** The golden file for the sprites `draw` makes; the real generator unless a test passes another. */
export function goldenFile(draw: (seedKey: string) => Sprite = generateSprite): GoldenFile {
    return {
        version: sprite.version,
        dataSha256: sha256(JSON.stringify({ ...sprite, version: undefined })),
        allSpritesSha256: sha256(...allSeedKeys().flatMap((seedKey) => spriteBytes(draw(seedKey)))),
        rule: `All 2,024 seed keys in alphabetical order; for i from 0 to ${GOLDEN_COUNT - 1}, the key at index floor(i * 2024 / ${GOLDEN_COUNT}).`,
        vectors: sampleSeedKeys(GOLDEN_COUNT).map((seedKey) => {
            return { seedKey, sha256: sha256(...spriteBytes(draw(seedKey))), ...monsterName(seedKey) };
        }),
    };
}

/** Why `next` may not replace the `committed` golden file, or undefined when it may. Changes need a higher version. */
export function goldenUpdateError(committed: GoldenFile | undefined, next: GoldenFile): string | undefined {
    if (committed === undefined || isDeepStrictEqual(committed, next)) {
        return undefined;
    }
    if (next.version < committed.version) {
        return `The data version ${next.version} is lower than the committed version ${committed.version}.`;
    }
    if (next.version === committed.version) {
        return `The sprites or their data changed at version ${next.version}. Raise version in resources/data/sprite.json first.`;
    }

    return undefined;
}

function spriteBytes({ pixels, palette }: Sprite): Uint8Array[] {
    return [pixels, Uint8Array.from(palette.flat())];
}

function sha256(...parts: (string | Uint8Array)[]): string {
    const hash = createHash('sha256');
    for (const part of parts) hash.update(part);

    return hash.digest('hex');
}
