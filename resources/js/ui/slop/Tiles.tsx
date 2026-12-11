import { grouped } from './format.ts';
import type { Receipts } from './types.ts';

const TILES: readonly { label: string; key: keyof Receipts }[] = [
    { label: 'Agents', key: 'agents' },
    { label: 'Tokens', key: 'tokens' },
    { label: 'Tool calls', key: 'tool_calls' },
    { label: 'Commits', key: 'commits' },
    { label: 'Tests', key: 'tests' },
    { label: 'Human messages', key: 'human_messages' },
];

/** The receipts, numbers first. */
export function Tiles({ receipts, revision }: { receipts: Receipts; revision: string }) {
    return (
        <dl className="m-0 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {TILES.map(({ label, key }) => (
                <div
                    key={key}
                    className="flex flex-col-reverse justify-end gap-1 border-2 border-paper/25 bg-paper/5 p-3"
                >
                    <dt className="text-xs tracking-widest text-dust uppercase">
                        {key === 'commits' ? `${label} at ${revision}` : label}
                    </dt>
                    <dd className="m-0 text-2xl font-bold break-words text-gold tabular-nums sm:text-3xl">
                        {grouped(receipts[key])}
                    </dd>
                </div>
            ))}
        </dl>
    );
}
