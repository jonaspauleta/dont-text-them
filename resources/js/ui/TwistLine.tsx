/**
 * The twist's line that is being said, the only one on the stage: at a large text size a second line would not fit above
 * the monster, and each line is said once. Before the first line there is nothing to read.
 */
export function TwistLine({ line }: { line: string | undefined }) {
    return (
        <div
            className="pointer-events-none absolute inset-x-0 top-0 p-4 text-center max-[20rem]:p-2"
            aria-live="polite"
        >
            {line !== undefined && (
                <p className="m-0 bg-ink/85 px-2 py-1 text-sm leading-snug font-bold text-gold max-[20rem]:text-xs">
                    {line}
                </p>
            )}
        </div>
    );
}
