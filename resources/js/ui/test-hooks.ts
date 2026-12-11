import type { EffectEvent } from '../chaos/events.ts';
import { createGovernor, type GovernorStats } from '../chaos/governor.ts';
import { FLAGS_TO_PICK } from '../game/picking.ts';
import { type Action, initialSession, type SessionState, step } from '../game/session.ts';
import { Prng } from '../sprite/prng.ts';
import { manualClock } from './manual-clock.ts';
import type { Setup } from './setup.ts';
import type { GameStore } from './store.ts';

/**
 * What a browser test can reach at `window.__game` when the address has `?test=1`. The state is the picker's until the
 * fight's code has arrived and started the session, so a test that wants the reveal waits for the phase to change.
 */
export interface TestHooks {
    readonly state: SessionState;
    /** The picker or the fight has taken over `dispatch`: before this, an action goes nowhere. */
    readonly ready: boolean;
    readonly dispatch: (action: Action) => void;
    /** Moves the game's clock forward, running every timer that falls due. */
    readonly advance: (ms: number) => void;
    /** Lands `count` super effective hits on the effects at this very instant, without touching the game's state. */
    readonly fire: (count: number) => void;
    /** What the governor reports now: the flashes of the last second, the live particles and the frame rate. */
    readonly stats: GovernorStats;
    /** How long the fights took, in milliseconds on the game's clock, once they are over; null before. */
    readonly played: number | null;
    /** The game's time now, in milliseconds on its clock. */
    readonly now: number;
}

declare global {
    interface Window {
        __game?: TestHooks;
    }
}

/**
 * The state of a picker with `picked` in it, as the reducer has it. Once the last flag is in the reducer moves on to the
 * reveal, but the fight has not started then, so the hooks keep calling it picking until its store takes over.
 */
function pickerState(picked: readonly string[]): SessionState {
    const replayed = picked.reduce((state, flagId) => step(state, { type: 'pick', flagId }), initialSession);

    return picked.length < FLAGS_TO_PICK ? replayed : { ...initialSession, picked, chaosLevel: replayed.chaosLevel };
}

/**
 * A game whose time stands still until a test moves it, and whose random draws repeat from run to run. The hooks follow
 * the game from the picker, through the fight's store once it exists, and back to the picker on replay.
 */
export function openTestSetup(): Setup {
    const clock = manualClock();
    const random = new Prng(1);
    let picked: readonly string[] = [];
    let act: ((action: Action) => void) | null = null;
    let store: GameStore | null = null;
    let effects: ((events: readonly EffectEvent[]) => void) | null = null;
    const governor = createGovernor(clock.now);

    window.__game = {
        get state() {
            return store?.view().session ?? pickerState(picked);
        },
        get ready() {
            return store !== null || act !== null;
        },
        dispatch: (action) => (store?.dispatch ?? act)?.(action),
        advance: clock.advance,
        fire: (count) =>
            effects?.(Array.from({ length: count }, () => ({ kind: 'damage', amount: 120, effectiveness: 2 }))),
        get stats() {
            return governor.stats();
        },
        get played() {
            return store?.view().playedMs ?? null;
        },
        get now() {
            return clock.now();
        },
    };

    return {
        clock,
        random: () => random.next() / 2 ** 32,
        governor,
        bridge: {
            picking(flags, actOn) {
                picked = flags;
                act = actOn;
            },
            playing(playing) {
                store = playing;
            },
            effects(play) {
                effects = play;
            },
        },
    };
}
