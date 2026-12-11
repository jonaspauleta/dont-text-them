import { Prng } from '../sprite/prng.ts';
import type { Action, SessionState } from '../game/session.ts';
import type { Game } from './game.ts';
import { manualClock } from './manual-clock.ts';
import { createGameStore } from './store.ts';

/** What a browser test can reach at `window.__game` when the address has `?test=1`. */
export interface TestHooks {
    readonly state: SessionState;
    /** Every log line so far. */
    readonly log: readonly string[];
    readonly dispatch: (action: Action) => void;
    /** Moves the game's clock forward, running every timer that falls due. */
    readonly advance: (ms: number) => void;
}

declare global {
    interface Window {
        __game?: TestHooks;
    }
}

/** A game whose time stands still until a test moves it, and whose random draws repeat from run to run. */
export function openTestGame(picks: readonly string[]): Game {
    const clock = manualClock();
    const random = new Prng(1);
    const store = createGameStore({ clock, random: () => random.next() / 2 ** 32, picks });
    window.__game = {
        get state() {
            return store.view().session;
        },
        get log() {
            return store.view().log;
        },
        dispatch: store.dispatch,
        advance: clock.advance,
    };

    return { store, clock };
}
