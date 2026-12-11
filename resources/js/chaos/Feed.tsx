import { useEffect } from 'react';

import { copy } from '../game/data.ts';
import type { Clock } from '../ui/clock.ts';
import { lineInRun } from '../ui/lines.ts';
import { Layer } from './Layer.tsx';
import type { Layers } from './levels.ts';
import { sound } from './sound.ts';
import { AD_EVERY_MS, NOTICE_EVERY_MS, TICKER_EVERY_MS } from './timing.ts';
import { useCycle } from './use-layer.ts';

interface Props {
    layers: Layers;
    clock: Clock;
    calm: boolean;
    seedKey: string;
}

const SEPARATOR = '   +++   ';

/** Level 4's noise: a fake notification, a fake ad and a news ticker. */
export function Feed({ layers, clock, calm, seedKey }: Props) {
    return (
        <>
            <Layer active={layers.notifications} clock={clock}>
                {(leaving) => <Notification clock={clock} seedKey={seedKey} leaving={leaving} />}
            </Layer>
            <Layer active={layers.ads} clock={clock}>
                {(leaving) => <Ad clock={clock} seedKey={seedKey} leaving={leaving} />}
            </Layer>
            <Layer active={layers.ticker} clock={clock}>
                {(leaving) => <Ticker clock={clock} calm={calm} seedKey={seedKey} leaving={leaving} />}
            </Layer>
        </>
    );
}

interface PartProps {
    clock: Clock;
    seedKey: string;
    leaving: boolean;
}

/** A new notification every few seconds. Each arrives with a ping. */
function Notification({ clock, seedKey, leaving }: PartProps) {
    const count = useCycle(!leaving, clock, NOTICE_EVERY_MS);
    useEffect(() => sound.play('ping'), [count]);

    return (
        <p key={count} data-effect="notification" data-leaving={leaving || undefined} className="fx-notice">
            {lineInRun(copy.notifications, seedKey, 'notification', count)}
        </p>
    );
}

function Ad({ clock, seedKey, leaving }: PartProps) {
    const count = useCycle(!leaving, clock, AD_EVERY_MS);

    return (
        <aside key={count} data-effect="ad" data-leaving={leaving || undefined} className="fx-ad">
            <span className="fx-ad-tag">Ad</span>
            {lineInRun(copy.ads, seedKey, 'ad', count)}
        </aside>
    );
}

/** The ticker crawls across the stage's foot. In calm mode it shows one line at a time instead. */
function Ticker({ clock, calm, seedKey, leaving }: PartProps & { calm: boolean }) {
    const count = useCycle(calm && !leaving, clock, TICKER_EVERY_MS);

    return (
        <div data-effect="ticker" data-leaving={leaving || undefined} className="fx-ticker">
            {calm ? (
                <span key={count} className="fx-ticker-line">
                    {lineInRun(copy.ticker, seedKey, 'ticker', count)}
                </span>
            ) : (
                <span className="fx-ticker-crawl">{copy.ticker.join(SEPARATOR)}</span>
            )}
        </div>
    );
}
