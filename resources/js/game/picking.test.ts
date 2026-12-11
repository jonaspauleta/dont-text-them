import { describe, expect, it } from 'vite-plus/test';

import { flags } from './data.ts';
import { addFlag, completePicks, FLAGS_TO_PICK } from './picking.ts';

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

describe('completePicks', () => {
    it('keeps what was picked and fills up to three different flags', () => {
        const all = completePicks([c], 7);

        expect(all).toHaveLength(FLAGS_TO_PICK);
        expect(all[0]).toBe(c);
        expect(new Set(all).size).toBe(FLAGS_TO_PICK);
    });

    it('draws the same flags from the same seed', () => {
        expect(completePicks([], 42)).toEqual(completePicks([], 42));
        expect(completePicks([], 42)).not.toEqual(completePicks([], 43));
    });
});
