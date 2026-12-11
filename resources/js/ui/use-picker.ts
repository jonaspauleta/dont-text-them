import { useCallback, useEffect, useRef, useState } from 'react';

import { addFlag, completePicks, FLAGS_TO_PICK } from '../game/picking.ts';
import { buildSeedKey } from '../sprite/seed.ts';
import { type Entry, showAddress } from './address.ts';
import { idleTimer } from './idle.ts';
import type { Setup } from './setup.ts';
import { IDLE_PICK_MS } from './timing.ts';

/** What counts as the visitor still being there while they pick. Scrolling does not bubble, so it is caught on the way down. */
const SIGNS = ['pointerdown', 'keydown', 'focusin'] as const;

export interface Picker {
    readonly picked: readonly string[];
    /** How many of them the visitor tapped, rather than the address or the idle timer chose: each earned a coin. */
    readonly tapped: number;
    /** The part of the address that was not a monster, until the visitor picks or plays again. */
    readonly unknown: string | null;
    readonly pick: (flagId: string) => void;
    /** Back to an empty picker, and the address back to the home page. */
    readonly reset: () => void;
}

/**
 * The flags picked so far. Six seconds without a tap, a key, a focus move or a scroll pick the rest of them, counted
 * from the moment the flags can be tapped (`ready`). The address follows the monster once the last flag is in.
 *
 * For a friend (`forFriend`) the visitor is building someone else's monster, so nothing is picked for them and the
 * address stays where it is: the link they are making is not the page they are on.
 */
export function usePicker({ clock, random, bridge }: Setup, entry: Entry, ready: boolean, forFriend: boolean): Picker {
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
        if (!ready || forFriend || picked.length === FLAGS_TO_PICK) return;
        const idle = idleTimer(clock, IDLE_PICK_MS, () =>
            choose(completePicks(picked, Math.floor(random() * 2 ** 32))),
        );
        const restart = () => idle.restart();
        idle.restart();
        SIGNS.forEach((sign) => window.addEventListener(sign, restart));
        window.addEventListener('scroll', restart, true);

        return () => {
            idle.stop();
            SIGNS.forEach((sign) => window.removeEventListener(sign, restart));
            window.removeEventListener('scroll', restart, true);
        };
    }, [ready, forFriend, picked, clock, random, choose]);

    useEffect(() => {
        bridge?.picking(picked, (action) => {
            if (action.type === 'pick') pick(action.flagId);
            if (action.type === 'idle-timeout' && latest.current.length < FLAGS_TO_PICK) {
                choose(completePicks(latest.current, action.seed));
            }
        });
    }, [bridge, picked, pick, choose]);

    const reset = useCallback(() => {
        latest.current = [];
        setPicked([]);
        setTapped(0);
        setUnknown(null);
        showAddress(null);
    }, []);

    return { picked, tapped, unknown, pick, reset };
}
