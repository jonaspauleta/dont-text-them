import { copy } from '../game/data.ts';
import { TWIST_LINE_MS } from './timing.ts';
import { useSteps } from './use-steps.ts';

/** The twist, one line after another. */
export function TwistLines() {
    const shown = useSteps(copy.twist.length, TWIST_LINE_MS);

    return (
        <div className="pointer-events-none absolute inset-x-0 top-0 space-y-2 p-4 text-center">
            {copy.twist.slice(0, shown).map((line, n) => (
                <p
                    key={line}
                    className={`m-0 bg-ink/85 px-2 py-1 text-sm leading-snug font-bold ${n === shown - 1 ? 'text-gold' : 'text-paper'}`}
                >
                    {line}
                </p>
            ))}
        </div>
    );
}
