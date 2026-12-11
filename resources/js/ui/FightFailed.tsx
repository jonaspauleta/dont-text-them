import { copy } from '../game/data.ts';
import { lineFor } from './lines.ts';

interface Props {
    /** Picks the line, so the same visitor reads the same one. */
    seed: string;
    onRetry: () => void;
}

/** The rest of the game did not arrive. It is in the picker's chunk of the page, so it can say so without it. */
export function FightFailed({ seed, onRetry }: Props) {
    return (
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-3 overflow-y-auto p-3">
            <p role="alert" className="m-0 text-sm leading-snug font-bold">
                {lineFor(copy.system.offline, seed, 'offline')}
            </p>
            <button type="button" className="chip w-full items-center text-center text-base" onClick={onRetry}>
                Try again
            </button>
        </div>
    );
}
