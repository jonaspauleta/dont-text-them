import { useEffect, useState } from 'react';

import { useGameContext } from './use-game.ts';

/**
 * How many of `count` things to show: the first now, then one more every `stepMs`. It counts on the game's clock, so a
 * test that moves the clock moves it too.
 */
export function useSteps(count: number, stepMs: number): number {
    const { clock } = useGameContext();
    const [steps, setSteps] = useState(1);

    useEffect(() => {
        setSteps(1);
        const handles = Array.from({ length: count - 1 }, (_, n) =>
            clock.setTimeout(() => setSteps(n + 2), (n + 1) * stepMs),
        );

        return () => handles.forEach((handle) => clock.clearTimeout(handle));
    }, [clock, count, stepMs]);

    return steps;
}
