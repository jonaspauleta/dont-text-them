import { describe, expect, it } from 'vite-plus/test';

import { copy } from '../game/data.ts';
import { sampleSeedKeys } from '../sprite/seed.ts';
import { closingLines, lineFor, lineInRun, resetLine, shedLine } from './lines.ts';

const keys = sampleSeedKeys(40);

describe('lineFor', () => {
    it('says the same thing for the same monster, and varies across monsters', () => {
        expect(lineFor(copy.reveal, keys[0]!, 'reveal')).toBe(lineFor(copy.reveal, keys[0]!, 'reveal'));
        expect(new Set(keys.map((key) => lineFor(copy.reveal, key, 'reveal'))).size).toBeGreaterThan(1);
    });

    it('draws each stream and each count on its own', () => {
        const draws = new Set(
            Array.from({ length: 20 }, (_, n) => lineFor(copy.cookieBoss.reject, keys[0]!, 'reject', n)),
        );
        expect(draws.size).toBeGreaterThan(1);
    });
});

describe('lineInRun', () => {
    it('runs through every line once before it repeats', () => {
        const run = Array.from({ length: copy.cookieBoss.toggles.length }, (_, n) =>
            lineInRun(copy.cookieBoss.toggles, keys[0]!, 'toggle', n),
        );
        expect(new Set(run).size).toBe(copy.cookieBoss.toggles.length);
    });
});

describe('shedLine', () => {
    it('gives each of the first two flags a different line, and the last flag the last line', () => {
        for (const key of keys) {
            const [first, second, last] = [1, 2, 3].map((ordinal) => shedLine(key, ordinal));
            expect(first).not.toBe(second);
            expect(copy.shed.slice(0, -1)).toEqual(expect.arrayContaining([first, second]));
            expect(last).toBe(copy.shed.at(-1));
        }
    });
});

describe('resetLine', () => {
    it('answers touch after touch with a different line, from the countdown copy', () => {
        const lines = [1, 2, 3, 4].map((count) => resetLine(keys[0]!, count));
        expect(new Set(lines).size).toBe(4);
        expect(copy.countdown.reset).toEqual(expect.arrayContaining(lines));
    });
});

describe('closingLines', () => {
    it('pairs the owner quote with the undercut written for it, and any other with a different one', () => {
        const owner = copy.quotes[0]!;
        const seen = keys.map((key) => closingLines(key));

        for (const { quote, undercut } of seen) {
            expect(copy.undercut.includes(undercut)).toBe(true);
            expect(undercut === copy.undercut[0]).toBe(quote === owner);
        }
        expect(seen.some(({ quote }) => quote === owner)).toBe(true);
        expect(seen.some(({ quote }) => quote !== owner)).toBe(true);
    });
});
