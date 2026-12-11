import { describe, expect, it } from 'vite-plus/test';

import {
    bandName,
    bossBandNow,
    EASTERNMOST,
    is2am,
    isRealOffset,
    nextTwoAm,
    secondOfHour,
    STEP,
    waitName,
    WESTERNMOST,
} from './band.ts';

const MINUTE = 60_000;
const at = (iso: string) => Date.parse(iso);
const realOffsets = Array.from({ length: (EASTERNMOST - WESTERNMOST) / STEP + 1 }, (_, n) => WESTERNMOST + n * STEP);

describe('offsets', () => {
    it('are real when they are quarter hours from -12:00 to +14:00', () => {
        expect(realOffsets).toHaveLength(105);
        for (const offset of [-720, -570, 0, 60, 330, 345, 525, 765, 840]) expect(isRealOffset(offset)).toBe(true);
        for (const offset of [-735, 855, 1, 20, 335, -1, 60.5, Number.NaN]) expect(isRealOffset(offset)).toBe(false);
    });
});

describe('is2am', () => {
    it('is true for exactly each real band’s own hour across a simulated day', () => {
        const midnight = at('2026-12-11T00:00:00Z');
        expect(realOffsets).toEqual(expect.arrayContaining([330, 345]));

        for (const offset of realOffsets) {
            const minutes: number[] = [];
            for (let minute = 0; minute < 24 * 60; minute++) {
                if (is2am(offset, midnight + minute * MINUTE)) minutes.push(minute);
            }
            // The band's 02:00 is 120 minutes after its midnight, which is `offset` minutes before UTC's.
            const first = (((120 - offset) % 1440) + 1440) % 1440;
            const expected = Array.from({ length: 60 }, (_, n) => (first + n) % 1440).sort((a, b) => a - b);
            expect(minutes, `offset ${offset}`).toEqual(expected);
        }
    });

    it('turns at the band’s own minute for half and three-quarter hour bands', () => {
        expect(is2am(330, at('2026-12-11T20:29:59Z'))).toBe(false);
        expect(is2am(330, at('2026-12-11T20:30:00Z'))).toBe(true);
        expect(is2am(330, at('2026-12-11T21:29:59Z'))).toBe(true);
        expect(is2am(330, at('2026-12-11T21:30:00Z'))).toBe(false);
        expect(is2am(345, at('2026-12-11T20:15:00Z'))).toBe(true);
        expect(is2am(345, at('2026-12-11T20:14:59Z'))).toBe(false);
    });

    it('counts the seconds into the band’s hour', () => {
        expect(secondOfHour(330, at('2026-12-11T20:44:30Z'))).toBe(14 * 60 + 30);
        expect(secondOfHour(-570, at('2026-12-11T11:44:30Z'))).toBe(14 * 60 + 30);
    });
});

describe('the wait for the visitor’s 2am', () => {
    it('is to the next 02:00 of a band that never changes', () => {
        expect(nextTwoAm(at('2026-12-11T10:00:00Z'), () => 60)).toBe(at('2026-12-12T01:00:00Z'));
        expect(nextTwoAm(at('2026-12-11T20:00:00Z'), () => 330)).toBe(at('2026-12-11T20:30:00Z'));
    });

    it('follows the clocks across a daylight saving change', () => {
        // Lisbon: 01:00 UTC on 29 March 2026 the clocks go from 01:00 to 02:00, so 2am starts then.
        const lisbonSpring = (utc: number) => (utc >= at('2026-03-29T01:00:00Z') ? 60 : 0);
        expect(nextTwoAm(at('2026-03-29T00:30:00Z'), lisbonSpring)).toBe(at('2026-03-29T01:00:00Z'));
        // 01:00 UTC on 25 October 2026 they go from 02:00 back to 01:00, so 2am is an hour later than it was.
        const lisbonAutumn = (utc: number) => (utc >= at('2026-10-25T01:00:00Z') ? 0 : 60);
        expect(nextTwoAm(at('2026-10-25T00:30:00Z'), lisbonAutumn)).toBe(at('2026-10-25T02:00:00Z'));
    });

    it('names where the boss is and how long until it comes', () => {
        expect(bossBandNow(at('2026-12-11T09:20:00Z'))).toBe(-420);
        expect(bossBandNow(at('2026-12-11T02:59:00Z'))).toBe(0);
        expect(bossBandNow(at('2026-12-11T14:00:00Z'))).toBe(-720);
        expect(bossBandNow(at('2026-12-11T15:00:00Z'))).toBe(660);
        expect([0, 60, -420, 330, 345].map(bandName)).toEqual(['UTC', 'UTC+1', 'UTC−7', 'UTC+5:30', 'UTC+5:45']);
        expect(waitName((5 * 60 + 46) * MINUTE)).toBe('5h 46m');
        expect(waitName(12 * MINUTE + 3_000)).toBe('12m 03s');
        expect(waitName(0)).toBe('0m 00s');
    });
});
