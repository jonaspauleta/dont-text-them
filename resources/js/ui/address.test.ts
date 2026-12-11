import { describe, expect, it } from 'vite-plus/test';

import { friendLink, parseEntry } from './address.ts';

const KEY = 'healing-podcast.love-bombing.situationship';

describe('parseEntry', () => {
    it('opens the monster a seed key names', () => {
        expect(parseEntry(`/m/${KEY}`)).toEqual({
            picks: ['healing-podcast', 'love-bombing', 'situationship'],
            unknown: null,
            test: false,
            friend: false,
        });
    });

    it('has no picks at the front page', () => {
        expect(parseEntry('/')).toEqual({ picks: [], unknown: null, test: false, friend: false });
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

describe("a friend's link", () => {
    it('opens the monster and says a friend built it', () => {
        expect(parseEntry(`/m/${KEY}?from=friend`)).toEqual({
            picks: ['healing-podcast', 'love-bombing', 'situationship'],
            unknown: null,
            test: false,
            friend: true,
        });
    });

    it('is a friend link beside the test hooks too, and only for `from=friend`', () => {
        expect(parseEntry(`/m/${KEY}?test=1&from=friend`)).toMatchObject({ test: true, friend: true });
        expect(parseEntry(`/m/${KEY}?from=someone`).friend).toBe(false);
        expect(parseEntry(`/m/${KEY}`).friend).toBe(false);
    });

    it('is no friend link where the address names no monster', () => {
        expect(parseEntry('/?from=friend').friend).toBe(false);
        expect(parseEntry('/m/nonsense?from=friend')).toMatchObject({ unknown: 'nonsense', friend: false });
    });

    it('is written as the monster path and the mark, on whichever site it is shared from', () => {
        expect(friendLink('https://donttextthem.lol', KEY)).toBe(`https://donttextthem.lol/m/${KEY}?from=friend`);
        expect(friendLink('https://donttextthem.lol/', KEY)).toBe(`https://donttextthem.lol/m/${KEY}?from=friend`);
        expect(parseEntry(new URL(friendLink('http://127.0.0.1:8787', KEY)).pathname + '?from=friend').friend).toBe(
            true,
        );
    });
});
