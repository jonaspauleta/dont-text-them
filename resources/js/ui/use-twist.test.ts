import { describe, expect, it } from 'vite-plus/test';

import { copy } from '../game/data.ts';
import { TWIST_FALL_MS, TWIST_LINE_MS, TWIST_SILENCE_MS } from './timing.ts';
import { TWIST_AT, twistAt } from './use-twist.ts';

const LINES = copy.twist.length;

describe('the twist', () => {
    it('has the ex fall, then a beat of silence, then the lines one after another, then an end', () => {
        expect(twistAt(0)).toEqual({ beat: 'falling', lines: 0 });
        expect(twistAt(1)).toEqual({ beat: 'silent', lines: 0 });
        expect(twistAt(2)).toEqual({ beat: 'speaking', lines: 1 });
        expect(twistAt(LINES + 1)).toEqual({ beat: 'speaking', lines: LINES });
        expect(twistAt(LINES + 2)).toEqual({ beat: 'done', lines: LINES });
    });

    it('lays its moments out in order, the silence lasting as long as it says and each line as long as the others', () => {
        expect(TWIST_AT).toHaveLength(LINES + 2);
        expect(TWIST_AT[0]).toBe(TWIST_FALL_MS);
        expect(TWIST_AT[1]! - TWIST_AT[0]!).toBe(TWIST_SILENCE_MS);
        for (let n = 2; n < TWIST_AT.length; n++) expect(TWIST_AT[n]! - TWIST_AT[n - 1]!).toBe(TWIST_LINE_MS);
    });
});
