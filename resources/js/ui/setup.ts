import { useEffect, useState } from 'react';

import type { Action } from '../game/session.ts';
import type { Entry } from './address.ts';
import { type Clock, realClock } from './clock.ts';
import type { GameStore } from './store.ts';

/** How the test hooks see into a game that is mostly in a chunk of its own. */
export interface Bridge {
    /** The picker's flags so far, and a way to act on them: `pick` and `idle-timeout`. */
    picking: (picked: readonly string[], act: (action: Action) => void) => void;
    /** The fight's store while there is one, and null when it goes. */
    playing: (store: GameStore | null) => void;
}

/** What the page's screens share: where time and chance come from, and who is watching. */
export interface Setup {
    readonly clock: Clock;
    /** From 0 up to, not including, 1. */
    readonly random: () => number;
    readonly bridge?: Bridge;
}

const live: Setup = { clock: realClock, random: Math.random };

/**
 * The setup for this page, or null for the moment before the test hooks load. Only an address with `?test=1` loads them,
 * and they come from their own chunk, so nobody else downloads them.
 */
export function useSetup({ test }: Entry): Setup | null {
    const [setup, setSetup] = useState<Setup | null>(test ? null : live);

    useEffect(() => {
        if (!test) return;
        let current = true;
        void import('./test-hooks.ts').then(({ openTestSetup }) => current && setSetup(openTestSetup()));

        return () => {
            current = false;
        };
    }, [test]);

    return setup;
}
