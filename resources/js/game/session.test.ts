import { describe, expect, it } from 'vite-plus/test';

import { BASE_POWER, DAMAGE_ROLL } from './battle.ts';
import { copy, playerMoves } from './data.ts';
import {
    type Action,
    COOKIE_TAPS,
    COUNTDOWN_MS,
    EX_MAX_HP,
    initialSession,
    SELF_ROUND_HP,
    type SessionState,
    step,
} from './session.ts';

const KEY = ['youre-angry', 'love-bombing', 'situationship'];

const run = (state: SessionState, ...actions: Action[]) => actions.reduce(step, state);
const picked = () => run(initialSession, ...KEY.map((flagId) => ({ type: 'pick', flagId }) as const));
const exFight = () => run(picked(), { type: 'continue' });

const setFight = (state: SessionState, changes: Partial<NonNullable<SessionState['fight']>>): SessionState => ({
    ...state,
    fight: { ...state.fight!, ...changes },
});

/** The visitor's first offered move that does damage. */
const hit = (state: SessionState) =>
    step(state, { type: 'move', moveId: state.moves.find((move) => move.power > 0)!.id });

/** BLOCK changes nothing but the log, so it shows the derived fields for a hand-made state. */
const settle = (state: SessionState) => step(state, { type: 'move', moveId: 'block' });
const blocks = (count: number) => Array.from({ length: count }, () => ({ type: 'move', moveId: 'block' }) as const);

/** The urge the visitor's own move added, before any relief. */
const urgeChange = (events: SessionState['events']) =>
    events.reduce((sum, event) => sum + (event.kind === 'urge' ? event.amount : 0), 0);

const finishExFight = (state: SessionState) => run(hit(setFight(state, { enemyHp: 1 })), { type: 'continue' });
const winRound = (state: SessionState) => hit(setFight(state, { enemyHp: 1 }));
const tapCookieBoss = (state: SessionState) =>
    run(state, ...Array.from({ length: COOKIE_TAPS }, () => ({ type: 'cookie-tap' }) as const));
const selfRound = () => finishExFight(exFight());
const countdown = () => winRound(winRound(winRound(selfRound())));

describe('picking', () => {
    it('starts calm and takes three different known flags', () => {
        expect(initialSession).toMatchObject({ phase: 'picking', chaosLevel: 0 });
        const one = step(initialSession, { type: 'pick', flagId: 'love-bombing' });
        expect(one).toMatchObject({ phase: 'picking', picked: ['love-bombing'], chaosLevel: 1 });
        expect(step(one, { type: 'pick', flagId: 'love-bombing' })).toBe(one);
        expect(step(one, { type: 'pick', flagId: 'no-such-flag' })).toBe(one);
    });

    it('reveals the monster after the third flag, keyed and named from the flags', () => {
        const state = picked();
        expect(state).toMatchObject({
            phase: 'reveal',
            seedKey: 'love-bombing.situationship.youre-angry',
            flagsRemaining: ['love-bombing', 'situationship', 'youre-angry'],
            chaosLevel: 1,
        });
        expect(state.enemy).toMatchObject({ maxHp: EX_MAX_HP });
        expect(state.enemy!.name).toMatch(/^THE [A-Z]+ [A-Z-]+$/);
        expect(state.enemy!.moves.map((move) => move.id)).toEqual([
            'nine-heart-emojis',
            'no-label-needed',
            'youre-angry',
        ]);
    });

    it('picks nothing for the visitor, however long the picker waits', () => {
        const one = step(initialSession, { type: 'pick', flagId: 'mistake-list' });
        const waited = Array.from({ length: 6000 }).reduce<SessionState>(
            (state) => step(state, { type: 'tick', ms: 100 }),
            one,
        );
        expect(waited).toBe(one);
        expect(step(waited, { type: 'pick', flagId: 'hot-and-cold' }).picked).toEqual(['mistake-list', 'hot-and-cold']);
    });
});

