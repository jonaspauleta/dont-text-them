import { Prng } from '../sprite/prng.ts';
import { type Action, initialSession, type SessionState } from '../game/session.ts';
import { manualClock } from './manual-clock.ts';
import type { Setup } from './setup.ts';
import type { GameStore } from './store.ts';

/**
 * What a browser test can reach at `window.__game` when the address has `?test=1`. The state is the picker's until the
 * fight's code has arrived and started the session, so a test that wants the reveal waits for the phase to change.
 */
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

/**
 * A game whose time stands still until a test moves it, and whose random draws repeat from run to run. The hooks follow
 * the game from the picker, through the fight's store once it exists, and back to the picker on replay.
 */
export function openTestSetup(): Setup {
    const clock = manualClock();
    const random = new Prng(1);
    let picked: readonly string[] = [];
    let act: (action: Action) => void = () => {};
    let store: GameStore | null = null;

    window.__game = {
        get state() {
            return store?.view().session ?? { ...initialSession, picked };
        },
        get log() {
            return store?.view().log ?? [];
        },
        dispatch: (action) => (store?.dispatch ?? act)(action),
        advance: clock.advance,
    };

    return {
        clock,
        random: () => random.next() / 2 ** 32,
        bridge: {
            picking(flags, actOn) {
                picked = flags;
                act = actOn;
            },
            playing(playing) {
                store = playing;
            },
        },
    };
}
