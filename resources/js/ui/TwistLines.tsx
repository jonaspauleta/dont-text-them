/** The twist's lines so far, the newest in gold. */
export function TwistLines({ lines }: { lines: readonly string[] }) {
    return (
        <div className="pointer-events-none absolute inset-x-0 top-0 space-y-2 p-4 text-center">
            {lines.map((line, n) => (
                <p
                    key={line}
                    className={`m-0 bg-ink/85 px-2 py-1 text-sm leading-snug font-bold ${n === lines.length - 1 ? 'text-gold' : 'text-paper'}`}
                >
                    {line}
                </p>
            ))}
        </div>
    );
}
