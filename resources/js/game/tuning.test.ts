import { describe, expect, it } from 'vite-plus/test';

import { parseSeedKey, sampleSeedKeys } from '../sprite/seed.ts';
import { effectiveness } from './chart.ts';
import { type PlayerMove, type TypeId, types } from './data.ts';
import { type Action, initialSession, type SessionState, step } from './session.ts';

const SESSIONS = 500;

/** Expected damage before the roll: what a player who reads the chart would rank moves by. */
const damage = (move: PlayerMove, defender: TypeId) =>
    move.power === 0 ? 0 : (move.power + 20) * effectiveness(move.type, defender);

/** Ties go to the move that adds least to the urge, so each player is as good or as bad as it can be. */
const cost = (move: PlayerMove) => move.urge + (move.selfDamage ?? 0);
const strongest = (moves: readonly PlayerMove[], defender: TypeId) =>
    [...moves].sort((a, b) => damage(b, defender) - damage(a, defender) || cost(a) - cost(b))[0]!;
const weakest = (moves: readonly PlayerMove[], defender: TypeId) =>
    [...moves].sort((a, b) => damage(a, defender) - damage(b, defender) || cost(b) - cost(a))[0]!;

interface Outcome {
    readonly won: boolean;
    readonly exType: TypeId;
    /** Player turns per fight: the ex fight first, then each self round reached. */
    readonly turns: number[];
}

function play(seedKey: string, choose: typeof strongest): Outcome {
    let state: SessionState = parseSeedKey(seedKey).reduce<SessionState>(
        (current, flag) => step(current, { type: 'pick', flagId: flag.id }),
        initialSession,
    );
    state = step(state, { type: 'continue' });
    const exType = state.enemy!.type;
    const turns: number[] = [];

    while (true) {
        let action: Action;
        switch (state.phase) {
            case 'ex-fight':
            case 'self-round':
                if (state.waitingFor === 'enemy') {
                    action = { type: 'enemy-turn' };
                    break;
                }
                if (state.fight!.turn === 0) turns.push(0);
                turns[turns.length - 1]! += 1;
                action = { type: 'move', moveId: choose(state.moves, state.enemy!.type).id };
                break;
            case 'cookie-boss':
                action = { type: 'cookie-tap' };
                break;
            case 'twist':
                action = { type: 'continue' };
                break;
            case 'countdown':
                return { won: true, exType, turns };
            case 'lose-draft':
                return { won: false, exType, turns };
            default:
                throw new Error(`unexpected phase ${state.phase}`);
        }
        state = step(state, action);
    }
}

const seedKeys = sampleSeedKeys(SESSIONS);
const strong = seedKeys.map((seedKey) => play(seedKey, strongest));
const weak = seedKeys.map((seedKey) => play(seedKey, weakest));
const share = (outcomes: readonly Outcome[]) => outcomes.filter((outcome) => outcome.won).length / outcomes.length;
const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Player turns of each fight the player finished: the ex fight first, then the self rounds. */
const finished = (outcome: Outcome) => (outcome.won ? outcome.turns : outcome.turns.slice(0, -1));
const turnsOf = (fight: number) => strong.flatMap((outcome) => finished(outcome).slice(fight, fight + 1));

describe(`tuning over ${SESSIONS} seeded sessions`, () => {
    it('takes 8 to 14 turns for the ex fight and 3 to 4 for each self round, on average', () => {
        expect(mean(turnsOf(0))).toBeGreaterThanOrEqual(8);
        expect(mean(turnsOf(0))).toBeLessThanOrEqual(14);
        for (const round of [1, 2, 3]) {
            expect(mean(turnsOf(round)), `self round ${round}`).toBeGreaterThanOrEqual(3);
            expect(mean(turnsOf(round)), `self round ${round}`).toBeLessThanOrEqual(4);
        }
    });

    it('lets a player who always picks the strongest move win 95% overall and 90% against every type', () => {
        expect(share(strong)).toBeGreaterThanOrEqual(0.95);
        for (const type of types) {
            const against = strong.filter((outcome) => outcome.exType === type.id);
            expect(against.length, type.id).toBeGreaterThan(0);
            expect(share(against), type.id).toBeGreaterThanOrEqual(0.9);
        }
    });

    it('beats a player who always picks the weakest move at least 60% of the time', () => {
        expect(1 - share(weak)).toBeGreaterThanOrEqual(0.6);
    });
});
