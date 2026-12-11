import { describe, expect, it } from 'vite-plus/test';

import golden from '../../../tests/golden/sprites.json' with { type: 'json' };
import { type GoldenFile, goldenFile, goldenUpdateError } from '../../../tools/golden-vectors.ts';

describe('golden sprite vectors', () => {
    // A failure here means the art, the font or the generator changed. If that was on purpose, raise the version in
    // resources/data/sprite.json and run npm run golden.
    it('match what the generator draws now', () => {
        expect(goldenFile()).toEqual(golden);
    });
});

describe('goldenUpdateError', () => {
    const committed = golden as GoldenFile;
    const [first, ...rest] = committed.vectors;
    const redrawn: GoldenFile = { ...committed, vectors: [{ ...first!, sha256: '0'.repeat(64) }, ...rest] };
    const refonted: GoldenFile = { ...committed, dataSha256: '0'.repeat(64) };

    it('allows writing the same file again', () => {
        expect(goldenUpdateError(committed, structuredClone(committed))).toBeUndefined();
    });

    it('allows the first file', () => {
        expect(goldenUpdateError(undefined, committed)).toBeUndefined();
    });

    it.each([
        ['vectors', redrawn],
        ['data', refonted],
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
