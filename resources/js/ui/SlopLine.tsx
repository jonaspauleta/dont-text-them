import { usePage } from '@inertiajs/react';

/**
 * The line every page carries: one of the footer lines of copy.json, which the server fills in. It links to the receipts with a full page
 * load, so leaving the game also leaves its timers and its live connection behind. It has a file of its own so the
 * picker, which is part of the first load, does not take the rest of the footer with it.
 */
export function SlopLine({ className = '' }: { className?: string }) {
    const { slop_footer } = usePage<{ slop_footer: string }>().props;

    return (
        <p className={`m-0 text-xs max-[20rem]:text-[0.625rem] ${className}`}>
            <a
                className="inline-flex min-h-11 min-w-11 items-center justify-center underline underline-offset-2"
                href="/slop"
            >
                {slop_footer}
            </a>
        </p>
    );
}
