import { expect, it } from 'vite-plus/test';

import { echoesBetween } from './echoes.ts';

const night = {
    total: 7,
    hits: [
        [870, 5],
        [1860, 2],
    ] as const,
};

it('replays each slot’s hits spread across its ten seconds', () => {
    expect(echoesBetween(night, 0, 870)).toBe(0);
    expect(echoesBetween(night, 870, 872)).toBe(1);
    expect(echoesBetween(night, 870, 880)).toBe(5);
    expect(echoesBetween(night, 874, 876)).toBe(1);
    expect(echoesBetween(night, 1860, 1865)).toBe(1);
    expect(echoesBetween(night, 1865, 1870)).toBe(1);
});

it('replays every hit once however the hour is cut up', () => {
    let replayed = 0;
    for (let second = 0; second < 3600; second += 0.25) replayed += echoesBetween(night, second, second + 0.25);

    expect(replayed).toBe(night.total);
});
