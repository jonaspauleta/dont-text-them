import { copy } from '../game/data.ts';
import { monsterName } from '../sprite/name.ts';
import { lineFor } from './lines.ts';
import { PixelText } from './PixelText.tsx';
import { REVEAL_HOLD_MS } from './timing.ts';
import { useSteps } from './use-steps.ts';

/** The name card: nothing for the hold, then the monster's name, its level and one line about it. */
export function RevealCard({ seedKey }: { seedKey: string }) {
    const shown = useSteps(2, REVEAL_HOLD_MS) > 1;
    if (!shown) return null;

    const { name, level } = monsterName(seedKey);

    return (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center gap-2 px-4 pt-4 text-center">
            <h2 className="m-0 flex flex-col items-center gap-2" data-testid="monster-name">
                <PixelText text={name} columns={17} color="#ffd23f" shadow="#8c1d2c" size="0.1875rem" />
                <span className="sr-only">, </span>
                <PixelText text={`Lv. ${level}`} color="#f4f1ea" shadow="#8c1d2c" size="0.1875rem" />
            </h2>
            <p className="m-0 max-w-[22rem] bg-ink/80 px-2 py-1 text-xs text-paper">
                {lineFor(copy.reveal, seedKey, 'reveal').replaceAll('{monster}', name)}
            </p>
        </div>
    );
}
