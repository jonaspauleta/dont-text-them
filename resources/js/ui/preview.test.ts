import { describe, expect, it } from 'vite-plus/test';

import { flags } from '../game/data.ts';
import { silhouette } from '../sprite/test-helpers.ts';
import { previewSprite } from './preview.ts';

const opaque = (picked: string[]) => silhouette(previewSprite(picked)).join('').split('#').length - 1;

describe('previewSprite', () => {
    it('draws every flag picked first, and the bare body when nothing is picked', () => {
        expect(opaque([])).toBeGreaterThan(0);
        for (const flag of flags) expect(opaque([flag.id]), flag.id).toBeGreaterThan(0);
    });

    it('adds a part for each flag picked', () => {
        const [a, b, c] = ['hot-and-cold', 'love-bombing', 'situationship'];
        expect(opaque([a!, b!])).toBeGreaterThan(opaque([a!]));
        expect(opaque([a!, b!, c!])).toBeGreaterThan(opaque([a!, b!]));
    });

    it("keeps the first pick's colours while the rest are of its type", () => {
        const [first, second] = flags.filter((flag) => flag.type === flags[0]!.type);

        expect(previewSprite([first!.id, second!.id]).palette).toEqual(previewSprite([first!.id]).palette);
    });
});
