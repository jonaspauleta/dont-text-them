import { cardSeconds } from './played.ts';

/**
 * The story image of a monster's ending. Only a win names the time, and only one the image can write, so a lost story
 * is one image for every play.
 */
export function storyPath(seedKey: string, won: boolean, playedMs: number): string {
    if (!won) return `/story/${seedKey}/lose.png`;
    const seconds = cardSeconds(playedMs);

    return `/story/${seedKey}/win.png${seconds === null ? '' : `?t=${seconds}`}`;
}

/** What a browser can say about the payloads it shares: the `canShare` of `navigator`, if it has one. */
interface Sharer {
    canShare?: (data?: ShareData) => boolean;
}

/**
 * What to hand the share sheet: the story as a file with the text and the address, or the text and the address alone
 * when the browser takes no files. Null when it takes neither, or cannot share at all.
 */
export function sharePayload(sharer: Sharer, file: File | null, text: string, url: string): ShareData | null {
    if (typeof sharer.canShare !== 'function') return null;
    const candidates: ShareData[] = [...(file === null ? [] : [{ files: [file], text, url }]), { text, url }];

    return candidates.find((candidate) => sharer.canShare!(candidate)) ?? null;
}

/** Opens the share sheet. A visitor who closes it has not failed at anything, and a sheet that will not open leaves the copy button. */
export async function shareStory(payload: ShareData): Promise<void> {
    try {
        await navigator.share(payload);
    } catch {
        // Nothing to report: the sheet was closed, or the browser refused it.
    }
}
