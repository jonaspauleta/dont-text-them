import { closingLines } from './lines.ts';
import { Column } from './Shell.tsx';
import { QUOTE_BEAT_MS, UNDERCUT_DELAY_MS } from './timing.ts';
import { useGameContext } from './use-game.ts';
import { useBeats } from './use-steps.ts';

/** The quote alone on black, after a beat of nothing. Two seconds later, what the game thinks of it. */
export function QuoteScreen({ seedKey }: { seedKey: string }) {
    const { firstPlay } = useGameContext();
    const { quote, undercut } = closingLines(seedKey, firstPlay);
    const shown = useBeats([QUOTE_BEAT_MS, QUOTE_BEAT_MS + UNDERCUT_DELAY_MS]);

    // The undercut has its place from the start, so the quote does not move when it comes.
    return (
        <Column black className="items-center justify-center gap-8 px-6 text-center">
            {shown >= 1 && (
                <blockquote className="m-0 max-w-[24rem]">
                    <p className="m-0 font-serif text-xl leading-relaxed text-paper italic">{quote.text}</p>
                    <footer className="mt-4 text-xs text-dust">{quote.attribution}</footer>
                </blockquote>
            )}
            <p
                className={`m-0 max-w-[24rem] text-sm font-bold text-gold ${shown >= 2 ? '' : 'invisible'}`}
                role="status"
            >
                {undercut}
            </p>
        </Column>
    );
}
