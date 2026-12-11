import { friendLink } from './address.ts';
import { LinkField, useCopyLink } from './CopyLink.tsx';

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
    const { state, copy, field } = useCopyLink(link);

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 py-2">
            <h2 className="m-0 text-[0.6875rem] font-bold tracking-widest uppercase">Your friend's ex is ready</h2>
            <LinkField link={link} label="Link to your friend's ex" field={field} />
            <button type="button" className="chip w-full items-center text-center text-base" onClick={copy}>
                {state === 'copied' ? 'Copied' : 'Copy link'}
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
