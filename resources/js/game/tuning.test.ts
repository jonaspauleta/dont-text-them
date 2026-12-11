import { describe, expect, it } from 'vite-plus/test';

import { parseSeedKey, sampleSeedKeys } from '../sprite/seed.ts';
import { BASE_POWER } from './battle.ts';
import { effectiveness } from './chart.ts';
import { type PlayerMove, type TypeId, types } from './data.ts';
import { type Action, initialSession, type SessionState, step } from './session.ts';

const SESSIONS = 500;

/** Expected damage before the roll: what a player who reads the chart would rank moves by. */
const damage = (move: PlayerMove, defender: TypeId) =>
    move.power === 0 ? 0 : (move.power + BASE_POWER) * effectiveness(move.type, defender);

/** Ties go to the move that adds least to the urge, so each player is as good or as bad as it can be. */
const cost = (move: PlayerMove) => move.urge + (move.selfDamage ?? 0);
const strongest = (moves: readonly PlayerMove[], defender: TypeId) =>
    [...moves].sort((a, b) => damage(b, defender) - damage(a, defender) || cost(a) - cost(b))[0]!;
const weakest = (moves: readonly PlayerMove[], defender: TypeId) =>
    [...moves].sort((a, b) => damage(a, defender) - damage(b, defender) || cost(b) - cost(a))[0]!;

interface Outcome {
    readonly seedKey: string;
    readonly won: boolean;
    readonly exType: TypeId;
    /** Player turns per fight: the ex fight first, then each self round reached. */
    readonly turns: number[];
    /** How chaos broke its order in the ex fight: a level skipped, the cookie boss arriving before level 4, or never. */
    readonly chaosBreaks: string[];
}

function play(seedKey: string, choose: typeof strongest): Outcome {
    let state: SessionState = parseSeedKey(seedKey).reduce<SessionState>(
        (current, flag) => step(current, { type: 'pick', flagId: flag.id }),
        initialSession,
    );
    state = step(state, { type: 'continue' });
    const exType = state.enemy!.type;
    const turns: number[] = [];
    const chaosBreaks: string[] = [];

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
                return { seedKey, won: true, exType, turns, chaosBreaks };
            case 'lose-draft':
                return { seedKey, won: false, exType, turns, chaosBreaks };
            default:
                throw new Error(`unexpected phase ${state.phase}`);
        }
        const next = step(state, action);
        if (state.phase === 'ex-fight' && next.chaosLevel > state.chaosLevel + 1) {
            chaosBreaks.push(`${seedKey}: chaos ${state.chaosLevel} to ${next.chaosLevel}`);
        }
        if (state.phase === 'ex-fight' && next.phase === 'cookie-boss' && state.chaosLevel !== 4) {
            chaosBreaks.push(`${seedKey}: cookie boss at chaos ${state.chaosLevel}`);
        }
        if (next.phase === 'twist' && !next.cookieBoss.seen) chaosBreaks.push(`${seedKey}: no cookie boss`);
        state = next;
    }
}

const seedKeys = sampleSeedKeys(SESSIONS);
const strong = seedKeys.map((seedKey) => play(seedKey, strongest));
const weak = seedKeys.map((seedKey) => play(seedKey, weakest));
const share = (outcomes: readonly Outcome[]) => outcomes.filter((outcome) => outcome.won).length / outcomes.length;

/** Player turns of each fight the player finished: the ex fight first, then the self rounds. */
const finished = (outcome: Outcome) => (outcome.won ? outcome.turns : outcome.turns.slice(0, -1));

describe(`tuning over ${SESSIONS} seeded sessions`, () => {
    it('takes 8 to 14 turns for every ex fight and 3 to 4 for every self round', () => {
        const outside = strong.flatMap((outcome) =>
            finished(outcome).flatMap((turns, fight) => {
                const [min, max] = fight === 0 ? [8, 14] : [3, 4];
                return turns < min || turns > max ? [`${outcome.seedKey} fight ${fight}: ${turns} turns`] : [];
            }),
        );
        expect(outside).toEqual([]);
    });

    it('switches chaos levels on one at a time and reaches level 4 before the cookie boss', () => {
        expect([...strong, ...weak].flatMap((outcome) => outcome.chaosBreaks)).toEqual([]);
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
