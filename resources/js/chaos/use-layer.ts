import { useEffect, useRef, useState } from 'react';

import type { Clock } from '../ui/clock.ts';
import { FADE_MS } from './timing.ts';

/**
 * A layer that stays on the stage for a fade after it is switched off, so a falling chaos level thins the mess out
 * and does not cut it. `present` says whether to render it, `leaving` whether it is on its way out.
 */
export function useHeld(active: boolean, clock: Clock): { present: boolean; leaving: boolean } {
    const [held, setHeld] = useState(active);

    useEffect(() => {
        if (active) {
            setHeld(true);

            return;
        }
        const handle = clock.setTimeout(() => setHeld(false), FADE_MS);

        return () => clock.clearTimeout(handle);
    }, [active, clock]);

    return { present: active || held, leaving: !active };
}

/**
 * A count that goes up every `everyMs` while `active`, starting when it turns on. Each step, the first included, needs
 * `permit` to say yes: a step that is refused is skipped, and the count stays where it was, at -1 if nothing has started.
 */
export function useCycle(active: boolean, clock: Clock, everyMs: number, permit: () => boolean): number {
    const [count, setCount] = useState(() => (permit() ? 0 : -1));
    const asking = useRef(permit);
    asking.current = permit;

    useEffect(() => {
        if (!active) return;
        let handle = 0;
        const tick = () => {
            if (asking.current()) setCount((n) => n + 1);
            handle = clock.setTimeout(tick, everyMs);
        };
        handle = clock.setTimeout(tick, everyMs);

        return () => clock.clearTimeout(handle);
    }, [active, clock, everyMs]);

    return count;
}
