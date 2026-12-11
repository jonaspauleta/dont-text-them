import { describe, expect, it } from 'vite-plus/test';

import { copy, type PlayerMove } from '../game/data.ts';
import { effectiveness } from '../game/chart.ts';
import { BASE_POWER } from '../game/battle.ts';
import { COOKIE_TAPS, COUNTDOWN_MS } from '../game/session.ts';
import { parseSeedKey } from '../sprite/seed.ts';
import { manualClock } from './manual-clock.ts';
import { createGameStore, type GameStore } from './store.ts';
import { ENEMY_PAUSE_MS, IDLE_PICK_MS, REVEAL_CARD_MS, REVEAL_HOLD_MS } from './timing.ts';

const SEED_KEY = 'healing-podcast.love-bombing.situationship';
const FLAG_IDS = parseSeedKey(SEED_KEY).map((flag) => flag.id);

function open(picks?: readonly string[]) {
    const clock = manualClock();
    const store = createGameStore({ clock, random: () => 0.5, picks });
    store.start();

    return { clock, store };
}

const damage = (move: PlayerMove, defender: string) =>
    move.power === 0 ? 0 : (move.power + BASE_POWER) * effectiveness(move.type, defender as never);

/** Plays like a person: reads the offered moves and answers every wait with the time it takes. */
function playTo(store: GameStore, clock: ReturnType<typeof manualClock>, phase: string, pick: 'best' | 'worst') {
    for (let guard = 0; guard < 400 && store.view().session.phase !== phase; guard++) {
        const { session } = store.view();
        switch (session.phase) {
            case 'ex-fight':
            case 'self-round': {
                if (session.waitingFor === 'enemy') {
                    clock.advance(ENEMY_PAUSE_MS);
                    break;
                }
                const sign = pick === 'best' ? -1 : 1;
                const [move] = [...session.moves].sort(
                    (a, b) =>
                        sign * (damage(a, session.enemy!.type) - damage(b, session.enemy!.type)) || b.urge - a.urge,
                );
                store.dispatch({ type: 'move', moveId: move!.id });
                break;
            }
            case 'cookie-boss':
                store.dispatch({ type: 'cookie-tap' });
                break;
            case 'twist':
                store.dispatch({ type: 'continue' });
                break;
            case 'countdown':
                clock.advance(COUNTDOWN_MS);
                break;
            default:
                clock.advance(10_000);
        }
    }
}

describe('picking', () => {
    it('picks the rest of the flags after 6 seconds without input', () => {
        const { clock, store } = open();
        store.dispatch({ type: 'pick', flagId: FLAG_IDS[0]! });
        clock.advance(IDLE_PICK_MS - 1);
        expect(store.view().session.phase).toBe('picking');

        clock.advance(1);
        expect(store.view().session).toMatchObject({ phase: 'reveal' });
        expect(store.view().session.picked).toHaveLength(3);
        expect(store.view().session.picked[0]).toBe(FLAG_IDS[0]);
    });

    it('waits another 6 seconds after every pick and every nudge', () => {
        const { clock, store } = open();
        store.dispatch({ type: 'pick', flagId: FLAG_IDS[0]! });
        clock.advance(IDLE_PICK_MS - 1000);
        store.nudge();
        clock.advance(IDLE_PICK_MS - 1000);
        expect(store.view().session.phase).toBe('picking');
    });

    it('opens on the reveal of the monster the address names', () => {
        const { store } = open(FLAG_IDS);
        expect(store.view().session).toMatchObject({ phase: 'reveal', seedKey: SEED_KEY });
    });
});

describe('the clock behind each screen', () => {
    it('starts the fight on its own after the name card has had its time', () => {
        const { clock, store } = open(FLAG_IDS);
        clock.advance(REVEAL_HOLD_MS + REVEAL_CARD_MS - 1);
        expect(store.view().session.phase).toBe('reveal');

        clock.advance(1);
        expect(store.view().session.phase).toBe('ex-fight');
    });

    it('answers the visitor 600 ms after their move, and not before', () => {
        const { clock, store } = open(FLAG_IDS);
        store.dispatch({ type: 'continue' });
        store.dispatch({ type: 'move', moveId: store.view().session.moves[0]!.id });
        expect(store.view().session.waitingFor).toBe('enemy');

        clock.advance(ENEMY_PAUSE_MS - 1);
        expect(store.view().session.waitingFor).toBe('enemy');
        clock.advance(1);
        expect(store.view().session.waitingFor).toBe('player');
    });

    it('stops every timer when the screen goes', () => {
        const { clock, store } = open(FLAG_IDS);
        store.stop();
        clock.advance(60_000);
        expect(store.view().session.phase).toBe('reveal');
    });
});

describe('a whole session', () => {
    it('wins through the cookie boss, the twist and three self rounds, and keeps every relief line in the log', () => {
        const { clock, store } = open(FLAG_IDS);
        playTo(store, clock, 'result-win', 'best');

        const { session, log } = store.view();
        expect(session.phase).toBe('result-win');
        expect(session.cookieBoss.taps).toBe(COOKIE_TAPS);
        expect(session.flagsRemaining).toEqual([]);
        expect(log.filter((line) => copy.relief.includes(line))).toHaveLength(4);
        expect(log.filter((line) => copy.shed.includes(line))).toHaveLength(3);
        expect(log.at(-1)).toBe(copy.shed.at(-1));
    });

    it('loses to the urge, sees the draft go and the reveal after it', () => {
        const { clock, store } = open(FLAG_IDS);
        playTo(store, clock, 'lose-draft', 'worst');
        expect(store.view().session.fight!.urge).toBe(100);

        clock.advance(2500);
        expect(store.view().session.phase).toBe('lose-reveal');
        clock.advance(4500);
        expect(store.view().session.phase).toBe('result-lose');
    });

    it('returns to an empty picker on replay', () => {
        const { clock, store } = open(FLAG_IDS);
        playTo(store, clock, 'result-win', 'best');
        store.replay();

        expect(store.view()).toMatchObject({ session: { phase: 'picking', picked: [] }, log: [], resets: 0 });
        clock.advance(IDLE_PICK_MS);
        expect(store.view().session.phase).toBe('reveal');
    });
});

describe('the countdown', () => {
    const countdown = () => {
        const { clock, store } = open(FLAG_IDS);
        playTo(store, clock, 'countdown', 'best');

        return { clock, store };
    };

    it('runs out after 5 seconds and moves to the quote', () => {
        const { clock, store } = countdown();
        clock.advance(COUNTDOWN_MS - 100);
        expect(store.view().session.phase).toBe('countdown');
        expect(store.view().session.countdownMs).toBe(100);

        clock.advance(100);
        expect(store.view().session.phase).toBe('quote');
    });

    it('starts over on a touch and counts it', () => {
        const { clock, store } = countdown();
        clock.advance(3000);
        store.dispatch({ type: 'input' });
        expect(store.view()).toMatchObject({ resets: 1, session: { countdownMs: COUNTDOWN_MS } });

        clock.advance(COUNTDOWN_MS - 100);
        expect(store.view().session.phase).toBe('countdown');
        clock.advance(100);
        expect(store.view().session.phase).toBe('quote');
    });

    it('moves from the quote to the win on its own', () => {
        const { clock, store } = countdown();
        clock.advance(COUNTDOWN_MS);
        clock.advance(10_000);
        expect(store.view().session.phase).toBe('result-win');
    });
});
