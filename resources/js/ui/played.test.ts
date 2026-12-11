import { describe, expect, it } from 'vite-plus/test';

import { cardSeconds, playedTime, wholeSeconds } from './played.ts';

describe('the length of a play', () => {
    it('rounds to whole seconds and never reads as no time at all', () => {
        expect(wholeSeconds(65_400)).toBe(65);
        expect(wholeSeconds(65_600)).toBe(66);
        expect(wholeSeconds(0)).toBe(1);
    });

    it('is written as minutes and two-digit seconds, as the share card writes it', () => {
        expect(playedTime(65_000)).toBe('1:05');
        expect(playedTime(9_000)).toBe('0:09');
        expect(playedTime(600_000)).toBe('10:00');
    });

    it('keeps counting minutes past what the share image can carry', () => {
        expect(playedTime(2 * 60 * 60 * 1000)).toBe('120:00');
        expect(playedTime(100 * 60 * 1000 + 1000)).toBe('100:01');
    });
});

describe('the seconds the share image is asked for', () => {
    it('are the seconds played', () => {
        expect(cardSeconds(65_600)).toBe(66);
        expect(cardSeconds(0)).toBe(1);
    });

    it('go up to 99:59, the longest time the share image writes', () => {
        expect(cardSeconds(5_999_000)).toBe(5999);
        expect(cardSeconds(5_999_499)).toBe(5999);
    });

    it('are none for a longer play, which the share image does not time', () => {
        expect(cardSeconds(5_999_500)).toBeNull();
        expect(cardSeconds(2 * 60 * 60 * 1000)).toBeNull();
        expect(cardSeconds(10 ** 9)).toBeNull();
    });
});
