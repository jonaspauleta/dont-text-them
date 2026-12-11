import type { CSSProperties } from 'react';

import type { Shown } from './items.ts';
import { SLOT_SYMBOLS } from './reactions.ts';

/** One short-lived effect: a number, a banner, the slot or the stage's flash. */
export function Popup({ item }: { item: Shown }) {
    const leaving = item.leaving || undefined;

    switch (item.kind) {
        case 'number':
            return (
                <span
                    data-effect="number"
                    data-tone={item.tone}
                    data-leaving={leaving}
                    className="fx-number"
                    style={{ left: `${item.x}%`, top: `${item.y}%` }}
                >
                    {item.text}
                </span>
            );
        case 'banner':
            return (
                <p data-effect="banner" data-tone={item.tone} data-leaving={leaving} className="fx-banner">
                    {item.text}
                </p>
            );
        case 'slot':
            return (
                <div data-effect="slot" data-leaving={leaving} className="fx-slot">
                    <div className="fx-reels">
                        {item.reels.map((symbol, reel) => (
                            <Reel key={reel} symbol={symbol} reel={reel} />
                        ))}
                    </div>
                    <p className="fx-slot-line">{item.text}</p>
                </div>
            );
        case 'flash':
            return <div data-effect="flash" className="fx-flash" />;
    }
}

/** A reel runs through its symbols and stops on `symbol`. Calm mode, or a long wait, shows only where it stopped. */
function Reel({ symbol, reel }: { symbol: string; reel: number }) {
    const strip = [...SLOT_SYMBOLS, ...SLOT_SYMBOLS.slice(0, reel + 1), symbol];
    const style = {
        '--stops': strip.length - 1,
        animationDelay: `${reel * 160}ms`,
        animationTimingFunction: `steps(${strip.length - 1}, end)`,
    } as CSSProperties;

    return (
        <span className="fx-reel">
            <span className="fx-strip" style={style}>
                {strip.map((face, n) => (
                    <span key={n} className="fx-face">
                        {face}
                    </span>
                ))}
            </span>
        </span>
    );
}
