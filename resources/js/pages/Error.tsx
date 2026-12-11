import { usePage } from '@inertiajs/react';

import { copy } from '../game/data.ts';
import { lineFor } from '../ui/lines.ts';
import { SlopLine } from '../ui/SlopLine.tsx';

interface Props {
    error: {
        status: number;
        message: string;
    };
}

/** A missing page says one of the game's own lines, the same one for the same address. Any other error says what it is. */
export default function Error({ error }: Props) {
    const { url } = usePage();
    const missing = error.status === 404;

    return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-white px-6 text-[#1b1b18]">
            <main className="flex items-center gap-4 text-[#706f6c]">
                {missing ? (
                    <p className="m-0 max-w-[24rem] text-sm">{lineFor(copy.system.notFound, url, 'not-found')}</p>
                ) : (
                    <>
                        <span className="border-r border-[#1b1b18]/10 pr-4 text-lg font-medium text-[#1b1b18]">
                            {error.status}
                        </span>
                        <p className="text-sm">{error.message}</p>
                    </>
                )}
            </main>
            <SlopLine className="text-[#706f6c]" />
        </div>
    );
}