describe('the ex fight', () => {
    it('starts after the reveal with four moves on offer and the urge at zero', () => {
        const state = exFight();
        expect(state).toMatchObject({ phase: 'ex-fight', waitingFor: 'player', chaosLevel: 1 });
        expect(state.moves).toHaveLength(4);
        expect(state.fight).toMatchObject({ enemyHp: EX_MAX_HP, urge: 0, turn: 0 });
    });

    it('alternates turns and ignores actions out of turn', () => {
        const state = exFight();
        expect(step(state, { type: 'enemy-turn' })).toBe(state);
        const moved = hit(state);
        expect(moved.waitingFor).toBe('enemy');
        expect(moved.fight!.enemyHp).toBeLessThan(EX_MAX_HP);
        expect(hit(moved)).toBe(moved);
        const answered = step(moved, { type: 'enemy-turn' });
        expect(answered.waitingFor).toBe('player');
        expect(answered.events.at(-1)).toMatchObject({ kind: 'log' });
    });

    it('refuses a move that is not on offer, and lets BLOCK only say its line', () => {
        const state = exFight();
        const offered = new Set(state.moves.map((move) => move.id));
        const absent = ['therapy', 'sleep', 'k', 'self-respect', 'grey-rock'].find((id) => !offered.has(id))!;
        expect(step(state, { type: 'move', moveId: absent })).toBe(state);
        const blocked = settle(state);
        expect(blocked).toMatchObject({ waitingFor: 'player', events: [{ kind: 'log', line: "You're not ready." }] });
        expect(blocked.fight!.turn).toBe(0);
    });

    it('raises the chaos level from 1 to 4 by the time a third of the ex is gone', () => {
        const levels = [1, 8 / 9, 7 / 9, 2 / 3].map(
            (share) => run(setFight(exFight(), { enemyHp: Math.floor(EX_MAX_HP * share) }), ...blocks(3)).chaosLevel,
        );
        expect(levels).toEqual([1, 2, 3, 4]);
    });

    it('climbs one level per action, so no level is skipped', () => {
        const states = blocks(4).reduce<SessionState[]>(
            (seen, action) => [...seen, step(seen.at(-1)!, action)],
            [setFight(exFight(), { enemyHp: EX_MAX_HP * 0.55 })],
        );
        expect(states.slice(1).map((state) => state.chaosLevel)).toEqual([2, 3, 4, 4]);
    });

    it('reaches each level through moves and keeps the highest one through heals', () => {
        const before = run(setFight(exFight(), { enemyHp: (EX_MAX_HP * 2) / 3 + 1 }), ...blocks(2));
        expect(before.chaosLevel).toBe(3);
        // COLD SHOWER hits for at most 140, so the ex stays above half health and the cookie boss waits.
        const shower = playerMoves.find((move) => move.id === 'cold-shower')!;
        const pressed = step(
            { ...before, moves: [shower, ...before.moves.slice(1)] },
            { type: 'move', moveId: shower.id },
        );
        expect(pressed).toMatchObject({ phase: 'ex-fight', chaosLevel: 4 });
        const healed = settle(setFight(pressed, { enemyHp: EX_MAX_HP }));
        expect(healed.chaosLevel).toBe(4);
    });
});

