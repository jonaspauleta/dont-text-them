import { useEffect, useMemo, useState } from 'react';

/** The story image of an ending, as the page shows it and as a file to share. */
export interface Story {
    /** What the image shows: the server's story, or a copy with the visitor's name on it once that is drawn. */
    readonly src: string;
    /** The same picture as a PNG file, once it is here. Never the plain story while a named one is still on its way. */
    readonly file: File | null;
    /** A name was asked for and its copy is not ready yet, so what is shown is not yet what would be shared. */
    readonly preparing: boolean;
    /** A name was asked for and could not be drawn: the plain story is what is shown, and what would be shared. The caller drops the request. */
    readonly failed: boolean;
}

interface Drawn {
    readonly blob: Blob;
    readonly url: string;
}

/**
 * The story at `src`, fetched once so the page has it as a file when the share sheet is asked for (the sheet needs the tap
 * that opens it, so there is no time to fetch then). With a `name`, the story with the name drawn on it takes over once it
 * is ready, and until then (or if it never comes) `preparing` and `failed` say which picture the page really has. The
 * drawing is in a chunk of its own, loaded only for a visitor who asks for it, and it stays in the browser.
 */
export function useStory(src: string, name: string | null): Story {
    const [plain, setPlain] = useState<Blob | null>(null);
    const [plainFailed, setPlainFailed] = useState(false);
    const [drawn, setDrawn] = useState<Drawn | null>(null);
    const [drawFailed, setDrawFailed] = useState(false);

    useEffect(() => {
        let current = true;
        void fetch(src)
            .then((response) => (response.ok ? response.blob() : Promise.reject(new Error(response.statusText))))
            .then(
                (blob) => current && setPlain(blob),
                () => current && setPlainFailed(true),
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
                () => current && setDrawFailed(true),
            );

        return () => {
            current = false;
            setDrawn(null);
            setDrawFailed(false);
            if (url !== null) URL.revokeObjectURL(url);
        };
    }, [plain, name]);

    const asked = name !== null;
    const failed = asked && (drawFailed || plainFailed);
    const preparing = asked && drawn === null && !failed;
    const blob = asked ? (drawn?.blob ?? (failed ? plain : null)) : plain;
    const file = useMemo(() => (blob === null ? null : new File([blob], 'story.png', { type: 'image/png' })), [blob]);

    return { src: drawn?.url ?? src, file, preparing, failed };
}
