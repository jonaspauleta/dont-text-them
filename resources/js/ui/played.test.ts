import { describe, expect, it } from 'vite-plus/test';

import { playedSeconds, playedTime } from './played.ts';

describe('the length of a play', () => {
    it('rounds to whole seconds and never reads as no time at all', () => {
        expect(playedSeconds(65_400)).toBe(65);
        expect(playedSeconds(65_600)).toBe(66);
        expect(playedSeconds(0)).toBe(1);
    });

    it('stays within what the share image accepts', () => {
        expect(playedSeconds(10 ** 9)).toBe(5999);
    });

    it('is written as minutes and two-digit seconds, as the share card writes it', () => {
        expect(playedTime(65_000)).toBe('1:05');
        expect(playedTime(9_000)).toBe('0:09');
        expect(playedTime(600_000)).toBe('10:00');
    });
});
