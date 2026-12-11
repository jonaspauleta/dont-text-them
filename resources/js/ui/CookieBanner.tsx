import { copy } from '../game/data.ts';
import { COOKIE_TAPS } from '../game/session.ts';
import { lineFor, lineInRun } from './lines.ts';

/** Where the reject button stands after each tap, as a share of the room it has to run in. */
const RUN = [0, 62, 8, 70, 20, 52, 0];

interface Props {
    taps: number;
    seedKey: string;
    onTap: () => void;
}

/** The cookie banner and its health bar. REJECT ALL runs from the thumb until it has been caught 7 times. */
export function CookieBanner({ taps, seedKey, onTap }: Props) {
    const toggles = [0, 1, 2].map((n) => lineInRun(copy.cookieBoss.toggles, seedKey, 'toggle', n));
    const said =
        taps === 0
            ? lineFor(copy.cookieBoss.entrance, seedKey, 'entrance')
            : lineFor(copy.cookieBoss.reject, seedKey, 'reject', taps);

    return (
        <section
            aria-labelledby="cookie-banner"
            // It scrolls inside the stage, so at a large text size or a small screen the button is still within reach. It sits
            // above the stage's switches, which it may cover on a small screen, so that nothing is ever in its way.
            className="absolute inset-x-3 top-3 z-20 max-h-[calc(100%-1.5rem)] overflow-y-auto border-4 border-ink bg-paper p-3 text-ink shadow-[0_0.375rem_0_var(--color-flag-deep)] [--focus:var(--color-ink)]"
        >
            <h2 id="cookie-banner" className="m-0 text-sm font-bold uppercase">
                Cookie banner
            </h2>
            <p className="m-0 mt-1 text-xs leading-snug" aria-live="polite">
                {said}
            </p>
            <ul className="m-0 mt-2 list-none space-y-1 p-0 text-[0.6875rem]">
                {toggles.map((toggle) => (
                    <li key={toggle} className="flex items-center justify-between border-b border-ink/20 pb-1">
                        <span>{toggle}</span>
                        <span aria-hidden="true" className="h-3 w-6 border-2 border-ink bg-flag" />
                    </li>
                ))}
            </ul>
            <div
                className="meter mt-2"
                role="progressbar"
                aria-label="Banner"
                aria-valuenow={COOKIE_TAPS - taps}
                aria-valuemin={0}
                aria-valuemax={COOKIE_TAPS}
            >
                <span
                    style={{
                        width: `${((COOKIE_TAPS - taps) / COOKIE_TAPS) * 100}%`,
                        background: 'var(--color-flag-deep)',
                    }}
                />
            </div>
            <div className="relative mt-3 h-11">
                <button
                    type="button"
                    className="chip absolute top-0 items-center text-center"
                    style={{
                        width: 'min(11rem, 100%)',
                        left: `calc((100% - min(11rem, 100%)) * ${RUN[taps % RUN.length]! / 100})`,
                    }}
                    onClick={onTap}
                >
                    Reject all
                </button>
            </div>
        </section>
    );
}
