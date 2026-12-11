import { useEffect, useState } from 'react';

import { monsterName } from '../sprite/name.ts';
import { monsterLink } from './address.ts';
import { LinkField, useCopyLink } from './CopyLink.tsx';
import { InAppHint } from './InAppHint.tsx';
import { isInAppBrowser } from './in-app-browser.ts';
import { loseVerdict, winVerdict } from './lines.ts';
import { playedTime } from './played.ts';
import { canShareFiles, sharePayload, shareStory, storyLink, storyPath } from './share.ts';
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

/**
 * The story image as an ordinary picture, so a long press saves it, with the ways to send it on: the share sheet where the
 * browser has one, and the link to copy (shown to select where the browser will not copy it). A visitor who gave a
 * name can put it on the picture (drawn in their browser, never sent), and what is shared waits for that picture. If it
 * cannot be drawn, the tick comes off and the plain picture is what is shown and shared. Inside another app's browser, which cannot do much of this, the way out is to open the picture itself in a real one.
 */
export function StoryShare({ seedKey, won, playedMs, siteUrl }: Props) {
    const { name: monster } = monsterName(seedKey);
    const owner = cleanName(useVisitorName());
    const [withName, setWithName] = useState(false);
    const story = useStory(
        storyPath(seedKey, won, playedMs),
        withName && owner !== '' ? owner : null,
        canShareFiles(navigator),
    );
    // The story is the server's. Offline the ending is complete without it, so it leaves no broken image behind.
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        if (story.failed) setWithName(false);
    }, [story.failed]);
    const link = monsterLink(siteUrl, seedKey);
    const { state: copied, copy, field } = useCopyLink(link);
    const verdict = won ? winVerdict(seedKey, monster, playedTime(playedMs)) : loseVerdict(seedKey, monster);
    const payload = sharePayload(navigator, story.file, verdict, link);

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
                <button type="button" className="chip flex-1 items-center text-center text-base" onClick={copy}>
                    {copied === 'copied' ? 'Copied' : copied === 'failed' ? 'Not copied' : 'Copy link'}
                </button>
            </div>
            {copied === 'failed' && <LinkField link={link} label="Link to this monster" field={field} />}
            {isInAppBrowser(navigator.userAgent) && (
                <InAppHint imageLink={storyLink(siteUrl, seedKey, won, playedMs)} />
            )}
        </section>
    );
}
