import { describe, expect, it } from 'vite-plus/test';

import {
    type Enemy,
    enemyMove,
    type FightState,
    isLost,
    isWon,
    MAX_URGE,
    playerMove,
    relieve,
    startFight,
} from './battle.ts';
import { enemyMoves, type PlayerMove, playerMoves } from './data.ts';

const move = (id: string) => playerMoves.find((candidate) => candidate.id === id)!;
const enemyMoveById = (id: string) => enemyMoves.find((candidate) => candidate.id === id)!;

const enemy: Enemy = {
    name: 'THE TEST MONSTER',
    type: 'gaslight',
    maxHp: 300,
    moves: [enemyMoveById('never-happened')],
};
const fight = (overrides: Partial<FightState> = {}): FightState => ({ ...startFight(enemy, 50, 12345), ...overrides });

describe('playerMove', () => {
    it('deals whole damage from power, effectiveness and a roll of 90 to 110 percent', () => {
        for (let seed = 0; seed < 200; seed++) {
            const { state, events } = playerMove(fight({ rngState: seed }), move('therapy'), enemy);
            const damage = 300 - state.enemyHp;
            // THERAPY (35) is strong against gaslight: (35 + 60) x 2 x 0.9 to 1.1.
            expect(Number.isInteger(damage)).toBe(true);
            expect(damage).toBeGreaterThanOrEqual(171);
            expect(damage).toBeLessThanOrEqual(209);
            expect(events).toContainEqual({ kind: 'damage', amount: damage, effectiveness: 2 });
        }
    });

    it('halves damage against a resisting type', () => {
        const resisted = { ...enemy, type: 'therapy' as const };
        const full = 300 - playerMove(fight(), move('no-closure-needed'), { ...enemy, type: 'hot' }).state.enemyHp;
        const half = 300 - playerMove(fight(), move('no-closure-needed'), resisted).state.enemyHp;
        expect(half).toBe(Math.floor(full / 2));
    });

    it('misses with a move that has no power', () => {
        const { state, events } = playerMove(fight(), move('im-fine'), enemy);
        expect(state.enemyHp).toBe(300);
        expect(events).toContainEqual({ kind: 'miss' });
    });

    it('adds self-damage on top of the urge change and logs the line', () => {
        const draft = move('drunk-draft');
        const { state, events } = playerMove(fight(), draft, enemy);
        expect(state.urge).toBe(50 + draft.urge + draft.selfDamage!);
        expect(events).toContainEqual({ kind: 'urge', amount: draft.urge + draft.selfDamage! });
        expect(events).toContainEqual({ kind: 'log', line: draft.log });
        expect(state.turn).toBe(1);
    });

    it('clamps the urge to 0 and 100', () => {
        expect(playerMove(fight({ urge: 5 }), move('sleep'), enemy).state.urge).toBe(0);
        expect(playerMove(fight({ urge: 95 }), move('drunk-draft'), enemy).state.urge).toBe(MAX_URGE);
    });

    it('never lets BLOCK act: only its line, no turn spent', () => {
        const block: PlayerMove = move('block');
        const before = fight();
        const { state, events } = playerMove(before, block, enemy);
        expect(state).toEqual(before);
        expect(events).toEqual([{ kind: 'log', line: "You're not ready." }]);
    });

    it('never lets the enemy fall below zero', () => {
        expect(playerMove(fight({ enemyHp: 5 }), move('self-respect'), enemy).state.enemyHp).toBe(0);
    });

    it('reports the health a finishing blow took, not the whole roll', () => {
        for (let seed = 0; seed < 50; seed++) {
            const { state, events } = playerMove(fight({ enemyHp: 4, rngState: seed }), move('therapy'), enemy);
            expect(state.enemyHp).toBe(0);
            expect(events).toContainEqual({ kind: 'damage', amount: 4, effectiveness: 2 });
        }
    });

    it('reports the whole roll when the enemy is left standing', () => {
        const { state, events } = playerMove(fight({ enemyHp: 300 }), move('therapy'), enemy);
        expect(events).toContainEqual({ kind: 'damage', amount: 300 - state.enemyHp, effectiveness: 2 });
        expect(state.enemyHp).toBeGreaterThan(0);
    });

    it('is the same for the same state', () => {
        expect(playerMove(fight(), move('k'), enemy)).toEqual(playerMove(fight(), move('k'), enemy));
    });
});

describe('enemyMove', () => {
    it('raises the urge by 20 to 40 percent of the move and names the monster in the log', () => {
        const base = enemyMoveById('never-happened').urge;
        for (let seed = 0; seed < 100; seed++) {
            const { state, events } = enemyMove(fight({ rngState: seed }), enemy);
            const raised = state.urge - 50;
            expect(raised).toBeGreaterThanOrEqual(Math.floor(base * 0.2));
            expect(raised).toBeLessThanOrEqual(Math.floor(base * 0.4));
            expect(events.at(-1)).toEqual({
                kind: 'log',
                line: "THE TEST MONSTER used THAT'S NOT WHAT HAPPENED. The past is now a draft.",
            });
        }
    });

    it('heals up to its maximum health', () => {
        const healer = { ...enemy, moves: [enemyMoveById('vanish')] };
        const { state, events } = enemyMove(fight({ enemyHp: 100 }), healer);
        expect(state.enemyHp).toBe(112);
        expect(events).toContainEqual({ kind: 'heal', amount: 12 });
        expect(enemyMove(fight({ enemyHp: 295 }), healer).state.enemyHp).toBe(300);
    });

    it('clamps the urge at 100', () => {
        expect(enemyMove(fight({ urge: 99 }), enemy).state.urge).toBeLessThanOrEqual(MAX_URGE);
    });
});

describe('relieve', () => {
    it('halves the urge by integer division and says so', () => {
        const { state, events } = relieve(fight({ urge: 51 }), 'Relief.');
        expect(state.urge).toBe(25);
        expect(events).toEqual([
            { kind: 'relief', amount: 26 },
            { kind: 'log', line: 'Relief.' },
        ]);
    });
});

describe('outcome', () => {
    it('is won at zero health and lost at full urge', () => {
        expect(isWon(fight({ enemyHp: 0 }))).toBe(true);
        expect(isWon(fight({ enemyHp: 1 }))).toBe(false);
        expect(isLost(fight({ urge: 100 }))).toBe(true);
        expect(isLost(fight({ urge: 99 }))).toBe(false);
    });
});
