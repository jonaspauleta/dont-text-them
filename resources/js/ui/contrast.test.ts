import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vite-plus/test';

const css = readFileSync('resources/css/theme.css', 'utf8');

function colour(name: string): [number, number, number] {
    const hex = new RegExp(`--color-${name}: #([0-9a-f]{6});`).exec(css)?.[1];
    if (hex === undefined) throw new Error(`No colour named ${name} in theme.css.`);

    return [0, 2, 4].map((start) => Number.parseInt(hex.slice(start, start + 2), 16)) as [number, number, number];
}

/** WCAG 2.2 contrast ratio. */
function contrast(a: string, b: string): number {
    const luminance = (name: string) => {
        const [r, g, bl] = colour(name).map((channel) => {
            const value = channel / 255;

            return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
        });

        return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
    };
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);

    return (light! + 0.05) / (dark! + 0.05);
}

describe('the panel colours', () => {
    it('keep small text at 4.5 to 1 or better: the order badge, the chips and the muted text', () => {
        expect(contrast('paper', 'flag-deep')).toBeGreaterThanOrEqual(4.5);
        expect(contrast('paper', 'ink')).toBeGreaterThanOrEqual(4.5);
        expect(contrast('muted', 'paper')).toBeGreaterThanOrEqual(4.5);
    });

    it('keep the focus ring at 3 to 1 against what it sits on: ink on the paper panel, gold on the dark page', () => {
        expect(contrast('ink', 'paper')).toBeGreaterThanOrEqual(3);
        expect(contrast('gold', 'ink')).toBeGreaterThanOrEqual(3);
    });
});
