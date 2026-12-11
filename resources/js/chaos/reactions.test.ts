import { describe, expect, it } from 'vite-plus/test';

import { copy } from '../game/data.ts';
import type { Feel } from '../ui/MonsterStage.tsx';
import { createGovernor } from './governor.ts';
import type { Item } from './items.ts';
import { layersFor } from './levels.ts';
import type { Burst } from './particles.ts';
import { levelUp, react, type Stagehands } from './reactions.ts';
import type { Sfx } from './sound.ts';
import { emptyTally, tally } from './tally.ts';

/** Stagehands that write down what they were asked to do. */
function stageAt(level: number, overrides: Partial<Stagehands> = {}) {
    const punches: Feel[] = [];
    const bursts: Burst[] = [];
    const shown: Item[] = [];
    const sounds: Sfx[] = [];
    const buzzes: number[] = [];
    const hands: Stagehands = {
        layers: layersFor(level),
        calm: false,
        seedKey: 'hot-and-cold.love-bombing.situationship',
        governor: createGovernor(() => 0),
        random: () => 0.5,
        stage: { punch: (feel) => punches.push(feel) },
        width: 390,
        height: 500,
        burst: (burst) => bursts.push(burst),
        show: (item) => shown.push(item),
        play: (sfx) => sounds.push(sfx),
        vibrate: (ms) => buzzes.push(ms),
        ...overrides,
    };

    return { hands, punches, bursts, shown, sounds, buzzes };
}

const hit = (amount: number, effectiveness: 0.5 | 1 | 2 = 1) => ({ kind: 'damage', amount, effectiveness }) as const;

/** Plays `events` one after the other, keeping the tally the way the stage does. */
function play(events: Parameters<typeof react>[0][], hands: Stagehands) {
    let totals = emptyTally;
    for (const event of events) {
        const after = tally(totals, event);
        react(event, totals, after, hands);
        totals = after;
    }

    return totals;
}

describe('a hit', () => {
    it('answers at level 1 with a number, coins, a shake, a hit stop, a flash, a sound and a buzz', () => {
        const { hands, punches, bursts, shown, sounds, buzzes } = stageAt(1);
        play([hit(123)], hands);

        expect(punches).toEqual([{ knock: true, shake: true, stop: true, flash: true }]);
        expect(shown).toMatchObject([{ kind: 'number', tone: 'damage', text: '-123' }]);
        expect(bursts).toMatchObject([{ kind: 'coins' }]);
        expect(sounds).toEqual(['coin', 'hit']);
        expect(buzzes).toEqual([20]);
    });

    it('shows the damage exactly as the battle reported it', () => {
        const { hands, shown } = stageAt(5);
        play([hit(87), hit(61, 0.5), hit(212, 2)], hands);

        expect(shown.filter((item) => item.kind === 'number').map((item) => item.text)).toEqual([
            '-87',
            '-61',
            '-212!',
        ]);
    });

    it('washes the stage for a super effective hit, once for each flash granted', () => {
        const { hands, shown } = stageAt(1);
        play([hit(200, 2)], hands);

        expect(shown.map((item) => item.kind)).toEqual(['flash', 'number']);
    });

    it('adds none of the layers at level 0', () => {
        const { hands, punches, bursts, shown } = stageAt(0);
        play([hit(100)], hands);

        expect(punches[0]).toMatchObject({ shake: false, stop: false });
        expect(shown).toEqual([]);
        expect(bursts).toEqual([]);
    });

    it('does not count a hit that took nothing off', () => {
        const { hands, punches, sounds } = stageAt(5);
        play([hit(0)], hands);

        expect(punches).toEqual([]);
        expect(sounds).toEqual([]);
    });

    it('asks the governor once, and flashes nothing when it says no', () => {
        const governor = createGovernor(() => 0);
        for (let ask = 0; ask < 3; ask++) governor.allowFlash();
        const { hands, punches, shown } = stageAt(1, { governor });
        play([hit(200, 2)], hands);

        expect(punches).toEqual([{ knock: true, shake: true, stop: true, flash: false }]);
        expect(shown.map((item) => item.kind)).toEqual(['number']);
    });

    it('lets at most three of fifty hits in one instant flash', () => {
        const { hands, punches, shown } = stageAt(2);
        play(
            Array.from({ length: 50 }, () => hit(100, 2)),
            hands,
        );

        expect(punches.filter((punch) => punch.flash)).toHaveLength(3);
        expect(shown.filter((item) => item.kind === 'flash')).toHaveLength(3);
    });

    it('spins the slot on every fifth hit from level 3, with a line from the slot copy', () => {
        const { hands, shown } = stageAt(3);
        play(
            Array.from({ length: 5 }, () => hit(10)),
            hands,
        );
        const slots = shown.filter((item) => item.kind === 'slot');

        expect(slots).toHaveLength(1);
        expect(copy.slot).toContain(slots[0]!.text);
        expect(slots[0]!.reels).toHaveLength(3);
    });

    it('has no slot below level 3', () => {
        const { hands, shown } = stageAt(2);
        play(
            Array.from({ length: 10 }, () => hit(10)),
            hands,
        );

        expect(shown.some((item) => item.kind === 'slot')).toBe(false);
    });

    it('hands out an achievement line from level 2 up, and none at level 1', () => {
        const two = stageAt(2);
        play(
            Array.from({ length: 3 }, () => hit(10)),
            two.hands,
        );
        const banners = two.shown.filter((item) => item.kind === 'banner');
        expect(banners).toHaveLength(1);
        expect(copy.achievements).toContain(banners[0]!.text);

        const one = stageAt(1);
        play(
            Array.from({ length: 3 }, () => hit(10)),
            one.hands,
        );
        expect(one.shown.some((item) => item.kind === 'banner')).toBe(false);
    });
});

