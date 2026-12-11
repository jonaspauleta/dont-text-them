import { describe, expect, it } from 'vite-plus/test';

import { copy } from '../game/data.ts';
import { sprite } from '../sprite/data.ts';
import { Prng, seedFrom } from '../sprite/prng.ts';
import { sampleSeedKeys } from '../sprite/seed.ts';
import {
    attackLine,
    closingLines,
    defeatLine,
    entranceLine,
    lineFor,
    lineInRun,
    NO_COOKIES_LINE,
    rejectLine,
    resetLine,
    shedLine,
    winVerdict,
} from './lines.ts';

const keys = sampleSeedKeys(40);

describe('lineFor', () => {
    it('says the line the seed draws, and varies across monsters', () => {
        const drawn = new Prng(seedFrom(keys[0]!, sprite.version, 'reveal:0')).below(copy.reveal.length);
        expect(lineFor(copy.reveal, keys[0]!, 'reveal')).toBe(copy.reveal[drawn]);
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
    it('gives the owner quote, with the undercut written for it, on the first play whatever the monster', () => {
        for (const key of keys) {
            expect(closingLines(key, true)).toEqual({ quote: copy.quotes[0], undercut: copy.undercut[0] });
        }
    });

    it('gives any other quote, with a different undercut, on later plays', () => {
        const later = keys.map((key) => closingLines(key, false));

        for (const { quote, undercut } of later) {
            expect(quote).not.toBe(copy.quotes[0]);
            expect(copy.quotes).toContain(quote);
            expect(undercut).not.toBe(copy.undercut[0]);
            expect(copy.undercut).toContain(undercut);
        }
        expect(new Set(later.map(({ quote }) => quote)).size).toBeGreaterThan(1);
    });
});

describe('the cookie boss lines', () => {
    it('says one of its entrance lines as it comes in', () => {
        expect(copy.cookieBoss.entrance).toContain(entranceLine(keys[0]!));
    });

    it('answers six escapes with six different attacks, and six taps with four rejects that run before repeating', () => {
        const attacks = [1, 2, 3, 4, 5, 6].map((tap) => attackLine(keys[0]!, tap));
        expect(new Set(attacks)).toEqual(new Set(copy.cookieBoss.attacks));

        const rejects = [1, 2, 3, 4].map((tap) => rejectLine(keys[0]!, tap));
        expect(new Set(rejects)).toEqual(new Set(copy.cookieBoss.reject));
        expect(rejectLine(keys[0]!, 5)).toBe(rejects[0]);
    });

    it('ends on a defeat line and then the true one: the banner sets no cookie', () => {
        expect(copy.cookieBoss.defeat).toContain(defeatLine(keys[0]!));
        expect(NO_COOKIES_LINE).toBe('This banner sets zero cookies. It just likes the drama.');
    });
});

describe('winVerdict', () => {
    it('names the monster and the time, from the win lines that carry a time', () => {
        for (const key of keys) {
            const line = winVerdict(key, 'THE TEST', '2:07');
            expect(line).not.toMatch(/[{}]/);
            expect(copy.share.win.filter((template) => template.includes('{time}'))).toContain(
                line.replace('2:07', '{time}').replace('THE TEST', '{monster}'),
            );
        }
    });

    it('is the same every time for a monster', () => {
        expect(winVerdict(keys[0]!, 'THE TEST', '2:07')).toBe(winVerdict(keys[0]!, 'THE TEST', '2:07'));
    });
});
