import { BASE_POWER } from './battle.ts';
import { effectiveness } from './chart.ts';
import type { PlayerMove, TypeId } from './data.ts';

/** Expected damage before the roll: what a player who reads the chart would rank moves by. */
export const damage = (move: PlayerMove, defender: TypeId): number =>
    move.power === 0 ? 0 : (move.power + BASE_POWER) * effectiveness(move.type, defender);

/**
 * The move a test player takes from `moves` against `defender`: a "best" player the one that hits hardest, a "worst" player
 * the one that hits least, and on a tie the one that adds most to the urge.
 */
export function pickMove(moves: readonly PlayerMove[], defender: TypeId, player: 'best' | 'worst'): PlayerMove {
    const sign = player === 'best' ? -1 : 1;

    return [...moves].sort((a, b) => sign * (damage(a, defender) - damage(b, defender)) || b.urge - a.urge)[0]!;
}
