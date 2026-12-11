import { describe, expect, it } from 'vite-plus/test';

import { grouped } from './format.ts';

describe('grouped', () => {
    it('separates thousands with commas', () => {
        expect(grouped(0)).toBe('0');
        expect(grouped(999)).toBe('999');
        expect(grouped(4_383_250)).toBe('4,383,250');
    });
});
