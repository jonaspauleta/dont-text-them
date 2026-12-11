import type { ReactNode } from 'react';

import type { Clock } from '../ui/clock.ts';
import { useHeld } from './use-layer.ts';

interface Props {
    active: boolean;
    clock: Clock;
    /** Draws the layer. `leaving` is true while it fades out after `active` went false. */
    children: (leaving: boolean) => ReactNode;
}

/** One chaos layer: drawn while it is on, and for a fade after it goes off. */
export function Layer({ active, clock, children }: Props) {
    const { present, leaving } = useHeld(active, clock);

    return present ? children(leaving) : null;
}
