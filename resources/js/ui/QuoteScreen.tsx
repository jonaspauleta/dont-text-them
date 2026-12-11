import { closingLines } from './lines.ts';
import { Column } from './Shell.tsx';
import { UNDERCUT_DELAY_MS } from './timing.ts';
import { useSteps } from './use-steps.ts';

/** The quote alone on black. Two seconds later, what the game thinks of it. */
export function QuoteScreen({ seedKey }: { seedKey: string }) {
    const { quote, undercut } = closingLines(seedKey);
    const undercutShown = useSteps(2, UNDERCUT_DELAY_MS) > 1;

    return (
        <Column className="items-center justify-center gap-8 px-6 text-center">
            <blockquote className="m-0 max-w-[24rem]">
                <p className="m-0 font-serif text-xl leading-relaxed text-paper italic">{quote.text}</p>
                <footer className="mt-4 text-xs text-dust">{quote.attribution}</footer>
            </blockquote>
            <p
                className={`m-0 max-w-[24rem] text-sm font-bold text-gold ${undercutShown ? '' : 'invisible'}`}
                aria-live="polite"
            >
                {undercut}
            </p>
        </Column>
    );
}
