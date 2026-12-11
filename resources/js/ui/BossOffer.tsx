import { useEffect, useState } from 'react';

import { copy } from '../game/data.ts';
import type { LiveClient } from '../live/client.ts';
import { lineFor } from './lines.ts';
import './live.css';

interface Props {
    live: LiveClient;
    seedKey: string;
    onFight: () => void;
}

/**
 * The way to the "U UP?" boss from the end of a game. In the visitor's own 2am hour, the fight itself. Outside it, where
 * the boss is now and how long until it comes to the visitor.
 */
export function BossOffer({ live, seedKey, onFight }: Props) {
    const [hour, setHour] = useState(live.hour);

    useEffect(() => {
        const timer = setInterval(() => setHour(live.hour()), 1000);

        return () => clearInterval(timer);
    }, [live]);

    if (!hour.up) {
        return (
            <p data-testid="boss-elsewhere" className="m-0 max-w-[24rem] text-xs text-dust">
                {copy.live.elsewhere[0]!.replace('{band}', hour.bossBand).replace('{wait}', hour.wait)}
            </p>
        );
    }

    return (
        <section aria-label="U UP?" className="boss-offer flex w-full flex-col gap-2 p-3">
            <p className="m-0 text-sm font-bold text-gold">{lineFor(copy.live.uup, seedKey, 'uup-offer')}</p>
            <button type="button" className="chip w-full items-center text-center text-base" onClick={onFight}>
                Fight U UP?
            </button>
        </section>
    );
}
