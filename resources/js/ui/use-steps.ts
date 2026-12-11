import { useEffect, useState } from 'react';

import { useGameContext } from './use-game.ts';

/**
 * How many of the `delays` (milliseconds from now, in order) have passed. It counts on the game's clock, so a test that
 * moves the clock moves it too. It starts over from none whenever `active` turns on.
 */
export function useBeats(delays: readonly number[], active = true): number {
    const { clock } = useGameContext();
    const [passed, setPassed] = useState(0);
    // A list made anew on every render, so it is compared by what is in it.
    const key = delays.join();

    useEffect(() => {
        setPassed(0);
        if (!active) return;
        const handles = key
            .split(',')
            .filter(Boolean)
            .map((delay, n) => clock.setTimeout(() => setPassed(n + 1), Number(delay)));

        return () => handles.forEach((handle) => clock.clearTimeout(handle));
    }, [clock, key, active]);

    return active ? passed : 0;
}

/** How many of `count` things to show: the first now, then one more every `stepMs`. */
export function useSteps(count: number, stepMs: number): number {
    const delays = Array.from({ length: count - 1 }, (_, n) => (n + 1) * stepMs);

    return 1 + useBeats(delays);
}
