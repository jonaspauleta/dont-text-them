// The golden sprite vectors both renderers are checked against: tools/golden.mjs writes them to
// tests/golden/sprites.json, resources/js/sprite/golden.test.ts checks TypeScript and tests/sprite_golden.rs checks Rust.
import { createHash } from 'node:crypto';

import { sprite } from '../resources/js/sprite/data.ts';
import { generateSprite } from '../resources/js/sprite/generate.ts';
import { monsterName } from '../resources/js/sprite/name.ts';
import { sampleSeedKeys } from '../resources/js/sprite/seed.ts';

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
    rule: string;
    vectors: GoldenVector[];
}

export function goldenFile(): GoldenFile {
    return {
        version: sprite.version,
        rule: `All 2,024 seed keys in alphabetical order; for i from 0 to ${GOLDEN_COUNT - 1}, the key at index floor(i * 2024 / ${GOLDEN_COUNT}).`,
        vectors: sampleSeedKeys(GOLDEN_COUNT).map((seedKey) => {
            const { pixels, palette } = generateSprite(seedKey);
            const sha256 = createHash('sha256').update(pixels).update(Uint8Array.from(palette.flat())).digest('hex');

            return { seedKey, sha256, ...monsterName(seedKey) };
        }),
    };
}
