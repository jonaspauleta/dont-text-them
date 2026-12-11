import { useEffect } from 'react';

import type { Clock } from './clock.ts';
import { Column } from './Shell.tsx';
import { FRIEND_GREETING_MS } from './timing.ts';

/** What a friend's link says before the monster's reveal, alone on black. */
export function Greeting({ clock, onDone }: { clock: Clock; onDone: () => void }) {
    useEffect(() => {
        const timer = clock.setTimeout(onDone, FRIEND_GREETING_MS);

        return () => clock.clearTimeout(timer);
    }, [clock, onDone]);

    return (
        <Column black className="items-center justify-center px-6 text-center">
            <p className="m-0 max-w-[20rem] text-xl leading-snug font-bold text-gold" role="status">
                Someone built your ex. Beat it.
            </p>
        </Column>
    );
}
