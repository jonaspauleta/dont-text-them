import { copy } from '../game/data.ts';
import { lineFor } from './lines.ts';
import { FAKE_SEND_MS } from './timing.ts';
import { useSteps } from './use-steps.ts';

const CHUNKS = 10;

interface Props {
    seedKey: string;
    /** True once the send has finished and the game says what it really did. */
    revealed: boolean;
}

/** What the game wrote when the urge hit 100: the draft going out in under 3 seconds, then the truth. */
export function LoseCard({ seedKey, revealed }: Props) {
    const sent = useSteps(CHUNKS + 1, FAKE_SEND_MS / CHUNKS) - 1;

    return (
        <div className="absolute inset-x-3 top-[12%] border-4 border-ink bg-paper p-4 text-ink shadow-[0_0.375rem_0_var(--color-flag-deep)]">
            <p className="m-0 text-[0.6875rem] font-bold tracking-widest uppercase">Draft</p>
            <p className="m-0 mt-2 text-lg leading-snug font-bold break-words">
                {lineFor(copy.lose.draft, seedKey, 'draft')}
            </p>
            {revealed ? (
                <p
                    className="m-0 mt-4 border-t-2 border-ink pt-3 text-sm leading-snug font-bold text-flag-deep"
                    role="status"
                >
                    {lineFor(copy.lose.reveal, seedKey, 'lose-reveal')}
                </p>
            ) : (
                <div className="mt-4" role="status">
                    <p className="m-0 mb-1 text-[0.6875rem] font-bold tracking-widest uppercase">Sending</p>
                    <div className="meter" aria-hidden="true">
                        <span style={{ width: `${(sent / CHUNKS) * 100}%`, background: 'var(--color-ink)' }} />
                    </div>
                </div>
            )}
        </div>
    );
}