describe('the cookie boss', () => {
    const atHalf = () => hit(setFight({ ...exFight(), chaosLevel: 4 }, { enemyHp: EX_MAX_HP / 2 + 1, urge: 30 }));

    it('interrupts the ex fight once, when the ex first falls to half health', () => {
        const state = atHalf();
        expect(state).toMatchObject({ phase: 'cookie-boss', chaosLevel: 4, cookieBoss: { seen: true, taps: 0 } });
        expect(hit(state)).toBe(state);
    });

    it('arrives after level 4, because no hit reaches from a third of the ex lost to half', () => {
        const biggestHit = Math.max(
            ...playerMoves
                .filter((move) => !move.disabled && move.power > 0)
                .map((move) => Math.floor(((move.power + BASE_POWER) * 2 * DAMAGE_ROLL.max) / 100)),
        );
        expect(biggestHit).toBeLessThan(EX_MAX_HP / 2 - EX_MAX_HP / 3);
    });

    it('falls after seven taps and gives the ex fight back exactly as it was', () => {
        const state = atHalf();
        const sixTaps = run(state, ...Array.from({ length: COOKIE_TAPS - 1 }, () => ({ type: 'cookie-tap' }) as const));
        expect(sixTaps).toMatchObject({ phase: 'cookie-boss', cookieBoss: { taps: 6 } });
        const resumed = step(sixTaps, { type: 'cookie-tap' });
        expect(resumed).toMatchObject({ phase: 'ex-fight', waitingFor: 'enemy', chaosLevel: 5 });
        expect(resumed.fight).toEqual(state.fight);
        expect(resumed.moves).toEqual(state.moves);
    });

    it('reports each tap as a rejected banner, and the seventh as the banner falling', () => {
        let state = atHalf();
        for (let tap = 1; tap <= COOKIE_TAPS; tap++) {
            state = step(state, { type: 'cookie-tap' });
            const fell = tap === COOKIE_TAPS ? [{ kind: 'banner-defeated' }] : [];
            expect(state.events, `tap ${tap}`).toEqual([{ kind: 'reject' }, ...fell]);
        }
        expect(state.phase).toBe('ex-fight');
    });

    it('does not come back for the rest of the fight', () => {
        const resumed = run(tapCookieBoss(atHalf()), { type: 'enemy-turn' });
        const lower = hit(setFight(resumed, { enemyHp: EX_MAX_HP / 4 }));
        expect(lower.phase).toBe('ex-fight');
    });
});

describe('the twist and the self rounds', () => {
    it('shows the twist when the ex falls, then fights the visitor with the urge carried over', () => {
        const twist = hit(setFight(exFight(), { enemyHp: 1, urge: 40 }));
        expect(twist).toMatchObject({ phase: 'twist', chaosLevel: 5 });
        const round = step(twist, { type: 'continue' });
        expect(round).toMatchObject({ phase: 'self-round', round: 1, chaosLevel: 5, waitingFor: 'player' });
        expect(round.enemy).toMatchObject({ name: copy.selfNames[0], maxHp: SELF_ROUND_HP[0] });
        expect(round.fight!.urge).toBe(twist.fight!.urge);
        expect(round.moves).toHaveLength(4);
    });

    it('halves the urge after every won fight, with a line the visitor sees', () => {
        const twist = hit(setFight(exFight(), { enemyHp: 1, urge: 41 }));
        const before = 41 + urgeChange(twist.events);
        expect(twist.fight!.urge).toBe(Math.floor(before / 2));
        expect(twist.events).toContainEqual({ kind: 'relief', amount: before - Math.floor(before / 2) });
        expect(twist.events).toContainEqual({ kind: 'log', line: copy.relief[0] });

        const round = run(twist, { type: 'continue' });
        const next = hit(setFight(round, { enemyHp: 1, urge: 30 }));
        expect(next.events).toContainEqual({ kind: 'log', line: copy.relief[1] });
        expect(next.fight!.urge).toBe(Math.floor((30 + urgeChange(next.events)) / 2));
    });

    it('sheds one flag per win in seed order, with weaker opponents and less chaos each round', () => {
        const first = selfRound();
        const second = winRound(first);
        const third = winRound(second);
        const done = winRound(third);

        expect([first, second, third].map((state) => state.round)).toEqual([1, 2, 3]);
        expect([first, second, third].map((state) => state.chaosLevel)).toEqual([5, 3, 1]);
        expect([first, second, third].map((state) => state.enemy!.maxHp)).toEqual([...SELF_ROUND_HP]);
        expect(SELF_ROUND_HP[0]).toBeGreaterThan(SELF_ROUND_HP[1]);
        expect(SELF_ROUND_HP[1]).toBeGreaterThan(SELF_ROUND_HP[2]);
        expect([first, second, third, done].map((state) => state.flagsRemaining)).toEqual([
            ['love-bombing', 'situationship', 'youre-angry'],
            ['situationship', 'youre-angry'],
            ['youre-angry'],
            [],
        ]);
        expect(second.events.at(-1)).toEqual({ kind: 'shed', flagId: 'love-bombing' });
        expect(third.enemy!.moves.map((move) => move.id)).toEqual(['youre-angry']);
        expect(done).toMatchObject({ phase: 'countdown', chaosLevel: 0, countdownMs: COUNTDOWN_MS });
    });

    it('names the three rounds with the three self names, in order', () => {
        const first = selfRound();
        const second = winRound(first);
        const third = winRound(second);

        expect(copy.selfNames).toHaveLength(SELF_ROUND_HP.length);
        expect([first, second, third].map((state) => state.enemy!.name)).toEqual(copy.selfNames);
        expect(second.enemy!.name).toBe('YOU 2.0 (NO NEW FEATURES)');
    });
});

