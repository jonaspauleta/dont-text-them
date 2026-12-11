import { copy } from '../game/data.ts';
import { COUNTDOWN_MS } from '../game/session.ts';
import { lineFor, resetLine } from './lines.ts';
import { PixelText } from './PixelText.tsx';

const RADIUS = 44;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

interface Props {
    countdownMs: number;
    resets: number;
    seedKey: string;
}

/**
 * The five seconds as a ring that empties, the seconds left in its middle, and what the game says about it. The ring and
 * its words stand above the stage's two switches (the bottom 5rem), and the words never run under them.
 */
export function CountdownRing({ countdownMs, resets, seedKey }: Props) {
    const seconds = Math.ceil(countdownMs / 1000);

    return (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-4 px-4 pb-20 text-center">
            <div
                className="relative aspect-square h-[min(15rem,55%)]"
                role="timer"
                aria-label={`${seconds} seconds left`}
            >
                <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
                    <circle cx="50" cy="50" r={RADIUS} fill="rgba(23,18,31,0.85)" stroke="#5a5468" strokeWidth="7" />
                    <circle
                        cx="50"
                        cy="50"
                        r={RADIUS}
                        fill="none"
                        stroke="#ffd23f"
                        strokeWidth="7"
                        strokeDasharray={CIRCUMFERENCE}
                        strokeDashoffset={CIRCUMFERENCE * (1 - countdownMs / COUNTDOWN_MS)}
                    />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                    <PixelText text={String(seconds)} color="#f4f1ea" shadow="#8c1d2c" size="0.75rem" />
                </div>
            </div>
            <p className="m-0 max-w-[22rem] bg-ink/85 px-2 py-1 text-sm leading-snug font-bold" aria-live="polite">
                {resets > 0 ? resetLine(seedKey, resets) : lineFor(copy.countdown.prompt, seedKey, 'prompt')}
            </p>
        </div>
    );
}
