import { type RefObject, useEffect, useRef, useState } from 'react';

import { writeToClipboard } from './clipboard.ts';

/**
 * Copies `link` to the clipboard. A browser that will not copy leaves the link selected in its field, ready for a long
 * press, and `state` says which way the last try went.
 */
export function useCopyLink(link: string): {
    state: 'copied' | 'failed' | null;
    copy: () => void;
    field: RefObject<HTMLInputElement | null>;
} {
    const field = useRef<HTMLInputElement>(null);
    const [state, setState] = useState<'copied' | 'failed' | null>(null);

    const select = () => {
        field.current?.focus();
        field.current?.select();
    };
    // A field that appears only once the copy has failed is not there yet when the failure comes.
    useEffect(() => {
        if (state === 'failed') select();
    }, [state]);

    const copy = () => {
        void writeToClipboard(link, navigator.clipboard).then((copied) => {
            setState(copied ? 'copied' : 'failed');
            if (!copied) select();
        });
    };

    return { state, copy, field };
}

interface FieldProps {
    link: string;
    /** What the field is called for a screen reader. */
    label: string;
    field: RefObject<HTMLInputElement | null>;
}

/** The link in a field that selects itself when touched, so a long press can copy it where the button cannot. */
export function LinkField({ link, label, field }: FieldProps) {
    return (
        <input
            ref={field}
            readOnly
            value={link}
            aria-label={label}
            className="min-h-11 w-full border-2 border-ink bg-paper px-2 text-base text-ink"
            onFocus={(event) => event.currentTarget.select()}
        />
    );
}
