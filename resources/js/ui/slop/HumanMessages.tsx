import { grouped } from './format.ts';
import { TITLE } from './titles.ts';

interface Props {
    messages: string[];
    approved: string;
}

/**
 * The centrepiece: every message the owner typed, in order. Each is set in a plain block with its number, exactly as
 * stored: React escapes the text, and pre-wrap keeps its line breaks.
 */
export function HumanMessages({ messages, approved }: Props) {
    return (
        <section aria-labelledby="human" className="flex flex-col gap-4">
            <h2 id="human" className={`${TITLE} text-center text-3xl sm:text-5xl`}>
                The complete human contribution
            </h2>
            <p className="m-0 text-center text-sm text-dust">
                {grouped(messages.length)} messages, word for word, in the order they were typed. Approved for
                publication on {approved}.
            </p>
            <ol className="m-0 flex list-none flex-col gap-4 p-0">
                {messages.map((message, position) => (
                    // The list is fixed and never reordered, and the messages may repeat, so the position is the key.
                    <li key={position} className="flex gap-3 border-l-4 border-flag bg-paper/5 p-3 sm:gap-4 sm:p-4">
                        <span
                            aria-hidden="true"
                            className="w-8 shrink-0 text-right text-xl font-bold text-gold tabular-nums"
                        >
                            {position + 1}
                        </span>
                        <p className="m-0 min-w-0 text-base leading-relaxed break-words whitespace-pre-wrap sm:text-lg">
                            {message}
                        </p>
                    </li>
                ))}
            </ol>
        </section>
    );
}
