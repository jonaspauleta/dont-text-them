/** The small label above a section's content. */
export function SectionHeading({ id, children }: { id: string; children: string }) {
    return (
        <h2 id={id} className="m-0 text-xs font-bold tracking-[0.2em] text-gold uppercase">
            {children}
        </h2>
    );
}
