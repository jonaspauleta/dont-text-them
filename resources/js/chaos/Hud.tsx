import { copy } from '../game/data.ts';
import type { Clock } from '../ui/clock.ts';
import { lineInRun } from '../ui/lines.ts';
import { Layer } from './Layer.tsx';
import type { Layers } from './levels.ts';
import { scientific } from './scientific.ts';
import type { Tally } from './tally.ts';

interface Props {
    layers: Layers;
    totals: Tally;
    clock: Clock;
    seedKey: string;
}

/** The counters in the stage's top left: the currencies, and the combo counter with its line. */
export function Hud({ layers, totals, clock, seedKey }: Props) {
    return (
        <div className="fx-hud">
            <Layer active={layers.currency} clock={clock}>
                {(leaving) => (
                    <p data-effect="currency" data-leaving={leaving || undefined} className="fx-chip">
                        {copy.currencies[0]}: {totals.coins}
                    </p>
                )}
            </Layer>
            <Layer active={layers.secondCurrency} clock={clock}>
                {(leaving) => (
                    <p data-effect="second-currency" data-leaving={leaving || undefined} className="fx-chip">
                        {copy.currencies[1]}: {totals.regret}
                    </p>
                )}
            </Layer>
            <Layer active={layers.combo && totals.hits > 0} clock={clock}>
                {(leaving) => (
                    <p data-effect="combo" data-leaving={leaving || undefined} className="fx-combo">
                        <span className="fx-combo-count">
                            x{layers.scientific ? scientific(totals.combo) : totals.combo}
                        </span>
                        <span>{lineInRun(copy.combo, seedKey, 'combo', totals.hits)}</span>
                    </p>
                )}
            </Layer>
        </div>
    );
}