describe('the countdown and the win', () => {
    it('counts down on ticks and resets on input', () => {
        const ticked = step(countdown(), { type: 'tick', ms: 3000 });
        expect(ticked).toMatchObject({ phase: 'countdown', countdownMs: 2000 });
        expect(step(ticked, { type: 'input' })).toMatchObject({ phase: 'countdown', countdownMs: COUNTDOWN_MS });
    });

    it('moves to the quote after five seconds and to the result after it', () => {
        const quote = run(countdown(), { type: 'tick', ms: 4999 }, { type: 'tick', ms: 1 });
        expect(quote).toMatchObject({ phase: 'quote', chaosLevel: 0 });
        const result = step(quote, { type: 'continue' });
        expect(result).toMatchObject({ phase: 'result-win', chaosLevel: 0 });
        expect(step(result, { type: 'continue' })).toBe(result);
    });

    it('ignores a tick that is negative or not a number', () => {
        const ticked = step(countdown(), { type: 'tick', ms: 3000 });
        for (const ms of [-1, -5000, Number.NaN, Number.NEGATIVE_INFINITY]) {
            expect(step(ticked, { type: 'tick', ms }), String(ms)).toBe(ticked);
        }
        expect(step(ticked, { type: 'tick', ms: 0 })).toBe(ticked);
    });
});

describe('losing', () => {
    const urgeUp = (state: SessionState) => step(setFight(state, { urge: 99 }), { type: 'enemy-turn' });

    it('drafts, reveals and ends from the ex fight when the urge reaches 100', () => {
        const draft = urgeUp(hit(exFight()));
        expect(draft).toMatchObject({ phase: 'lose-draft', chaosLevel: 0 });
        expect(draft.fight!.urge).toBe(100);
        const reveal = step(draft, { type: 'continue' });
        expect(reveal.phase).toBe('lose-reveal');
        expect(step(reveal, { type: 'continue' }).phase).toBe('result-lose');
    });

    it('loses from a self round too', () => {
        expect(urgeUp(hit(selfRound())).phase).toBe('lose-draft');
    });

    it("loses on the visitor's own move when it pushes the urge to 100", () => {
        const fight = setFight(exFight(), { urge: 90 });
        const draft = playerMoves.find((move) => move.id === 'drunk-draft')!;
        const state = { ...fight, moves: [draft, ...fight.moves.slice(1)] };
        expect(step(state, { type: 'move', moveId: draft.id })).toMatchObject({
            phase: 'lose-draft',
            fight: { urge: 100 },
        });
    });
});

describe('a move that ends the fight both ways', () => {
    const both = (state: SessionState) => {
        const fight = setFight(state, { enemyHp: 1, urge: 90 });
        const draft = playerMoves.find((move) => move.id === 'drunk-draft')!;
        return step({ ...fight, moves: [draft, ...fight.moves.slice(1)] }, { type: 'move', moveId: draft.id });
    };

    it('loses the ex fight with no relief when the urge reaches 100 on the finishing blow', () => {
        const state = both(exFight());
        expect(state).toMatchObject({ phase: 'lose-draft', fight: { enemyHp: 0, urge: 100 } });
        expect(state.events.some((event) => event.kind === 'relief')).toBe(false);
    });

    it('loses a self round the same way', () => {
        expect(both(selfRound())).toMatchObject({ phase: 'lose-draft', fight: { urge: 100 } });
    });
});

describe('determinism', () => {
    it('replays the same session from the same flags and actions', () => {
        const play = () => {
            let state = exFight();
            for (let i = 0; i < 6 && state.phase === 'ex-fight'; i++) {
                state = run(state, { type: 'move', moveId: state.moves[i % 4]!.id }, { type: 'enemy-turn' });
            }
            return state;
        };
        expect(play()).toEqual(play());
    });
});
