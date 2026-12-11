import { Prng } from '../sprite/prng.ts';
import { effectiveness } from './chart.ts';
import { type PlayerMove, playerMoves, type TypeId } from './data.ts';

export const MOVES_PER_TURN = 4;

const playable = playerMoves.filter((move) => !move.disabled);

/** A move that does damage, hits the defender's weakness and does not backfire. */
export function isStrong(move: PlayerMove, defender: TypeId): boolean {
    return move.power > 0 && move.selfDamage === undefined && effectiveness(move.type, defender) === 2;
}

/** A move that barely lands, lands on a resisting type, or adds to the visitor's own urge. */
export function isWeak(move: PlayerMove, defender: TypeId): boolean {
    return move.power <= 10 || move.selfDamage !== undefined || effectiveness(move.type, defender) === 0.5;
}

/**
 * The four moves offered this turn, in a seeded order: one strong against `defender`, one weak or backfiring, and two
 * more from the rest of the pool, all different.
 */
export function drawMoveset(rngState: number, defender: TypeId): { moves: PlayerMove[]; rngState: number } {
    const random = new Prng(rngState);
    const pick = (pool: readonly PlayerMove[]) => pool[random.below(pool.length)]!;

    const strong = pick(playable.filter((move) => isStrong(move, defender)));
    const weak = pick(playable.filter((move) => !isStrong(move, defender) && isWeak(move, defender)));
    const moves = [strong, weak];
    while (moves.length < MOVES_PER_TURN) {
        moves.push(pick(playable.filter((move) => !moves.includes(move))));
    }

    for (let i = moves.length - 1; i > 0; i--) {
        const j = random.below(i + 1);
        [moves[i], moves[j]] = [moves[j]!, moves[i]!];
    }

    return { moves, rngState: random.state };
}
