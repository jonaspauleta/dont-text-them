import { describe, expect, it } from 'vite-plus/test';

import { achievementDue, emptyTally, slotDue, tally } from './tally.ts';

const hit = (amount: number) => ({ kind: 'damage', amount, effectiveness: 1 }) as const;

describe('tally', () => {
    it('counts a hit towards the combo, the hits and the currencies', () => {
        expect(tally(emptyTally, hit(80))).toEqual({ hits: 1, combo: 1, coins: 80, regret: 1 });
    });

    it('breaks the combo on a miss and keeps what was earned', () => {
        const after = [hit(80), hit(70), { kind: 'miss' } as const].reduce(tally, emptyTally);

        expect(after).toEqual({ hits: 2, combo: 0, coins: 150, regret: 2 });
    });

    it('does not count a hit that did no damage', () => {
        expect(tally(emptyTally, hit(0))).toEqual(emptyTally);
    });

    it('pays one coin for a picked flag', () => {
        expect(tally(emptyTally, { kind: 'pick' })).toEqual({ ...emptyTally, coins: 1 });
    });

    it('leaves the tally alone for events that are not about hitting', () => {
        for (const event of [
            { kind: 'heal', amount: 20 },
            { kind: 'urge', amount: 8 },
            { kind: 'relief', amount: 20 },
            { kind: 'log', line: 'x' },
            { kind: 'shed', flagId: 'x' },
        ] as const) {
            expect(tally(emptyTally, event)).toBe(emptyTally);
        }
    });
});

describe('milestones', () => {
    const afterHits = (count: number) => Array.from({ length: count }, () => hit(10)).reduce(tally, emptyTally);

    it('spins the slot on every fifth hit and only on the hit that makes it', () => {
        const spins = Array.from({ length: 12 }, (_, n) => slotDue(afterHits(n), afterHits(n + 1)));

        expect(spins.map((due, n) => (due ? n + 1 : 0)).filter(Boolean)).toEqual([5, 10]);
    });

    it('does not spin the slot for a miss', () => {
        const fifth = afterHits(5);

        expect(slotDue(fifth, tally(fifth, { kind: 'miss' }))).toBe(false);
    });

    it('hands out an achievement on every fourth hit, starting with the third', () => {
        const due = Array.from({ length: 12 }, (_, n) => achievementDue(afterHits(n), afterHits(n + 1)));

        expect(due.map((yes, n) => (yes ? n + 1 : 0)).filter(Boolean)).toEqual([3, 7, 11]);
    });
});
