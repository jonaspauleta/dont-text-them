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

/** The four moves on offer, and BLOCK, which is always greyed out and always says so when tapped. */
export function MoveChips({ moves, waiting, onMove }: Props) {
    return (
        <div className="grid grid-cols-2 gap-x-2 gap-y-2.5 pb-1">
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
                        <span>{move.name}</span>
                        <span className="text-[0.6875rem] font-normal text-sand">
                            {typeNames.get(move.type)} · urge {urge > 0 ? `+${urge}` : urge}
                        </span>
                    </button>
                );
            })}
            <button type="button" className="chip col-span-2" aria-disabled="true" onClick={() => onMove(block.id)}>
                <span>{block.name}</span>
            </button>
        </div>
    );
}
