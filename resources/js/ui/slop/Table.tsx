import { grouped } from './format.ts';

type Cell = string | number;

interface Props {
    caption: string;
    head: string[];
    rows: Cell[][];
    total: Cell[];
}

const show = (cell: Cell): string => (typeof cell === 'number' ? grouped(cell) : cell);
const align = (cell: Cell): string => (typeof cell === 'number' ? 'text-right tabular-nums' : 'text-left');

/** A ledger table with a total row. On a narrow screen it scrolls sideways inside its own box. */
export function Table({ caption, head, rows, total }: Props) {
    return (
        <div
            role="region"
            aria-label={caption}
            tabIndex={0}
            className="overflow-x-auto border-2 border-paper/25 text-sm"
        >
            <table className="w-full min-w-[34rem] border-collapse">
                <caption className="sr-only">{caption}</caption>
                <thead>
                    <tr className="border-b-2 border-paper/25 text-xs tracking-wider text-dust uppercase">
                        {head.map((label, column) => (
                            <th key={label} scope="col" className={`p-2 font-bold ${align(total[column]!)}`}>
                                {label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row) => (
                        <tr key={String(row[0])} className="border-b border-paper/15 align-top">
                            {row.map((cell, column) => (
                                <td key={head[column]} className={`p-2 ${align(cell)}`}>
                                    {show(cell)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
                <tfoot>
                    <tr className="font-bold text-gold">
                        {total.map((cell, column) => (
                            <th
                                key={head[column]}
                                scope={column === 0 ? 'row' : undefined}
                                className={`p-2 ${align(cell)}`}
                            >
                                {show(cell)}
                            </th>
                        ))}
                    </tr>
                </tfoot>
            </table>
        </div>
    );
}
