import { useCallback, useEffect, useRef, useState } from 'react';

import type { Clock } from '../ui/clock.ts';
import { FADE_MS } from './timing.ts';

/** A short-lived effect on the stage: something that appears, stays a moment and fades. */
export type Item =
    | {
          readonly kind: 'number';
          readonly tone: 'damage' | 'super' | 'weak' | 'heal' | 'urge' | 'relief';
          readonly text: string;
          /** Where across the stage, in percent. */
          readonly x: number;
      }
    | { readonly kind: 'banner'; readonly tone: 'achievement' | 'level'; readonly text: string }
    | { readonly kind: 'slot'; readonly reels: readonly string[]; readonly text: string }
    | { readonly kind: 'flash' };

export type Shown = Item & { readonly id: number; readonly leaving: boolean };

/** How many of each kind may be on the stage at once: a newer one pushes the oldest out. */
const ROOM: Record<Item['kind'], number> = { number: 6, banner: 1, slot: 1, flash: 3 };

export interface Items {
    readonly shown: readonly Shown[];
    /** Puts `item` on the stage for `ms`, then fades it out. */
    show: (item: Item, ms: number) => void;
    clear: () => void;
}

/** The effects on the stage right now. They come and go on the game's clock, so a test that moves the clock moves them. */
export function useItems(clock: Clock): Items {
    const [shown, setShown] = useState<readonly Shown[]>([]);
    const last = useRef(0);
    const timers = useRef(new Set<number>());

    const later = useCallback(
        (ms: number, callback: () => void) => {
            const handle = clock.setTimeout(() => {
                timers.current.delete(handle);
                callback();
            }, ms);
            timers.current.add(handle);
        },
        [clock],
    );
    const clear = useCallback(() => {
        timers.current.forEach((handle) => clock.clearTimeout(handle));
        timers.current.clear();
        setShown([]);
    }, [clock]);
    const show = useCallback(
        (item: Item, ms: number) => {
            const id = ++last.current;
            setShown((current) => {
                const same = current.filter((other) => other.kind === item.kind);
                const kept = same.length >= ROOM[item.kind] ? current.filter((other) => other !== same[0]) : current;

                return [...kept, { ...item, id, leaving: false }];
            });
            later(ms, () => setShown((current) => current.map((it) => (it.id === id ? { ...it, leaving: true } : it))));
            later(ms + FADE_MS, () => setShown((current) => current.filter((it) => it.id !== id)));
        },
        [later],
    );

    useEffect(() => clear, [clear]);

    return { shown, show, clear };
}
