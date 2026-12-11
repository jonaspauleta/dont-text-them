/** The chaos level a layer first appears at (spec section 6). A layer stays on at every level above it. */
const FIRST_LEVEL = {
    numbers: 1,
    coins: 1,
    shake: 1,
    hitStop: 1,
    combo: 2,
    currency: 2,
    achievements: 2,
    slot: 3,
    secondCurrency: 3,
    notifications: 4,
    ads: 4,
    ticker: 4,
    confetti: 5,
    scientific: 5,
} as const;

export type Layers = { readonly [Layer in keyof typeof FIRST_LEVEL]: boolean };

/** Which layers a chaos level has on. */
export function layersFor(level: number): Layers {
    const entries = Object.entries(FIRST_LEVEL).map(([layer, first]) => [layer, level >= first]);

    return Object.fromEntries(entries) as Layers;
}
