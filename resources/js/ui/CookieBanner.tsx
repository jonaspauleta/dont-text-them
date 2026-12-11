import { type CSSProperties, useRef, useState } from 'react';

import { useCalm } from '../chaos/preferences.ts';
import { copy } from '../game/data.ts';
import { COOKIE_TAPS } from '../game/session.ts';
import { escapeFrom, SPOTS, START } from './escape.ts';
import { entranceLine, lineInRun, rejectLine } from './lines.ts';
import './banner.css';

interface Props {
    taps: number;
    seedKey: string;
    onTap: () => void;
}

/**
 * The cookie banner, its health bar, its list of choices (all on) and REJECT ALL, which runs from the thumb until it has
 * been caught 7 times. The banner scrolls inside the stage, so at a large text size or on a small screen the button is
 * still within reach. There the banner is as tall as it may be and the room the button runs in is as tall as what
 * shows of it (two buttons at most), so wherever it runs it stays in view and leaves the place a thumb tapped. It stops
 * above the stage's two switches (2rem up, 2.75rem high) and leaves them clear. The ex waits below it, in the corner:
 * the banner leaves the lower part of the stage alone.
 */
export function CookieBanner({ taps, seedKey, onTap }: Props) {
    const calm = useCalm();
    const arena = useRef<HTMLDivElement>(null);
    const [stood, setStood] = useState([START]);
    const spot = SPOTS[stood.at(-1)!]!;
    const toggles = copy.cookieBoss.toggles.map((_, n) => lineInRun(copy.cookieBoss.toggles, seedKey, 'toggle', n));
    const said = taps === 0 ? entranceLine(seedKey) : rejectLine(seedKey, taps);

    const run = (thumb: { clientX: number; clientY: number }, button: DOMRect) => {
        const room = arena.current!.getBoundingClientRect();
        const next = escapeFrom({ x: thumb.clientX - room.left, y: thumb.clientY - room.top }, stood, {
            width: room.width - button.width,
            height: room.height - button.height,
            button: { width: button.width, height: button.height },
        });
        setStood([...stood, next]);
    };

    return (
        <section
            aria-labelledby="cookie-banner"
            data-calm={calm || undefined}
            className="cookie-banner absolute inset-x-3 top-3 max-h-[min(56%,calc(100%-5.75rem))] overflow-y-auto border-4 border-ink bg-paper p-3 text-ink max-[20rem]:inset-x-1 max-[20rem]:h-[min(56%,calc(100%-5.75rem))] max-[20rem]:p-2 max-[20rem]:pb-0 shadow-[0_0.375rem_0_var(--color-flag-deep)] [--focus:var(--color-ink)]"
        >
            <div className="flex items-center justify-between gap-3">
                <h2 id="cookie-banner" className="m-0 text-sm font-bold uppercase">
                    Cookie banner
                </h2>
                <div
                    className="meter w-24 shrink-0"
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
            </div>
            <p className="m-0 mt-1 text-xs leading-snug" aria-live="polite">
                {said}
            </p>
            <ul
                aria-label="Choices, all on"
                // The list scrolls on its own, and takes the keyboard's arrows once it has focus.
                tabIndex={0}
                className="m-0 mt-2 h-14 list-none [@media(min-height:48rem)]:h-[4.25rem] overflow-y-auto overscroll-contain border-2 border-ink/30 p-1 text-[0.6875rem]"
            >
                {toggles.map((toggle) => (
                    <li key={toggle} className="flex items-center justify-between gap-2 border-b border-ink/20 py-0.5">
                        <span>{toggle}</span>
                        <span className="border-2 border-ink bg-gold px-1 text-[0.625rem] font-bold">ON</span>
                    </li>
                ))}
            </ul>
            <div
                ref={arena}
                className="relative mt-2 h-11 max-[20rem]:h-[min(7rem,calc(100%+0.5rem))] [@media(min-height:48rem)]:h-[4.5rem]"
            >
                <button
                    type="button"
                    className="chip reject items-center text-center"
                    style={{ '--x': spot.x, '--y': spot.y } as CSSProperties}
                    onClick={(event) => {
                        run(event, event.currentTarget.getBoundingClientRect());
                        onTap();
                    }}
                >
                    Reject all
                </button>
            </div>
        </section>
    );
}
