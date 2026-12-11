import { useCallback, useEffect, useRef, useState } from 'react';

import { addFlag, FLAGS_TO_PICK } from '../game/picking.ts';
import { buildSeedKey } from '../sprite/seed.ts';
import { type Entry, showAddress } from './address.ts';
import type { Setup } from './setup.ts';

export interface Picker {
    readonly picked: readonly string[];
    /** How many of them the visitor tapped, rather than the address chose: each earned a coin. */
    readonly tapped: number;
    /** The part of the address that was not a monster, until the visitor picks or plays again. */
    readonly unknown: string | null;
    readonly pick: (flagId: string) => void;
    /** Back to an empty picker, and the address back to the home page. */
    readonly reset: () => void;
}

/**
 * The flags picked so far, chosen only by the visitor's taps or by the address. The address follows the monster once the
 * last flag is in.
 *
 * For a friend (`forFriend`) the visitor is building someone else's monster, so the address stays where it is: the link
 * they are making is not the page they are on.
 */
export function usePicker({ bridge }: Setup, entry: Entry, forFriend: boolean): Picker {
    const [picked, setPicked] = useState<readonly string[]>(entry.picks);
    const [unknown, setUnknown] = useState(entry.unknown);
    const [tapped, setTapped] = useState(0);
    // The latest picks, ahead of the render, so two picks made in one tick (a test's dispatches) both count.
    const latest = useRef(entry.picks);

    const choose = useCallback(
        (next: readonly string[]) => {
            latest.current = next;
            setPicked(next);
            setUnknown(null);
            if (next.length === FLAGS_TO_PICK && !forFriend) showAddress(buildSeedKey(next));
        },
        [forFriend],
    );

    const pick = useCallback(
        (flagId: string) => {
            const next = addFlag(latest.current, flagId);
            if (next === latest.current) return;
            setTapped((count) => count + 1);
            choose(next);
        },
        [choose],
    );

    useEffect(() => {
        bridge?.picking(picked, (action) => {
            if (action.type === 'pick') pick(action.flagId);
        });
    }, [bridge, picked, pick]);

    const reset = useCallback(() => {
        latest.current = [];
        setPicked([]);
        setTapped(0);
        setUnknown(null);
        showAddress(null);
    }, []);

    return { picked, tapped, unknown, pick, reset };
}
