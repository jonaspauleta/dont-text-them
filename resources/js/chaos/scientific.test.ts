import { describe, expect, it } from 'vite-plus/test';

import { scientific } from './scientific.ts';

describe('scientific', () => {
    it.each([
        [0, '0.0e0'],
        [7, '7.0e0'],
        [12, '1.2e1'],
        [99, '9.9e1'],
        [100, '1.0e2'],
        [999, '1.0e3'],
        [1234, '1.2e3'],
    ])('writes %i as %s', (value, written) => {
        expect(scientific(value)).toBe(written);
    });
});
