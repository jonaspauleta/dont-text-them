import { describe, expect, it } from 'vite-plus/test';

import golden from '../../../tests/golden/sprites.json' with { type: 'json' };
import { type GoldenFile, goldenFile, goldenUpdateError } from '../../../tools/golden-vectors.ts';
import { generateSprite } from './generate.ts';
import { allSeedKeys, sampleSeedKeys } from './seed.ts';

describe('golden sprite vectors', () => {
    // A failure here means the art, the font or the generator changed. If that was on purpose, raise the version in
    // resources/data/sprite.json and run npm run golden.
    it('match what the generator draws now', () => {
        expect(goldenFile()).toEqual(golden);
    });

    it('change when a sprite outside the 200 sampled keys changes', () => {
        const sampled = new Set(sampleSeedKeys(200));
        const unsampled = allSeedKeys().find((seedKey) => !sampled.has(seedKey))!;
        const draw = (seedKey: string) => {
            const sprite = generateSprite(seedKey);
            if (seedKey === unsampled) sprite.pixels[0] = (sprite.pixels[0]! + 1) % 16;

            return sprite;
        };

        expect(goldenFile(draw)).not.toEqual(golden);
    });
});

describe('goldenUpdateError', () => {
    const committed = golden as GoldenFile;
    const [first, ...rest] = committed.vectors;
    const redrawn: GoldenFile = { ...committed, vectors: [{ ...first!, sha256: '0'.repeat(64) }, ...rest] };
    const refonted: GoldenFile = { ...committed, dataSha256: '0'.repeat(64) };
    const resampled: GoldenFile = { ...committed, allSpritesSha256: '0'.repeat(64) };

    it('allows writing the same file again', () => {
        expect(goldenUpdateError(committed, structuredClone(committed))).toBeUndefined();
    });

    it('allows the first file', () => {
        expect(goldenUpdateError(undefined, committed)).toBeUndefined();
    });

    it.each([
        ['vectors', redrawn],
        ['data', refonted],
        ['unsampled sprites', resampled],
    ])('refuses changed %s at the same version', (_, next) => {
        expect(goldenUpdateError(committed, next)).toMatch(/raise/i);
    });

    it('allows changes under a higher version', () => {
        expect(goldenUpdateError(committed, { ...redrawn, version: committed.version + 1 })).toBeUndefined();
    });

    it('refuses a lower version', () => {
        expect(goldenUpdateError(committed, { ...committed, version: committed.version - 1 })).toMatch(/lower/i);
    });
});
