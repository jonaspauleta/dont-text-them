import { describe, expect, it } from 'vite-plus/test';

import { effectiveness } from './chart.ts';
import { typeChart, types } from './data.ts';

describe('effectiveness', () => {
    const strong = new Set(typeChart.map((pair) => `${pair.attacker}>${pair.defender}`));

    it('rates every ordered pair of types', () => {
        for (const attacker of types) {
            for (const defender of types) {
                const expected = strong.has(`${attacker.id}>${defender.id}`)
                    ? 2
                    : strong.has(`${defender.id}>${attacker.id}`)
                      ? 0.5
                      : 1;
                expect(effectiveness(attacker.id, defender.id), `${attacker.id}>${defender.id}`).toBe(expected);
            }
        }
    });

    it('follows the chart in both directions', () => {
        expect(effectiveness('therapy', 'gaslight')).toBe(2);
        expect(effectiveness('gaslight', 'therapy')).toBe(0.5);
        expect(effectiveness('hot', 'nostalgia')).toBe(1);
        expect(effectiveness('hot', 'hot')).toBe(1);
    });
});
