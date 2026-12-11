import { describe, expect, it } from 'vite-plus/test';

import { escapeFrom, middleOf, type Room, SPOTS, START } from './escape.ts';

const room: Room = { width: 200, height: 40, button: { width: 120, height: 44 } };
const apart = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('where REJECT ALL runs', () => {
    it('goes to the spot farthest from the thumb', () => {
        const thumb = middleOf(2, room);

        expect(escapeFrom(thumb, [2], room)).toBe(1);
    });

    it('ends up farther from the thumb than where it was, from every spot', () => {
        for (let from = 0; from < SPOTS.length; from++) {
            const thumb = middleOf(from, room);
            const to = escapeFrom(thumb, [from], room);

            expect(apart(middleOf(to, room), thumb), `from ${from}`).toBeGreaterThan(0);
        }
    });

    it('does not go back to a spot it stood in last, so it never ping-pongs between two corners', () => {
        const visited = [START];
        for (let tap = 0; tap < 6; tap++) {
            const next = escapeFrom(middleOf(visited.at(-1)!, room), visited, room);
            expect(visited.slice(-2)).not.toContain(next);
            visited.push(next);
        }
        expect(new Set(visited).size).toBeGreaterThan(3);
    });

    it('keeps moving where the room is only one button tall, as it is at a large text size', () => {
        const narrow: Room = { width: 32, height: 0, button: { width: 80, height: 44 } };
        const visited = [START];
        for (let tap = 0; tap < 14; tap++) {
            const from = middleOf(visited.at(-1)!, narrow);
            const next = escapeFrom(from, visited, narrow);

            expect(apart(middleOf(next, narrow), from), `tap ${tap}`).toBeGreaterThanOrEqual(16);
            visited.push(next);
        }
    });

    it('never lands where a thumb that tapped it could tap it again, in the room of a small phone at 200% zoom', () => {
        // 128 px across the arena, an 80 px button, and two buttons of height.
        const small: Room = { width: 48, height: 68, button: { width: 80, height: 44 } };
        for (let from = 0; from < SPOTS.length; from++) {
            const { x, y } = middleOf(from, small);
            // The thumb may have tapped anywhere on the button, its edges included.
            for (const [dx, dy] of [-1, -0.5, 0, 0.5, 1].flatMap((dx) => [-1, -0.5, 0, 0.5, 1].map((dy) => [dx, dy]))) {
                const thumb = { x: x + (dx! * small.button.width) / 2, y: y + (dy! * small.button.height) / 2 };
                const there = middleOf(escapeFrom(thumb, [from], small), small);

                const apartAcross = Math.abs(x - there.x) >= small.button.width;
                const apartDown = Math.abs(y - there.y) >= small.button.height;
                expect(apartAcross || apartDown, `from ${from}, thumb ${dx} ${dy}`).toBe(true);
            }
        }
    });

    it('keeps clear of a thumb on the edge of the button, though a spot that overlaps it is farther away', () => {
        const wide: Room = { width: 80, height: 10, button: { width: 80, height: 44 } };
        const next = middleOf(escapeFrom({ x: 80, y: 0 }, [0], wide), wide);

        expect(Math.abs(next.x - middleOf(0, wide).x)).toBeGreaterThanOrEqual(wide.button.width);
    });

    it('stays inside the room whatever the thumb does', () => {
        for (const thumb of [
            { x: -50, y: -50 },
            { x: 500, y: 300 },
            { x: 100, y: 20 },
        ]) {
            const spot = SPOTS[escapeFrom(thumb, [START], room)]!;

            expect(spot.x).toBeGreaterThanOrEqual(0);
            expect(spot.x).toBeLessThanOrEqual(1);
            expect(spot.y).toBeGreaterThanOrEqual(0);
            expect(spot.y).toBeLessThanOrEqual(1);
        }
    });
});
