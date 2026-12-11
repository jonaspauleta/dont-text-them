import type { CSSProperties } from 'react';

import { type PlayerMove, playerMoves, types } from '../game/data.ts';
import { sprite } from '../sprite/data.ts';

interface Props {
    moves: readonly PlayerMove[];
    /** The visitor cannot move now: the opponent is answering, or something else has the fight. */
    waiting: boolean;
    onMove: (moveId: string) => void;
}

const typeNames = new Map(types.map((type) => [type.id, type.name]));
const block = playerMoves.find((move) => move.disabled)!;

/** The four moves on offer, two to a row, or all four in one row on a short, wide screen. */
export function MoveChips({ moves, waiting, onMove }: Props) {
    return (
        <div className="grid grid-cols-2 gap-x-2 gap-y-2 pb-1 max-[20rem]:grid-cols-1 short-wide:grid-cols-4">
            {moves.map((move) => {
                const urge = move.urge + (move.selfDamage ?? 0);

                return (
                    <button
                        key={move.id}
                        type="button"
                        className="chip"
                        style={{ '--chip-accent': sprite.palettes[move.type][2] } as CSSProperties}
                        aria-disabled={waiting}
                        onClick={() => !waiting && onMove(move.id)}
                    >
                        <span className="text-xs">{move.name}</span>
                        <span className="text-[0.625rem] font-normal text-sand">
                            {typeNames.get(move.type)} · urge {urge > 0 ? `+${urge}` : urge}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}

/** BLOCK looks greyed out and always says so when tapped. It can be pressed, so it is not announced as disabled. */
export function BlockChip({ onBlock }: { onBlock: (moveId: string) => void }) {
    return (
        <button
            type="button"
            className="chip chip-muted w-full items-center text-center"
            onClick={() => onBlock(block.id)}
        >
            {block.name}
        </button>
    );
}
