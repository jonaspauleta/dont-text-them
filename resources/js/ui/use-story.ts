import { useEffect, useMemo, useState } from 'react';

/** The story image of an ending, as the page shows it and as a file to share. */
export interface Story {
    /** What the image shows: the server's story, or a copy with the visitor's name on it once that is drawn. Not there while the one request for it is out. */
    readonly src: string | undefined;
    /** The same picture as a PNG file, once it is here. Never the plain story while a named one is still on its way. */
    readonly file: File | null;
    /** The file is wanted and not here yet, so a share now would go without it. */
    readonly preparing: boolean;
    /** A name was asked for and could not be drawn: the plain story is what is shown, and what would be shared. The caller drops the request. */
    readonly failed: boolean;
}

interface Held {
    readonly blob: Blob;
    readonly url: string;
}

/**
 * The story at `path`. Where the page needs it as a file (`wantFile`: the share sheet takes files, which it opens only on
 * a tap, so there is no time to fetch then; or a `name` is to be drawn on it) it is fetched once and shown from that copy,
 * which is the one request for the image. Elsewhere the page shows it as an ordinary picture, and fetches it again only for a name.
 * With a `name`, the story with the name drawn on it takes over once it is ready, and until then (or if it never comes)
 * `preparing` and `failed` say which picture the page really has. The drawing is in a chunk of its own, loaded only
 * for a visitor who asks for it, and it stays in the browser.
 */
export function useStory(path: string, name: string | null, wantFile: boolean): Story {
    const [plain, setPlain] = useState<Held | null>(null);
    const [plainFailed, setPlainFailed] = useState(false);
    const [drawn, setDrawn] = useState<Held | null>(null);
    const [drawFailed, setDrawFailed] = useState(false);
    const asked = name !== null;
    const fetching = wantFile || asked;

    useEffect(() => {
        if (!fetching) return;
        let current = true;
        let url: string | null = null;
        void fetch(path)
            .then((response) => (response.ok ? response.blob() : Promise.reject(new Error(response.statusText))))
            .then(
                (blob) => {
                    if (!current) return;
                    url = URL.createObjectURL(blob);
                    setPlain({ blob, url });
                },
                () => current && setPlainFailed(true),
            );

        return () => {
            current = false;
            setPlain(null);
            setPlainFailed(false);
            if (url !== null) URL.revokeObjectURL(url);
        };
    }, [path, fetching]);

    useEffect(() => {
        if (plain === null || name === null) return;
        let current = true;
        let url: string | null = null;
        void import('./name-on-story.ts')
            .then(({ putName }) => putName(plain.blob, name))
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

    const failed = asked && (drawFailed || plainFailed);
    const blob = asked ? (drawn?.blob ?? (failed ? plain?.blob : null)) : plain?.blob;
    const file = useMemo(() => (blob ? new File([blob], 'story.png', { type: 'image/png' }) : null), [blob]);
    const preparing = fetching && file === null && !plainFailed;
    // A page that needs the file shows that copy, and holds the picture back while the request is out, so the image is not
    // asked for twice. If the request fails, the picture asks.
    const src = drawn?.url ?? (wantFile ? (plain?.url ?? (plainFailed ? path : undefined)) : path);

    return { src, file, preparing, failed };
}
