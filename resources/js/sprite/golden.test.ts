import { describe, expect, it } from 'vite-plus/test';

import golden from '../../../tests/golden/sprites.json' with { type: 'json' };
import { goldenFile } from '../../../tools/golden-vectors.ts';

describe('golden sprite vectors', () => {
    // A failure here means the art or the generator changed. If that was on purpose, raise the version in
    // resources/data/sprite.json and run npm run golden.
    it('match what the generator draws now', () => {
        expect(goldenFile()).toEqual(golden);
    });
});
