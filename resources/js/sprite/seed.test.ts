import { describe, expect, it } from 'vite-plus/test';

import { allSeedKeys, buildSeedKey, InvalidSeedKey, parseSeedKey, sampleSeedKeys } from './seed.ts';

describe('buildSeedKey', () => {
    it('sorts the three flag ids and joins them with dots', () => {
        expect(buildSeedKey(['situationship', 'always-busy', 'replies-k'])).toBe('always-busy.replies-k.situationship');
    });

    it('rejects unknown, repeated or missing flags', () => {
        expect(() => buildSeedKey(['always-busy', 'replies-k', 'sends-k'])).toThrow(InvalidSeedKey);
        expect(() => buildSeedKey(['always-busy', 'always-busy', 'replies-k'])).toThrow(InvalidSeedKey);
        expect(() => buildSeedKey(['always-busy', 'replies-k'])).toThrow(InvalidSeedKey);
    });

    it('rejects a seed key passed as a single id', () => {
        expect(() => buildSeedKey(['always-busy.replies-k.situationship'])).toThrow(InvalidSeedKey);
    });

    it('rejects an array with an empty slot', () => {
        const ids = ['always-busy', 'replies-k'];
        ids.length = 3;

        expect(() => buildSeedKey(ids)).toThrow(InvalidSeedKey);
    });
});

describe('parseSeedKey', () => {
    it('returns the flags in key order', () => {
        expect(parseSeedKey('always-busy.replies-k.situationship').map((flag) => flag.id)).toEqual([
            'always-busy',
            'replies-k',
            'situationship',
        ]);
    });

    it.each([
        ['an unknown flag', 'always-busy.replies-k.sends-k'],
        ['a repeated flag', 'always-busy.always-busy.replies-k'],
        ['flags out of order', 'replies-k.always-busy.situationship'],
        ['two flags', 'always-busy.replies-k'],
        ['four flags', 'always-busy.likes-the-meme.replies-k.situationship'],
        ['an empty key', ''],
        ['another separator', 'always-busy,replies-k,situationship'],
    ])('rejects %s', (_, seedKey) => {
        expect(() => parseSeedKey(seedKey)).toThrow(InvalidSeedKey);
    });
});

describe('allSeedKeys', () => {
    it('lists all 2,024 keys once, each one valid and in order', () => {
        const keys = allSeedKeys();

        expect(keys).toHaveLength(2024);
        expect(new Set(keys).size).toBe(2024);
        expect([...keys].sort()).toEqual(keys);
        for (const key of keys) expect(buildSeedKey(key.split('.'))).toBe(key);
    });
});

describe('sampleSeedKeys', () => {
    it('takes the key at floor(i * 2024 / count) for each i', () => {
        const keys = allSeedKeys();
        const sample = sampleSeedKeys(200);

        expect(sample).toHaveLength(200);
        expect(sample[0]).toBe(keys[0]);
        expect(sample[1]).toBe(keys[10]);
        expect(sample[199]).toBe(keys[2013]);
        expect(new Set(sample).size).toBe(200);
    });
});
