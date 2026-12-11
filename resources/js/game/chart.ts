import { type TypeId, typeChart } from './data.ts';

/** How hard one type hits another: double when strong, half when the defender is strong against it. */
export type Effectiveness = 0.5 | 1 | 2;

const strongPairs = new Set(typeChart.map((pair) => `${pair.attacker}>${pair.defender}`));

export function effectiveness(attacker: TypeId, defender: TypeId): Effectiveness {
    if (strongPairs.has(`${attacker}>${defender}`)) return 2;
    if (strongPairs.has(`${defender}>${attacker}`)) return 0.5;

    return 1;
}
