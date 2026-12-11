import { useEffect, useMemo, useState } from 'react';

/** The story image of an ending, as the page shows it and as a file to share. */
export interface Story {
    /** What the image shows: the server's story, or a copy with the visitor's name on it once that is drawn. */
    readonly src: string;
    /** The same picture as a PNG file, once it is here. */
    readonly file: File | null;
}

interface Drawn {
    readonly blob: Blob;
    readonly url: string;
}

/**
 * The story at `src`, fetched once so the page has it as a file when the share sheet is asked for (the sheet needs the tap
 * that opens it, so there is no time to fetch then). With a `name`, the story with the name drawn on it takes over once it
 * is ready. The drawing is in a chunk of its own, loaded only for a visitor who asks for it, and it stays in the browser.
 * A story that does not come, or a canvas that will not draw, leaves the plain image as it was.
 */
export function useStory(src: string, name: string | null): Story {
    const [plain, setPlain] = useState<Blob | null>(null);
    const [drawn, setDrawn] = useState<Drawn | null>(null);

    useEffect(() => {
        let current = true;
        void fetch(src)
            .then((response) => (response.ok ? response.blob() : Promise.reject(new Error(response.statusText))))
            .then(
                (blob) => current && setPlain(blob),
                () => {},
            );

        return () => {
            current = false;
        };
    }, [src]);

    useEffect(() => {
        if (plain === null || name === null) return;
        let current = true;
        let url: string | null = null;
        void import('./name-on-story.ts')
            .then(({ putName }) => putName(plain, name))
            .then(
                (blob) => {
                    if (!current) return;
                    url = URL.createObjectURL(blob);
                    setDrawn({ blob, url });
                },
                () => {},
            );

        return () => {
            current = false;
            setDrawn(null);
            if (url !== null) URL.revokeObjectURL(url);
        };
    }, [plain, name]);

    const blob = drawn?.blob ?? plain;
    const file = useMemo(() => (blob === null ? null : new File([blob], 'story.png', { type: 'image/png' })), [blob]);

    return { src: drawn?.url ?? src, file };
}
