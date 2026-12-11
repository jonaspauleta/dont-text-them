import type { CSSProperties } from 'react';

import { flags } from '../game/data.ts';
import { FLAGS_TO_PICK } from '../game/session.ts';
import { sprite } from '../sprite/data.ts';

interface Props {
    picked: readonly string[];
    onPick: (flagId: string) => void;
    /** The visitor is still looking: scrolled or touched the grid. */
    onActivity: () => void;
}

/** The 24 red flags as chips in a scrolling grid. A picked chip stays where it is and shows its order. */
export function FlagGrid({ picked, onPick, onActivity }: Props) {
    return (
        <>
            <div className="flex items-center justify-between px-3 pt-2 pb-1 text-[0.6875rem] font-bold tracking-widest uppercase">
                <h2 className="m-0 text-[inherit]">Red flags</h2>
                <div className="flex gap-1" aria-hidden="true">
                    {Array.from({ length: FLAGS_TO_PICK }, (_, n) => (
                        <span
                            key={n}
                            className={`size-2.5 border-2 border-ink ${n < picked.length ? 'bg-flag' : 'bg-transparent'}`}
                        />
                    ))}
                </div>
            </div>
            <ul
                className="m-0 grid min-h-0 flex-1 list-none grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] content-start gap-x-2 gap-y-2.5 overflow-y-auto overscroll-contain p-3 pt-1 pb-4 [touch-action:pan-y]"
                onScroll={onActivity}
                onPointerDown={onActivity}
            >
                {flags.map((flag) => {
                    const order = picked.indexOf(flag.id) + 1;

                    return (
                        <li key={flag.id} className="contents">
                            <button
                                type="button"
                                className="chip"
                                style={{ '--chip-accent': sprite.palettes[flag.type][2] } as CSSProperties}
                                aria-pressed={order > 0}
                                onClick={() => onPick(flag.id)}
                            >
                                <span>{flag.label}</span>
                                {order > 0 && (
                                    <span className="absolute -top-2 -right-1 grid size-5 place-items-center border-2 border-ink bg-flag text-[0.6875rem] text-paper">
                                        {order}
                                    </span>
                                )}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </>
    );
}