describe('calm', () => {
    it('asks for no flash and no buzz', () => {
        const { hands, punches, bursts, buzzes, shown } = stageAt(1, { calm: true });
        play([hit(200, 2)], hands);

        expect(punches[0]!.flash).toBe(false);
        expect(buzzes).toEqual([]);
        expect(bursts).toMatchObject([{ kind: 'coins' }]);
        expect(shown.map((item) => item.kind)).toEqual(['number']);
    });

    it('still shows the number', () => {
        const { hands, shown } = stageAt(1, { calm: true });
        play([hit(55)], hands);

        expect(shown).toMatchObject([{ kind: 'number', text: '-55' }]);
    });
});

describe('the other events', () => {
    it('throws confetti on a miss at level 5 and not before', () => {
        const five = stageAt(5);
        play([{ kind: 'miss' }], five.hands);
        expect(five.bursts).toMatchObject([{ kind: 'confetti' }]);
        expect(five.sounds).toEqual(['miss']);

        const four = stageAt(4);
        play([{ kind: 'miss' }], four.hands);
        expect(four.bursts).toEqual([]);
    });

    it('shows a heal, the urge and its relief with their true amounts', () => {
        const { hands, shown } = stageAt(1);
        play(
            [
                { kind: 'heal', amount: 30 },
                { kind: 'urge', amount: 8 },
                { kind: 'urge', amount: -5 },
                { kind: 'relief', amount: 20 },
            ],
            hands,
        );

        expect(shown.map((item) => item.kind === 'number' && item.text)).toEqual([
            '+30',
            '+8 urge',
            '-5 urge',
            '-20 urge',
        ]);
    });

    it('gives a picked flag a coin pop and a short shake from level 1', () => {
        const { hands, punches, bursts, sounds } = stageAt(1);
        play([{ kind: 'pick' }], hands);

        expect(punches).toEqual([{ knock: false, shake: true, stop: false, flash: false }]);
        expect(bursts).toMatchObject([{ kind: 'coins' }]);
        expect(sounds).toEqual(['coin', 'pick']);
    });

    it('ignores what is not about hitting', () => {
        const { hands, shown, sounds } = stageAt(5);
        play(
            [
                { kind: 'log', line: 'x' },
                { kind: 'shed', flagId: 'x' },
            ],
            hands,
        );

        expect(shown).toEqual([]);
        expect(sounds).toEqual([]);
    });
});

describe('levelUp', () => {
    it('says so with a line from level 2 up', () => {
        const { hands, shown, sounds } = stageAt(2);
        levelUp(2, hands);

        expect(shown).toMatchObject([{ kind: 'banner', tone: 'level' }, { kind: 'flash' }]);
        expect(copy.levelUp).toContain((shown[0] as { text: string }).text);
        expect(sounds).toEqual(['level']);
    });

    it('is silent at level 1', () => {
        const { hands, shown } = stageAt(1);
        levelUp(1, hands);

        expect(shown).toEqual([]);
    });
});
