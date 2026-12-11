import { sprite } from '../sprite/data.ts';
import { dominantTypes } from '../sprite/generate.ts';
import { monsterName } from '../sprite/name.ts';
import { seedFrom } from '../sprite/prng.ts';
import { buildSeedKey, parseSeedKey } from '../sprite/seed.ts';
import {
    type BattleEvent,
    type Enemy,
    enemyMove,
    type FightState,
    isLost,
    isWon,
    playerMove,
    relieve,
    startFight,
} from './battle.ts';
import { copy, enemyMoves, type Flag, flags, type PlayerMove, playerMoves } from './data.ts';
import { drawMoveset } from './moveset.ts';
import { addFlag, completePicks, FLAGS_TO_PICK } from './picking.ts';

/** The randomness stream the fights draw from (see `seedFrom`). */
export const BATTLE_STREAM = 'battle';
export const EX_MAX_HP = 1500;
/** Each self round's opponent has less health than the last. */
export const SELF_ROUND_HP = [440, 436, 424] as const;
export const COOKIE_TAPS = 7;
export const COUNTDOWN_MS = 5000;

export type Phase =
    | 'picking'
    | 'reveal'
    | 'ex-fight'
    | 'cookie-boss'
    | 'twist'
    | 'self-round'
    | 'countdown'
    | 'quote'
    | 'result-win'
    | 'lose-draft'
    | 'lose-reveal'
    | 'result-lose';

export type Action =
    | { readonly type: 'pick'; readonly flagId: string }
    /** The visitor sat idle: the rest of the flags are drawn from `seed`. */
    | { readonly type: 'idle-timeout'; readonly seed: number }
    /** Moves past a screen that only shows something: reveal, twist, quote and the losing screens. */
    | { readonly type: 'continue' }
    | { readonly type: 'move'; readonly moveId: string }
    | { readonly type: 'enemy-turn' }
    | { readonly type: 'cookie-tap' }
    | { readonly type: 'input' }
    | { readonly type: 'tick'; readonly ms: number };

export type SessionEvent =
    | BattleEvent
    | { readonly kind: 'shed'; readonly flagId: string }
    /** A tap on the cookie banner's REJECT ALL that counted. */
    | { readonly kind: 'reject' }
    /** The seventh tap: the banner is caught and the ex fight resumes. */
    | { readonly kind: 'banner-defeated' };

export interface SessionState {
    readonly phase: Phase;
    readonly picked: readonly string[];
    readonly seedKey: string | null;
    readonly enemy: Enemy | null;
    readonly fight: FightState | null;
    /** The four moves on offer. */
    readonly moves: readonly PlayerMove[];
    readonly waitingFor: 'player' | 'enemy';
    /** 0 during the ex fight, then 1 to 3. */
    readonly round: number;
    /** The visitor's flags still on their own monster, in seed key order. */
    readonly flagsRemaining: readonly string[];
    readonly cookieBoss: { readonly seen: boolean; readonly taps: number };
    readonly countdownMs: number;
    readonly chaosLevel: number;
    /** What the last action did, for the screen to show. */
    readonly events: readonly SessionEvent[];
}

const flagsById = new Map(flags.map((flag) => [flag.id, flag]));
const enemyMovesById = new Map(enemyMoves.map((move) => [move.id, move]));
const playerMovesById = new Map(playerMoves.map((move) => [move.id, move]));

export const initialSession: SessionState = {
    phase: 'picking',
    picked: [],
    seedKey: null,
    enemy: null,
    fight: null,
    moves: [],
    waitingFor: 'player',
    round: 0,
    flagsRemaining: [],
    cookieBoss: { seen: false, taps: 0 },
    countdownMs: COUNTDOWN_MS,
    chaosLevel: 0,
    events: [],
};

/** The whole session as a pure reducer. An action the current phase does not take returns the same state. */
export function step(state: SessionState, action: Action): SessionState {
    const next = transition(state, action);

    return next === state ? state : { ...next, chaosLevel: chaosLevel(next, state.chaosLevel) };
}

