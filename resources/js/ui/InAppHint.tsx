import { LinkField, useCopyLink } from './CopyLink.tsx';

/**
 * For a visitor inside another app's browser, which cannot save or share the story the way a browser does: the address of
 * the picture itself, to open in a real browser and save from there. The home address would start a new game instead.
 */
export function InAppHint({ imageLink }: { imageLink: string }) {
    const { state, copy, field } = useCopyLink(imageLink);

    return (
        <div className="flex w-full flex-col gap-2 border-2 border-gold p-2 text-xs" data-testid="in-app-hint">
            <p className="m-0 font-bold text-gold">Open in your browser</p>
            <LinkField link={imageLink} label="Link to the story image" field={field} />
            <button type="button" className="chip w-full items-center text-center text-base" onClick={copy}>
                {state === 'copied' ? 'Copied' : state === 'failed' ? 'Not copied' : 'Copy image link'}
            </button>
        </div>
    );
}
