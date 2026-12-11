import { describe, expect, it } from 'vite-plus/test';

import { fnv1a32, Prng, seedFrom } from './prng.ts';

// Reference values from an independent BigInt implementation, and the published FNV-1a test vectors.
describe('fnv1a32', () => {
    it('matches the published FNV-1a vectors', () => {
        expect(fnv1a32('')).toBe(0x811c9dc5);
        expect(fnv1a32('a')).toBe(0xe40c292c);
        expect(fnv1a32('foobar')).toBe(0xbf9cf968);
    });
});

describe('seedFrom', () => {
    it('hashes the version, the stream and the seed key', () => {
        expect(seedFrom('always-busy.likes-the-meme.situationship', 1, 'sprite')).toBe(0xbccb41a3);
        expect(seedFrom('always-busy.likes-the-meme.situationship', 1, 'sprite')).toBe(
            fnv1a32('1:sprite:always-busy.likes-the-meme.situationship'),
        );
    });

    it('gives a different seed for another version or stream', () => {
        const seedKey = 'always-busy.likes-the-meme.situationship';
        expect(seedFrom(seedKey, 2, 'sprite')).not.toBe(seedFrom(seedKey, 1, 'sprite'));
        expect(seedFrom(seedKey, 1, 'name')).not.toBe(seedFrom(seedKey, 1, 'sprite'));
    });
});

describe('Prng', () => {
    const draws = (seed: number) => {
        const random = new Prng(seed);

        return Array.from({ length: 5 }, () => random.next());
    };

    it('reproduces the reference sequences', () => {
        expect(draws(0)).toEqual([1144304738, 1416247, 958946056, 627933444, 2007157716]);
        expect(draws(1)).toEqual([2693262067, 11749833, 2265367787, 4213581821, 4159151403]);
        expect(draws(0xdeadbeef)).toEqual([4043151706, 1147597007, 3315858022, 1538288752, 2042435954]);
    });

    it('exposes its state, so a generator can be resumed', () => {
        const random = new Prng(1);
        random.next();
        const resumed = new Prng(random.state);

        expect(resumed.next()).toBe(random.next());
    });

    it('draws below a bound with the remainder of the next draw', () => {
        const random = new Prng(1);
        expect([random.below(6), random.below(6), random.below(99)]).toEqual([
            2693262067 % 6,
            11749833 % 6,
            2265367787 % 99,
        ]);
    });

    it('rejects a bound that is not a positive whole number', () => {
        const random = new Prng(1);
        expect(() => random.below(0)).toThrow(RangeError);
        expect(() => random.below(2.5)).toThrow(RangeError);
    });
});
