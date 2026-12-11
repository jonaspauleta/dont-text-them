/** The last two lines of what happened. The older one is quieter. */
export function BattleLog({ lines }: { lines: readonly string[] }) {
    const [older, newest] = [lines.at(-2), lines.at(-1)];

    return (
        <ol
            // Room for two lines that each wrap onto two, so the chips below do not move as the log fills.
            className="m-0 min-h-[3.5rem] list-none space-y-0.5 p-0 text-[0.6875rem] leading-[1.2]"
            aria-live="polite"
            aria-label="Log"
        >
            {older !== undefined && <li className="text-muted">{older}</li>}
            {newest !== undefined && <li className="font-bold">{newest}</li>}
        </ol>
    );
}
