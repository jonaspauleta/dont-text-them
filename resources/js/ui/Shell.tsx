import type { ReactNode } from 'react';

import { SlopLine } from './SlopLine.tsx';
import { StageControls } from './StageControls.tsx';

const WIDTH = 'mx-auto w-full max-w-[max(20rem,calc(100dvh*0.56))]';

interface Props {
    stage: ReactNode;
    panel: ReactNode;
}

/**
 * The game's frame: a phone-shaped column with the stage on the top 60% and the panel on the bottom 40%. Where the window
 * is wider than a phone, the column keeps a phone's shape in the middle. Under every panel sits the line that links to
 * the receipts, in the panel's own flow, so no screen of the game is without it and nothing is covered.
 * On a narrow or short window it is one line tall and scrolls, so it never takes the room the buttons need and none of its words are cut off.
 */
export function Shell({ stage, panel }: Props) {
    return (
        <main className={`${WIDTH} grid h-dvh grid-rows-[minmax(0,3fr)_minmax(0,2fr)] overflow-hidden bg-ink`}>
            <section aria-label="Stage" className="relative min-h-0 overflow-hidden">
                {stage}
                <StageControls />
            </section>
            <section
                aria-label="Controls"
                className="relative flex min-h-0 flex-col overflow-hidden border-t-4 border-flag bg-paper text-ink [--focus:var(--color-ink)]"
            >
                {panel}
                <div className="max-h-14 shrink-0 overflow-y-auto border-t border-ink/15 px-3 py-1 text-center text-[0.6875rem] text-muted max-[20rem]:max-h-[1.625rem] [@media(max-height:30rem)]:max-h-[1.625rem]">
                    <SlopLine />
                </div>
            </section>
        </main>
    );
}

/**
 * A screen with no stage and no panel, in the same phone-shaped column. `black` is for the screens that are pure black:
 * the black covers the whole window, and only the words keep to the column.
 */
export function Column({
    children,
    className = '',
    black = false,
}: {
    children: ReactNode;
    className?: string;
    black?: boolean;
}) {
    return (
        <div className={black ? 'bg-black' : 'bg-ink'}>
            <main className={`${WIDTH} flex min-h-dvh flex-col overflow-y-auto ${className}`}>{children}</main>
        </div>
    );
}