function transition(state: SessionState, action: Action): SessionState {
    switch (state.phase) {
        case 'picking':
            if (action.type === 'pick') return pick(state, action.flagId);
            if (action.type === 'idle-timeout') return autoPick(state, action.seed);
            return state;
        case 'reveal':
            return action.type === 'continue' ? startExFight(state) : state;
        case 'ex-fight':
        case 'self-round':
            if (action.type === 'move' && state.waitingFor === 'player') return visitorTurn(state, action.moveId);
            if (action.type === 'enemy-turn' && state.waitingFor === 'enemy') return opponentTurn(state);
            return state;
        case 'cookie-boss':
            return action.type === 'cookie-tap' ? tapCookieBoss(state) : state;
        case 'twist':
            return action.type === 'continue' ? startSelfRound(state, 1, []) : state;
        case 'countdown':
            if (action.type === 'input') return { ...state, countdownMs: COUNTDOWN_MS, events: [] };
            if (action.type === 'tick') return tick(state, action.ms);
            return state;
        case 'quote':
            return action.type === 'continue' ? { ...state, phase: 'result-win', events: [] } : state;
        case 'lose-draft':
            return action.type === 'continue' ? { ...state, phase: 'lose-reveal', events: [] } : state;
        case 'lose-reveal':
            return action.type === 'continue' ? { ...state, phase: 'result-lose', events: [] } : state;
        case 'result-win':
        case 'result-lose':
            return state;
    }
}

function pick(state: SessionState, flagId: string): SessionState {
    const picked = addFlag(state.picked, flagId);

    return picked === state.picked ? state : withPicked(state, picked);
}

function autoPick(state: SessionState, seed: number): SessionState {
    return withPicked(state, completePicks(state.picked, seed));
}

function withPicked(state: SessionState, picked: readonly string[]): SessionState {
    if (picked.length < FLAGS_TO_PICK) return { ...state, picked, events: [] };

    const seedKey = buildSeedKey(picked);
    const keyFlags = parseSeedKey(seedKey);

    return {
        ...state,
        phase: 'reveal',
        picked,
        seedKey,
        enemy: opponent(monsterName(seedKey).name, keyFlags, EX_MAX_HP),
        flagsRemaining: keyFlags.map((flag) => flag.id),
        events: [],
    };
}

function startExFight(state: SessionState): SessionState {
    const enemy = state.enemy!;
    const fight = startFight(enemy, 0, seedFrom(state.seedKey!, sprite.version, BATTLE_STREAM));

    return offerMoves({ ...state, phase: 'ex-fight', fight, events: [] });
}

function visitorTurn(state: SessionState, moveId: string): SessionState {
    const move = playerMovesById.get(moveId);
    if (move === undefined || !(move.disabled || state.moves.includes(move))) return state;

    const turn = playerMove(state.fight!, move, state.enemy!);
    if (move.disabled) return { ...state, fight: turn.state, events: turn.events };

    const after = { ...state, fight: turn.state, events: turn.events, waitingFor: 'enemy' as const };
    // A finishing blow that also fills the urge is a loss: the draft is already written.
    if (isLost(turn.state)) return { ...after, phase: 'lose-draft' };
    if (isWon(turn.state)) {
        const won = withRelief(after);
        return state.phase === 'ex-fight' ? { ...won, phase: 'twist' } : winRound(won);
    }
    const halfDown = turn.state.enemyHp * 2 <= turn.state.enemyMaxHp;
    if (state.phase === 'ex-fight' && !state.cookieBoss.seen && halfDown) {
        return { ...after, phase: 'cookie-boss', cookieBoss: { seen: true, taps: 0 } };
    }

    return after;
}

function opponentTurn(state: SessionState): SessionState {
    const turn = enemyMove(state.fight!, state.enemy!);
    const after = { ...state, fight: turn.state, events: turn.events };
    if (isLost(turn.state)) return { ...after, phase: 'lose-draft' };

    return offerMoves(after);
}

/** The urge halves after every won fight. The ex fight's line is the first, each self round takes the next. */
function withRelief(state: SessionState): SessionState {
    const line = copy.relief[state.round % copy.relief.length]!;
    const relief = relieve(state.fight!, line);

    return { ...state, fight: relief.state, events: [...state.events, ...relief.events] };
}

