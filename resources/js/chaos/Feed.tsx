import { useEffect } from 'react';

import { copy } from '../game/data.ts';
import type { Clock } from '../ui/clock.ts';
import { lineInRun } from '../ui/lines.ts';
import type { Governor } from './governor.ts';
import { Layer } from './Layer.tsx';
import type { Layers } from './levels.ts';
import type { Sfx } from './sound.ts';
import { AD_EVERY_MS, NOTICE_EVERY_MS, TICKER_EVERY_MS } from './timing.ts';
import { useCycle } from './use-layer.ts';
import { useShed } from './use-shed.ts';

interface Props {
    layers: Layers;
    clock: Clock;
    governor: Governor;
    /** Makes a sound, if the governor lets it. */
    play: (sfx: Sfx) => void;
    calm: boolean;
    seedKey: string;
}

const SEPARATOR = '   +++   ';

/**
 * Level 4's noise: a fake notification, a fake ad and a news ticker. While the governor sheds the ambient effects the ones
 * on screen rest (`data-shed`: paused and hidden, see chaos.css) and carry on when the frames recover.
 */
export function Feed({ layers, clock, governor, play, calm, seedKey }: Props) {
    return (
        <>
            <Layer active={layers.notifications} clock={clock}>
                {(leaving) => (
                    <Notification clock={clock} governor={governor} play={play} seedKey={seedKey} leaving={leaving} />
                )}
            </Layer>
            <Layer active={layers.ads} clock={clock}>
                {(leaving) => <Ad clock={clock} governor={governor} seedKey={seedKey} leaving={leaving} />}
            </Layer>
            <Layer active={layers.ticker} clock={clock}>
                {(leaving) => (
                    <Ticker clock={clock} governor={governor} calm={calm} seedKey={seedKey} leaving={leaving} />
                )}
            </Layer>
        </>
    );
}

interface PartProps {
    clock: Clock;
    seedKey: string;
    leaving: boolean;
}

/** A new notification every few seconds, if the governor lets it. Each arrives with a ping. */
function Notification({ clock, governor, play, seedKey, leaving }: PartProps & Pick<Props, 'governor' | 'play'>) {
    const count = useCycle(!leaving, clock, NOTICE_EVERY_MS, () => governor.allow('notification'));
    const shed = useShed(governor);
    useEffect(() => {
        if (count >= 0) play('ping');
    }, [count, play]);
    if (count < 0) return null;

    return (
        <p
            key={count}
            data-effect="notification"
            data-leaving={leaving || undefined}
            data-shed={shed || undefined}
            className="fx-notice"
        >
            {lineInRun(copy.notifications, seedKey, 'notification', count)}
        </p>
    );
}

function Ad({ clock, governor, seedKey, leaving }: PartProps & Pick<Props, 'governor'>) {
    const count = useCycle(!leaving, clock, AD_EVERY_MS, () => governor.allow('ad'));
    const shed = useShed(governor);
    if (count < 0) return null;

    return (
        <aside
            key={count}
            data-effect="ad"
            data-leaving={leaving || undefined}
            data-shed={shed || undefined}
            className="fx-ad"
        >
            <span className="fx-ad-tag">Ad</span>
            {lineInRun(copy.ads, seedKey, 'ad', count)}
        </aside>
    );
}

/**
 * The ticker crawls across the stage's foot once the governor lets it start, and it keeps asking until then. In calm
 * mode it shows one line at a time instead, each line asking again.
 */
function Ticker({ clock, governor, calm, seedKey, leaving }: PartProps & Pick<Props, 'governor' | 'calm'>) {
    const count = useCycle(!leaving, clock, TICKER_EVERY_MS, () => governor.allow('ticker'));
    const shed = useShed(governor);
    if (count < 0) return null;

    return (
        <div
            data-effect="ticker"
            data-leaving={leaving || undefined}
            data-shed={shed || undefined}
            className="fx-ticker"
        >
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
