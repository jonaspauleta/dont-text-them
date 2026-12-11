import { describe, expect, it } from 'vite-plus/test';

import { flags } from './data.ts';
import { addFlag } from './picking.ts';

const [a, b, c] = flags.map((flag) => flag.id) as [string, string, string];

describe('addFlag', () => {
    it('adds a known flag at the end', () => {
        expect(addFlag([a], b)).toEqual([a, b]);
    });

    it('returns the same picks for a flag already picked or one that does not exist', () => {
        const picked = [a, b];

        expect(addFlag(picked, a)).toBe(picked);
        expect(addFlag(picked, 'not-a-flag')).toBe(picked);
    });

    it('returns the same picks once all three are in', () => {
        const picked = [a, b, c];

        expect(addFlag(picked, flags[3]!.id)).toBe(picked);
    });
});
