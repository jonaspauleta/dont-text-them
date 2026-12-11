import { useCallback, useEffect, useRef, useState } from 'react';

import type { Clock } from '../ui/clock.ts';
import type { Layers } from './levels.ts';
import { FADE_MS } from './timing.ts';

/** A short-lived effect on the stage: something that appears, stays a moment and fades. */
export type Item =
    | {
          readonly kind: 'number';
          readonly tone: 'damage' | 'super' | 'weak' | 'heal' | 'urge' | 'relief';
          readonly text: string;
          /** Where across the stage, in percent. */
          readonly x: number;
          /** Where down the stage, in percent. */
          readonly y: number;
      }
    | { readonly kind: 'banner'; readonly tone: 'achievement' | 'level'; readonly text: string }
    | { readonly kind: 'slot'; readonly reels: readonly string[]; readonly text: string }
    | { readonly kind: 'flash' };

/** The layer that makes an item, or null for one that no level switches off. */
export const layerOf = (item: Item): keyof Layers | null =>
    ({ number: 'numbers', banner: 'achievements', slot: 'slot', flash: null } as const)[item.kind];

export type Shown = Item & { readonly id: number; readonly leaving: boolean };

/** How many of each kind may be on the stage at once: a newer one pushes the oldest out. */
const ROOM: Record<Item['kind'], number> = { number: 6, banner: 1, slot: 1, flash: 3 };

export interface Items {
    readonly shown: readonly Shown[];
    /** Puts `item` on the stage for `ms`, then fades it out. */
    show: (item: Item, ms: number) => void;
    /** Starts fading out every item that `keep` refuses, now, whatever time it had left. */
    release: (keep: (item: Item) => boolean) => void;
    clear: () => void;
}

/** The effects on the stage right now. They come and go on the game's clock, so a test that moves the clock moves them. */
export function useItems(clock: Clock): Items {
    const [shown, setShown] = useState<readonly Shown[]>([]);
    const last = useRef(0);
    const latest = useRef(shown);
    latest.current = shown;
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

    const release = useCallback(
        (keep: (item: Item) => boolean) => {
            const going = latest.current.filter((item) => !item.leaving && !keep(item)).map((item) => item.id);
            if (going.length === 0) return;
            setShown((current) => current.map((it) => (going.includes(it.id) ? { ...it, leaving: true } : it)));
            later(FADE_MS, () => setShown((current) => current.filter((it) => !going.includes(it.id))));
        },
        [later],
    );

    useEffect(() => clear, [clear]);

    return { shown, show, release, clear };
}
