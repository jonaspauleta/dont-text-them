import { SlopLine } from './SlopLine.tsx';

const INSTAGRAM = 'https://instagram.com/jonaspauleta';
const X = 'https://x.com/jonaspauleta';
const HELPLINES = 'https://findahelpline.com';

/** Tall and wide enough to tap, at 44 pixels, though the words are small. */
const link = 'inline-flex min-h-11 min-w-11 items-center justify-center underline underline-offset-2';

/** The credit, with a link to each of the owner's profiles. The visible words are the credit line, in full. */
function Credit() {
    return (
        <p className="m-0 text-xs text-dust">
            built by{' '}
            <a
                className={link}
                href={INSTAGRAM}
                aria-label="João on Instagram"
                target="_blank"
                rel="noopener noreferrer"
            >
                João
            </a>{' '}
            ·{' '}
            <a className={link} href={X} aria-label="@jonaspauleta on X" target="_blank" rel="noopener noreferrer">
                @jonaspauleta
            </a>
        </p>
    );
}

/** A quiet line for the night that is not a game. It says it once, and does not explain. */
export function Helpline({ className = '' }: { className?: string }) {
    return (
        <p className={`m-0 text-xs text-dust ${className}`}>
            <a className={link} href={HELPLINES} target="_blank" rel="noopener noreferrer">
                If tonight is actually rough, talk to a person.
            </a>
        </p>
    );
}

/** The foot of a page: who built it, the helpline and the slop line. The receipts page leaves out the credit. */
export function Footer({ credited = true }: { credited?: boolean }) {
    return (
        <footer className="mt-auto flex flex-col items-center gap-2 pt-4 text-center">
            {credited && <Credit />}
            <Helpline />
            <SlopLine className="text-dust" />
        </footer>
    );
}
