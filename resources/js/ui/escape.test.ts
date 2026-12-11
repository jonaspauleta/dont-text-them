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
