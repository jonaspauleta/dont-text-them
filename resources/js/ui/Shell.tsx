import type { ReactNode } from 'react';

import { SlopLine } from './SlopLine.tsx';
import { StageControls } from './StageControls.tsx';

const WIDTH = 'mx-auto w-full max-w-[max(20rem,calc(100dvh*0.56))]';

interface Props {
    stage: ReactNode;
    panel: ReactNode;
    /** The line that links to the receipts, under the panel. Only the picker has room for it: the fight needs every pixel. */
    strip?: boolean;
}

/**
 * The game's frame: a phone-shaped column with the stage on the top 60% and the panel on the bottom 40%. Where the window
 * is wider than a phone, the column keeps a phone's shape in the middle, except on a phone held sideways, where the panel
 * takes the width. The line to the receipts sits under the picker's panel, in its flow, and nothing is covered.
 */
export function Shell({ stage, panel, strip = false }: Props) {
    return (
        <main
            className={`${WIDTH} grid h-dvh grid-rows-[minmax(0,3fr)_minmax(0,2fr)] overflow-hidden bg-ink short-wide:max-w-4xl`}
        >
            <section aria-label="Stage" className="relative min-h-0 overflow-hidden">
                {stage}
                <StageControls />
            </section>
            <section
                aria-label="Controls"
                className="relative flex min-h-0 flex-col overflow-hidden border-t-4 border-flag bg-paper text-ink [--focus:var(--color-ink)]"
            >
                {panel}
                {strip && (
                    <div className="shrink-0 border-t border-ink/15 px-3 text-center text-[0.6875rem] leading-tight text-muted max-[20rem]:px-1">
                        <SlopLine />
                    </div>
                )}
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
