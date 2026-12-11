/** A place REJECT ALL can stand, as shares from 0 to 1 of the room it has to run in: across, and down. */
export interface Spot {
    readonly x: number;
    readonly y: number;
}

/** Where the button starts: low and in the middle, under the thumb that tapped to bring the banner. */
export const START = 5;

export const SPOTS: readonly Spot[] = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 1 },
    { x: 0.5, y: 0 },
    { x: 0.5, y: 1 },
];

/** How many of the spots it stood in last it will not go back to: it never runs to where it just was. */
const MEMORY = 2;

export interface Room {
    /** The room the button's top left corner has to run in, in pixels. */
    readonly width: number;
    readonly height: number;
    /** The button's own size, which is part of where its middle stands. */
    readonly button: { readonly width: number; readonly height: number };
}

const middle = ({ x, y }: Spot, room: Room): Spot => ({
    x: x * room.width + room.button.width / 2,
    y: y * room.height + room.button.height / 2,
});

/** Whether the button, standing in the two spots, would cover a point in common: a thumb on one could hit the other. */
const overlap = (a: Spot, b: Spot, room: Room): boolean =>
    Math.abs(a.x - b.x) * room.width < room.button.width && Math.abs(a.y - b.y) * room.height < room.button.height;

/**
 * The spot the button runs to after a tap at `thumb` (pixels from the room's corner): the one farthest from the thumb that
 * it has not stood in lately, and that shares no point with the spot it stands in, so no thumb that tapped it can tap it
 * again where it lands. Where the room is too small for that, the farthest spot will do. `recent` holds the spots it has
 * stood in, latest last.
 */
export function escapeFrom(thumb: Spot, recent: readonly number[], room: Room): number {
    const standing = SPOTS[recent.at(-1)!]!;
    const away = SPOTS.map((spot, index) => {
        const { x, y } = middle(spot, room);

        return { index, spot, from: Math.hypot(x - thumb.x, y - thumb.y) };
    })
        .filter(({ index }) => !recent.slice(-MEMORY).includes(index))
        .sort((a, b) => b.from - a.from || a.index - b.index);
    const clear = away.filter(({ spot }) => !overlap(spot, standing, room));

    return (clear[0] ?? away[0]!).index;
}

/** Where the button's middle stands in a spot, in pixels: a thumb that tapped it taps about here. */
export const middleOf = (spot: number, room: Room): Spot => middle(SPOTS[spot]!, room);
