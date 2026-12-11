import { copy } from '../game/data.ts';
import { monsterName } from '../sprite/name.ts';
import { lineFor } from './lines.ts';
import { PixelText } from './PixelText.tsx';
import { cleanName, useVisitorName } from './visitor.ts';

/** The name card: the monster's name, its level, whose it is if the visitor said, and one line about it. */
export function RevealCard({ seedKey }: { seedKey: string }) {
    const { name, level } = monsterName(seedKey);
    const owner = cleanName(useVisitorName());

    return (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center gap-2 px-4 pt-4 text-center">
            <h2 className="m-0 flex flex-col items-center gap-2" data-testid="monster-name">
                <PixelText text={name} columns={17} color="#ffd23f" shadow="#8c1d2c" size="0.1875rem" />
                <span className="sr-only">, </span>
                <PixelText text={`Lv. ${level}`} color="#f4f1ea" shadow="#8c1d2c" size="0.1875rem" />
            </h2>
            {owner !== '' && (
                <p
                    className="m-0 max-w-[22rem] bg-flag-deep px-2 py-1 text-xs font-bold break-words text-paper"
                    data-testid="owner"
                >
                    {owner}'s ex
                </p>
            )}
            <p className="m-0 max-w-[22rem] bg-ink/80 px-2 py-1 text-xs text-paper">
                {lineFor(copy.reveal, seedKey, 'reveal').replaceAll('{monster}', name)}
            </p>
        </div>
    );
}
