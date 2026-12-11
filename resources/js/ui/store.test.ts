import { describe, expect, it } from 'vite-plus/test';

import { copy, type PlayerMove } from '../game/data.ts';
import { effectiveness } from '../game/chart.ts';
import { BASE_POWER } from '../game/battle.ts';
import { COOKIE_TAPS, COUNTDOWN_MS } from '../game/session.ts';
import { parseSeedKey } from '../sprite/seed.ts';
import { manualClock } from './manual-clock.ts';
import { createGameStore, type GameStore } from './store.ts';
import { attackLine, defeatLine, NO_COOKIES_LINE, rejectLine } from './lines.ts';
import { DEFEAT_BEAT_MS, ENEMY_PAUSE_MS, REVEAL_CARD_MS, REVEAL_HOLD_MS, TICK_MS } from './timing.ts';

const SEED_KEY = 'healing-podcast.love-bombing.situationship';
const FLAG_IDS = parseSeedKey(SEED_KEY).map((flag) => flag.id);

function open(picks: readonly string[] = FLAG_IDS) {
    const clock = manualClock();
    const store = createGameStore({ clock, picks });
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

describe('the clock behind each screen', () => {
    it('opens on the reveal of the monster the flags make', () => {
        const { store } = open();
        expect(store.view().session).toMatchObject({ phase: 'reveal', seedKey: SEED_KEY });
        expect(store.view()).toMatchObject({ revealed: false, lastAction: 'pick' });
    });

    it('holds the name card for 700 ms from the moment the screen starts', () => {
        const { clock, store } = open();
        clock.advance(REVEAL_HOLD_MS - 1);
        expect(store.view().revealed).toBe(false);

        clock.advance(1);
        expect(store.view().revealed).toBe(true);
    });

    it('does not count the hold before the screen starts', () => {
        const clock = manualClock();
        const store = createGameStore({ clock, picks: FLAG_IDS });
        clock.advance(10_000);
        store.start();
        clock.advance(REVEAL_HOLD_MS - 1);

        expect(store.view().revealed).toBe(false);
        expect(store.view().session.phase).toBe('reveal');
    });

    it('does not repeat the pick when the card shows, so the screen does not snap twice', () => {
        const { clock, store } = open();
        const { version } = store.view();
        clock.advance(REVEAL_HOLD_MS);

        expect(store.view().version).toBe(version);
    });

    it('starts the fight on its own after the name card has had its time', () => {
        const { clock, store } = open();
        clock.advance(REVEAL_HOLD_MS + REVEAL_CARD_MS - 1);
        expect(store.view().session.phase).toBe('reveal');

        clock.advance(1);
        expect(store.view().session.phase).toBe('ex-fight');
    });

    it('answers the visitor 600 ms after their move, and not before', () => {
        const { clock, store } = open();
        store.dispatch({ type: 'continue' });
        store.dispatch({ type: 'move', moveId: store.view().session.moves[0]!.id });
        expect(store.view().session.waitingFor).toBe('enemy');

        clock.advance(ENEMY_PAUSE_MS - 1);
        expect(store.view().session.waitingFor).toBe('enemy');
        clock.advance(1);
        expect(store.view().session.waitingFor).toBe('player');
    });

    it('stops every timer when the screen goes', () => {
        const { clock, store } = open();
        store.stop();
        clock.advance(60_000);
        expect(store.view().session.phase).toBe('reveal');
    });
});

describe('a whole session', () => {
    it('wins through the cookie boss, the twist and three self rounds, and says every relief line in the log', () => {
        const { clock, store } = open();
        const said = new Set<string>();
        store.subscribe(() => store.view().log.forEach((line) => said.add(line)));
        playTo(store, clock, 'result-win', 'best');

        const { session, log } = store.view();
        expect(session.phase).toBe('result-win');
        expect(session.cookieBoss.taps).toBe(COOKIE_TAPS);
        expect(session.flagsRemaining).toEqual([]);
        expect(copy.relief.every((line) => said.has(line))).toBe(true);
        expect(copy.shed.filter((line) => said.has(line)).length).toBeGreaterThanOrEqual(3);
        expect(log.at(-1)).toBe(copy.shed.at(-1));
    });

    it('loses to the urge, sees the draft go and the reveal after it', () => {
        const { clock, store } = open();
        playTo(store, clock, 'lose-draft', 'worst');
        expect(store.view().session.fight!.urge).toBe(100);

        clock.advance(2500);
        expect(store.view().session.phase).toBe('lose-reveal');
        clock.advance(4500);
        expect(store.view().session.phase).toBe('result-lose');
    });
});

describe('the countdown', () => {
    const countdown = () => {
        const { clock, store } = open();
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

    it('counts the five seconds from a touch between two ticks, not from the tick before it', () => {
        const { clock, store } = countdown();
        clock.advance(3 * TICK_MS + TICK_MS / 2);
        store.dispatch({ type: 'input' });

        clock.advance(COUNTDOWN_MS - 1);
        expect(store.view().session.phase).toBe('countdown');
        clock.advance(1);
        expect(store.view().session.phase).toBe('quote');
    });

    it('moves from the quote to the win on its own', () => {
        const { clock, store } = countdown();
        clock.advance(COUNTDOWN_MS);
        clock.advance(10_000);
        expect(store.view().session.phase).toBe('result-win');
    });
});

describe('the log', () => {
    it('keeps the two lines the screen shows, however often BLOCK is tapped', () => {
        const { clock, store } = open();
        clock.advance(REVEAL_HOLD_MS);
        store.dispatch({ type: 'continue' });
        for (let tap = 0; tap < 50; tap++) store.dispatch({ type: 'move', moveId: 'block' });

        expect(store.view().log).toEqual(["You're not ready.", "You're not ready."]);
        store.dispatch({ type: 'move', moveId: store.view().session.moves[0]!.id });
        clock.advance(ENEMY_PAUSE_MS);
        expect(store.view().log).toHaveLength(2);
    });
});

describe('the cookie boss in the log', () => {
    const atBanner = () => {
        const { clock, store } = open();
        playTo(store, clock, 'cookie-boss', 'best');

        return { clock, store };
    };

    it('logs each escape: its reject line, then the attack that answers it, in the order the banner runs them', () => {
        const { store } = atBanner();
        for (let tap = 1; tap < COOKIE_TAPS; tap++) {
            store.dispatch({ type: 'cookie-tap' });
            expect(store.view().log, `tap ${tap}`).toEqual([rejectLine(SEED_KEY, tap), attackLine(SEED_KEY, tap)]);
        }
    });

    it('says the defeat line alone, then that the banner sets no cookie, and only then lets the ex answer', () => {
        const { clock, store } = atBanner();
        for (let tap = 1; tap <= COOKIE_TAPS; tap++) store.dispatch({ type: 'cookie-tap' });
        const caught = store.view().log;

        expect(store.view().session.phase).toBe('ex-fight');
        expect(caught.at(-1)).toBe(defeatLine(SEED_KEY));
        clock.advance(DEFEAT_BEAT_MS - 1);
        expect(store.view().log).toEqual(caught);

        clock.advance(1);
        expect(store.view().log).toEqual([defeatLine(SEED_KEY), NO_COOKIES_LINE]);
        // The ex's usual pause is long gone, and it still waits: both lines stay readable in the log.
        clock.advance(DEFEAT_BEAT_MS - 1);
        expect(store.view()).toMatchObject({ session: { waitingFor: 'enemy' } });
        expect(store.view().log).toEqual([defeatLine(SEED_KEY), NO_COOKIES_LINE]);

        clock.advance(1);
        expect(store.view().session.waitingFor).toBe('player');
        expect(store.view().log.at(-1)).not.toBe(NO_COOKIES_LINE);
    });
});

describe('the time played', () => {
    it('runs from the start of the ex fight to the start of the countdown, and not a moment more', () => {
        const { clock, store } = open();
        clock.advance(REVEAL_HOLD_MS);
        expect(store.view().playedMs).toBeNull();
        store.dispatch({ type: 'continue' });
        const began = clock.now();
        expect(store.view().startedAt).toBe(began);

        clock.advance(40_000);
        playTo(store, clock, 'countdown', 'best');
        const { playedMs } = store.view();
        expect(playedMs).toBe(clock.now() - began);

        clock.advance(COUNTDOWN_MS + 3000);
        expect(store.view().playedMs).toBe(playedMs);
    });

    it('ends at the draft in a loss', () => {
        const { clock, store } = open();
        store.dispatch({ type: 'continue' });
        const began = clock.now();
        playTo(store, clock, 'lose-draft', 'worst');

        expect(store.view().playedMs).toBe(clock.now() - began);
    });
});

describe('the name card while a name is typed', () => {
    const atCard = () => {
        const { clock, store } = open();
        clock.advance(REVEAL_HOLD_MS);

        return { clock, store };
    };

    it('does not start the fight while it is held, however long', () => {
        const { clock, store } = atCard();
        store.holdReveal(true);
        clock.advance(60_000);

        expect(store.view().session.phase).toBe('reveal');
    });

    it('gives the whole time again when it is let go', () => {
        const { clock, store } = atCard();
        clock.advance(REVEAL_CARD_MS - 1);
        store.holdReveal(true);
        store.holdReveal(false);

        clock.advance(REVEAL_CARD_MS - 1);
        expect(store.view().session.phase).toBe('reveal');
        clock.advance(1);
        expect(store.view().session.phase).toBe('ex-fight');
    });

    it('is not a way to hold the hold: before the card shows there is nothing to wait for', () => {
        const { clock, store } = open();
        store.holdReveal(true);
        clock.advance(REVEAL_HOLD_MS + REVEAL_CARD_MS);

        expect(store.view().session.phase).toBe('ex-fight');
    });
});
