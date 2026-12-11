import { NAME_MAX, useVisitorName, visitor } from './visitor.ts';

interface Props {
    /** The visitor is in the field (true), or has left it (false): the reveal waits for them while they type. */
    onHold: (held: boolean) => void;
}

/** The one optional field: a name for the name card. It is kept in memory for this page load and goes nowhere. */
export function NameField({ onHold }: Props) {
    const name = useVisitorName();

    return (
        <label className="mb-2 flex items-center gap-2 text-xs font-bold">
            <span className="shrink-0">Your name (optional)</span>
            <input
                type="text"
                value={name}
                maxLength={NAME_MAX}
                autoComplete="off"
                autoCapitalize="words"
                spellCheck={false}
                enterKeyHint="done"
                className="min-h-11 min-w-0 flex-1 border-2 border-ink bg-paper px-2 text-base font-normal"
                onChange={(event) => visitor.setName(event.target.value)}
                onFocus={() => onHold(true)}
                onBlur={() => onHold(false)}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') event.currentTarget.blur();
                }}
            />
        </label>
    );
}
