import { useRef, useState } from 'react';

import { friendLink } from './address.ts';

interface Props {
    /** The site's public address, from the application URL. */
    siteUrl: string;
    seedKey: string;
    onAnother: () => void;
    onOwn: () => void;
}

/** The link to a friend's ex, once its three flags are picked, with the ways to carry on. */
export function FriendLink({ siteUrl, seedKey, onAnother, onOwn }: Props) {
    const link = friendLink(siteUrl, seedKey);
    const field = useRef<HTMLInputElement>(null);
    const [copied, setCopied] = useState(false);

    // A browser that will not copy leaves the link selected in its field, ready for a long press.
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
        } catch {
            field.current!.focus();
            field.current!.select();
        }
    };

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 py-2">
            <h2 className="m-0 text-[0.6875rem] font-bold tracking-widest uppercase">Your friend's ex is ready</h2>
            <input
                ref={field}
                readOnly
                value={link}
                aria-label="Link to your friend's ex"
                className="min-h-11 w-full border-2 border-ink bg-paper px-2 text-base"
                onFocus={(event) => event.currentTarget.select()}
            />
            <button
                type="button"
                className="chip w-full items-center text-center text-base"
                onClick={() => void copy()}
            >
                {copied ? 'Copied' : 'Copy link'}
            </button>
            <button type="button" className="chip w-full items-center text-center text-base" onClick={onAnother}>
                Build another
            </button>
            <button type="button" className="chip w-full items-center text-center text-base" onClick={onOwn}>
                Pick your own flags
            </button>
        </div>
    );
}
