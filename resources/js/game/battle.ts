import { Prng } from '../sprite/prng.ts';
import { type Effectiveness, effectiveness } from './chart.ts';
import type { EnemyMove, PlayerMove, TypeId } from './data.ts';

export const MAX_URGE = 100;

/** Added to every move with power, so a weak move on a weak spot still beats a strong move on a resisting one. */
export const BASE_POWER = 60;
/** The player's damage roll, in percent of the move's base damage. */
export const DAMAGE_ROLL = { min: 90, max: 110 };
/** The enemy's urge roll, in percent of the move's urge. */
const URGE_ROLL = { min: 20, max: 40 };

/** The current opponent: its name for log lines, its type, its health and the moves it may use. */
export interface Enemy {
    readonly name: string;
    readonly type: TypeId;
    readonly maxHp: number;
    readonly moves: readonly EnemyMove[];
}

export interface FightState {
    readonly enemyHp: number;
    readonly enemyMaxHp: number;
    readonly urge: number;
    /** Player moves made in this fight. */
    readonly turn: number;
    readonly rngState: number;
    readonly log: readonly string[];
}

export type BattleEvent =
    | { readonly kind: 'damage'; readonly amount: number; readonly effectiveness: Effectiveness }
    | { readonly kind: 'miss' }
    | { readonly kind: 'heal'; readonly amount: number }
    | { readonly kind: 'urge'; readonly amount: number }
    /** A won fight halved the urge; `amount` is how much it fell. */
    | { readonly kind: 'relief'; readonly amount: number }
    | { readonly kind: 'log'; readonly line: string };

export interface Turn {
    readonly state: FightState;
    readonly events: readonly BattleEvent[];
}

export function startFight(enemy: Enemy, urge: number, rngState: number): FightState {
    return { enemyHp: enemy.maxHp, enemyMaxHp: enemy.maxHp, urge, turn: 0, rngState, log: [] };
}

export const isWon = (state: FightState): boolean => state.enemyHp <= 0;
export const isLost = (state: FightState): boolean => state.urge >= MAX_URGE;

/**
 * The visitor's move. Damage is floor((power + BASE_POWER) x effectiveness x roll / 100) with the roll drawn from 90 to 110, then
 * the move's urge and self-damage are applied. A move with no power misses. BLOCK only says its line.
 */
export function playerMove(state: FightState, move: PlayerMove, enemy: Enemy): Turn {
    if (move.disabled) {
        return { state: withLog(state, move.log), events: [{ kind: 'log', line: move.log }] };
    }

    const random = new Prng(state.rngState);
    const events: BattleEvent[] = [];
    let enemyHp = state.enemyHp;
    if (move.power === 0) {
        events.push({ kind: 'miss' });
    } else {
        const strength = effectiveness(move.type, enemy.type);
        // Doubling the effectiveness keeps every step whole: 0.5, 1 and 2 become 1, 2 and 4.
        const amount = Math.floor(((move.power + BASE_POWER) * strength * 2 * roll(random, DAMAGE_ROLL)) / 200);
        enemyHp = Math.max(0, enemyHp - amount);
        events.push({ kind: 'damage', amount, effectiveness: strength });
    }

    const urge = clampUrge(state.urge + move.urge + (move.selfDamage ?? 0));
    if (urge !== state.urge) events.push({ kind: 'urge', amount: urge - state.urge });
    events.push({ kind: 'log', line: move.log });

    const next = { ...state, enemyHp, urge, turn: state.turn + 1, rngState: random.state };

    return { state: withLog(next, move.log), events };
}

/** The opponent's answer: one of its moves, drawn by the seed. Its urge is scaled by a roll from 20 to 40 percent. */
export function enemyMove(state: FightState, enemy: Enemy): Turn {
    const random = new Prng(state.rngState);
    const move = enemy.moves[random.below(enemy.moves.length)]!;
    const events: BattleEvent[] = [];

    const urge = clampUrge(state.urge + Math.floor((move.urge * roll(random, URGE_ROLL)) / 100));
    if (urge !== state.urge) events.push({ kind: 'urge', amount: urge - state.urge });

    let enemyHp = state.enemyHp;
    if (move.heal !== undefined && enemyHp < state.enemyMaxHp) {
        enemyHp = Math.min(state.enemyMaxHp, enemyHp + move.heal);
        events.push({ kind: 'heal', amount: enemyHp - state.enemyHp });
    }

    const line = move.log.replaceAll('{monster}', enemy.name);
    events.push({ kind: 'log', line });

    return { state: withLog({ ...state, enemyHp, urge, rngState: random.state }, line), events };
}

/** Winning a fight halves the urge, rounded down, and says so in `line`. */
export function relieve(state: FightState, line: string): Turn {
    const urge = Math.floor(state.urge / 2);

    return {
        state: withLog({ ...state, urge }, line),
        events: [
            { kind: 'relief', amount: state.urge - urge },
            { kind: 'log', line },
        ],
    };
}

function roll(random: Prng, range: { min: number; max: number }): number {
    return range.min + random.below(range.max - range.min + 1);
}

function clampUrge(urge: number): number {
    return Math.min(MAX_URGE, Math.max(0, urge));
}

function withLog(state: FightState, line: string): FightState {
    return { ...state, log: [...state.log, line] };
}