function tapCookieBoss(state: SessionState): SessionState {
    const taps = state.cookieBoss.taps + 1;
    const cookieBoss = { seen: true, taps };

    const caught = taps >= COOKIE_TAPS;
    const events = caught
        ? [{ kind: 'reject' as const }, { kind: 'banner-defeated' as const }]
        : [{ kind: 'reject' as const }];

    return { ...state, phase: caught ? 'ex-fight' : 'cookie-boss', cookieBoss, events };
}

/** A self round won: the first flag left, in seed order, is shed. */
function winRound(state: SessionState): SessionState {
    const [shed, ...flagsRemaining] = state.flagsRemaining;
    const events = [...state.events, { kind: 'shed' as const, flagId: shed! }];
    if (state.round === SELF_ROUND_HP.length) {
        return { ...state, phase: 'countdown', flagsRemaining, countdownMs: COUNTDOWN_MS, events };
    }

    return startSelfRound({ ...state, flagsRemaining }, state.round + 1, events);
}

function startSelfRound(state: SessionState, round: number, events: readonly SessionEvent[]): SessionState {
    const remaining = state.flagsRemaining.map((id) => flagsById.get(id)!);
    // The self names run from the roughest to the best: each round takes the better of its pair.
    const name = copy.selfNames[Math.min(copy.selfNames.length - 1, round * 2 - 1)]!;
    const allFlags = parseSeedKey(state.seedKey!);
    const enemy = { ...opponent(name, allFlags, SELF_ROUND_HP[round - 1]!), moves: movesOf(remaining) };
    const fight = startFight(enemy, state.fight!.urge, state.fight!.rngState);

    return offerMoves({ ...state, phase: 'self-round', round, enemy, fight, events });
}

function tick(state: SessionState, ms: number): SessionState {
    // A clock that stepped back or gave no number has not run the countdown down, and has not lengthened it either.
    if (!(ms > 0)) return state;
    const countdownMs = Math.max(0, state.countdownMs - ms);

    return { ...state, phase: countdownMs === 0 ? 'quote' : 'countdown', countdownMs, events: [] };
}

function offerMoves(state: SessionState): SessionState {
    const fight = state.fight!;
    const { moves, rngState } = drawMoveset(fight.rngState, state.enemy!.type);

    return { ...state, fight: { ...fight, rngState }, moves, waitingFor: 'player' };
}

/** The monster of three flags: its type is the body's type, and it uses its flags' moves. */
function opponent(name: string, keyFlags: readonly Flag[], maxHp: number): Enemy {
    const [type] = dominantTypes(keyFlags.map((flag) => flag.type));

    return { name, type, maxHp, moves: movesOf(keyFlags) };
}

function movesOf(keyFlags: readonly Flag[]) {
    return keyFlags.map((flag) => enemyMovesById.get(flag.enemyMove)!);
}

/**
 * The spec's session table: 1 while picking, 1 to 4 across the ex fight, 4 for the cookie boss, then 5, 3, 1, 0. In the ex
 * fight the level follows each ninth of health lost, one level per action so none is skipped, and a heal never lowers it.
 * Level 4 comes with a third lost, more than one hit before the ex can fall to half and bring on the cookie boss.
 */
function chaosLevel(state: SessionState, previous: number): number {
    switch (state.phase) {
        case 'picking':
            return state.picked.length === 0 ? 0 : 1;
        case 'reveal':
            return 1;
        case 'ex-fight': {
            if (state.cookieBoss.taps >= COOKIE_TAPS) return 5;
            const fight = state.fight!;
            const ninthsLost = Math.floor(((fight.enemyMaxHp - fight.enemyHp) * 9) / fight.enemyMaxHp);
            const target = Math.min(4, 1 + ninthsLost);
            return target > previous ? previous + 1 : previous;
        }
        case 'cookie-boss':
            return 4;
        case 'twist':
            return 5;
        case 'self-round':
            return [5, 3, 1][state.round - 1]!;
        default:
            return 0;
    }
}
