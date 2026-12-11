import { useState } from 'react';

import { monsterName } from '../sprite/name.ts';
import { monsterLink } from './address.ts';
import { isInAppBrowser } from './in-app-browser.ts';
import { loseVerdict, winVerdict } from './lines.ts';
import { playedTime } from './played.ts';
import { sharePayload, shareStory, storyPath } from './share.ts';
import { useStory } from './use-story.ts';
import { cleanName, useVisitorName } from './visitor.ts';

interface Props {
    seedKey: string;
    won: boolean;
    /** How long the fights took. */
    playedMs: number;
    /** The site's public address, which the shared link is built on. */
    siteUrl: string;
}

/** Selects the link, so a browser that will not copy it leaves it ready for a long press. */
function selectLink(field: HTMLInputElement | null): void {
    field?.focus();
    field?.select();
}

/**
 * The story image as an ordinary picture, so a long press saves it, with the ways to send it on: the share sheet where the
 * browser has one, and the link to copy (shown to select where the browser will not copy it). A visitor who gave a
 * name can put it on the picture (drawn in their browser, never sent), and what is shared waits for that picture. Inside another app's browser, which cannot do much of this, the way out is to open the site in a real one.
 */
export function StoryShare({ seedKey, won, playedMs, siteUrl }: Props) {
    const { name: monster } = monsterName(seedKey);
    const owner = cleanName(useVisitorName());
    const [withName, setWithName] = useState(false);
    const story = useStory(storyPath(seedKey, won, playedMs), withName && owner !== '' ? owner : null);
    // The story is the server's. Offline the ending is complete without it, so it leaves no broken image behind.
    const [failed, setFailed] = useState(false);
    const [copied, setCopied] = useState<'copied' | 'failed' | null>(null);
    const link = monsterLink(siteUrl, seedKey);
    const verdict = won ? winVerdict(seedKey, monster, playedTime(playedMs)) : loseVerdict(seedKey, monster);
    const payload = sharePayload(navigator, story.file, verdict, link);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(link);
            setCopied('copied');
        } catch {
            setCopied('failed');
        }
    };

    return (
        <section aria-label="Share" className="flex w-full flex-col items-center gap-3">
            {!failed && (
                <>
                    <img
                        src={story.src}
                        width={1080}
                        height={1920}
                        alt={`The story image: ${monster}, ${won ? 'defeated' : 'undefeated'}.`}
                        className="aspect-[1080/1920] w-52 border-4 border-paper bg-paper/10 text-xs"
                        onError={() => setFailed(true)}
                    />
                    <p className="m-0 text-xs text-dust">Hold the image to save</p>
                </>
            )}
            {owner !== '' && !failed && (
                <label className="flex min-h-11 items-center gap-2 text-xs font-bold">
                    <input
                        type="checkbox"
                        checked={withName}
                        onChange={(event) => setWithName(event.target.checked)}
                        className="size-5 accent-gold"
                    />
                    Put the name on it
                </label>
            )}
            {withName && story.failed && (
                <p role="status" className="m-0 text-xs text-gold">
                    The name would not go on. This is the plain picture.
                </p>
            )}
            <div className="flex w-full gap-2">
                {payload !== null && (
                    <button
                        type="button"
                        className="chip flex-1 items-center text-center text-base"
                        disabled={story.preparing}
                        onClick={() => void shareStory(payload)}
                    >
                        Share
                    </button>
                )}
                <button
                    type="button"
                    className="chip flex-1 items-center text-center text-base"
                    onClick={() => void copy()}
                >
                    {copied === 'copied' ? 'Copied' : copied === 'failed' ? 'Not copied' : 'Copy link'}
                </button>
            </div>
            {copied === 'failed' && (
                <input
                    ref={selectLink}
                    readOnly
                    value={link}
                    aria-label="Link to this monster"
                    className="min-h-11 w-full border-2 border-ink bg-paper px-2 text-base"
                    onFocus={(event) => event.currentTarget.select()}
                />
            )}
            {isInAppBrowser(navigator.userAgent) && (
                <div className="flex w-full flex-col gap-1 border-2 border-gold p-2 text-xs" data-testid="in-app-hint">
                    <p className="m-0 font-bold text-gold">Open in your browser</p>
                    <p className="m-0 break-all text-paper select-all">{siteUrl}</p>
                </div>
            )}
        </section>
    );
}
