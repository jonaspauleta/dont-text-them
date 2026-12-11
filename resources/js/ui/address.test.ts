import { describe, expect, it } from 'vite-plus/test';

import { parseEntry } from './address.ts';

const KEY = 'healing-podcast.love-bombing.situationship';

describe('parseEntry', () => {
    it('opens the monster a seed key names', () => {
        expect(parseEntry(`/m/${KEY}`)).toEqual({
            picks: ['healing-podcast', 'love-bombing', 'situationship'],
            unknown: null,
            test: false,
        });
    });

    it('has no picks at the front page', () => {
        expect(parseEntry('/')).toEqual({ picks: [], unknown: null, test: false });
    });

    it.each([
        '/m/nonsense',
        '/m/love-bombing.healing-podcast.situationship',
        '/m/healing-podcast.love-bombing',
        '/m/%E0%A4%A',
    ])('reports %s as not a monster', (address) => {
        const entry = parseEntry(address);
        expect(entry.picks).toEqual([]);
        expect(entry.unknown).toBe(address.slice(3));
    });

    it('asks for the test hooks only with ?test=1', () => {
        expect(parseEntry('/?test=1').test).toBe(true);
        expect(parseEntry(`/m/${KEY}?test=1`)).toMatchObject({ test: true, unknown: null });
        expect(parseEntry('/?test=0').test).toBe(false);
        expect(parseEntry('/?other=1').test).toBe(false);
    });
});
