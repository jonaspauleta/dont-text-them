import { LedgerTables } from './LedgerTables.tsx';
import { SectionHeading } from './SectionHeading.tsx';
import { Tiles } from './Tiles.tsx';
import type { Ledger, Receipts as ReceiptNumbers } from './types.ts';

interface Props {
    receipts: ReceiptNumbers;
    /** The commit the commit count is of. */
    revision: string;
    lines: string[];
    ledger: Ledger;
}

/** What the agents used, as totals, as remarks from the record and as the rows behind the totals. */
export function Receipts({ receipts, revision, lines, ledger }: Props) {
    return (
        <section aria-labelledby="receipts" className="flex flex-col gap-4">
            <SectionHeading id="receipts">Receipts</SectionHeading>
            <Tiles receipts={receipts} revision={revision} />
            <ul className="m-0 flex list-none flex-col gap-2 border-l-4 border-flag p-0 pl-4 text-sm leading-snug">
                {lines.map((line) => (
                    <li key={line}>{line}</li>
                ))}
            </ul>
            <LedgerTables ledger={ledger} />
        </section>
    );
}
