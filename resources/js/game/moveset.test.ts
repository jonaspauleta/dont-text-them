import { describe, expect, it } from 'vite-plus/test';

import { types } from './data.ts';
import { drawMoveset, isStrong, isWeak, MOVES_PER_TURN } from './moveset.ts';

describe('drawMoveset', () => {
    it('offers four different playable moves, one strong and one weak, against every type', () => {
        for (const { id } of types) {
            for (let seed = 0; seed < 300; seed++) {
                const { moves } = drawMoveset(seed, id);
                expect(moves).toHaveLength(MOVES_PER_TURN);
                expect(new Set(moves).size).toBe(MOVES_PER_TURN);
                expect(moves.some((move) => move.disabled)).toBe(false);
                expect(moves.some((move) => isStrong(move, id))).toBe(true);
                expect(moves.some((move) => !isStrong(move, id) && isWeak(move, id))).toBe(true);
            }
        }
    });

    it('moves the generator on and repeats for the same state', () => {
        const first = drawMoveset(42, 'hot');
        expect(first).toEqual(drawMoveset(42, 'hot'));
        expect(first.rngState).not.toBe(42);
    });

    it('does not always put the strong move first', () => {
        const firsts = new Set(
            Array.from({ length: 50 }, (_, seed) => isStrong(drawMoveset(seed, 'hot').moves[0]!, 'hot')),
        );
        expect(firsts).toEqual(new Set([true, false]));
    });
});
