/** The last two lines of what happened. The older one is quieter. */
export function BattleLog({ lines }: { lines: readonly string[] }) {
    const [older, newest] = [lines.at(-2), lines.at(-1)];

    return (
        <ol
            className="m-0 min-h-[4.25rem] list-none space-y-1 p-0 text-xs leading-snug"
            aria-live="polite"
            aria-label="Log"
        >
            {older !== undefined && <li className="text-muted">{older}</li>}
            {newest !== undefined && <li className="font-bold">{newest}</li>}
        </ol>
    );
}
