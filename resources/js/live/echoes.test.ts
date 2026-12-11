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

it('counts a slot with arithmetic, so a busy night costs what a quiet one does', () => {
    const busy = { total: 2_000_000_000, hits: [[870, 2_000_000_000]] as const };
    const started = performance.now();

    expect(echoesBetween(busy, 870, 875)).toBe(1_000_000_000);
    expect(echoesBetween(busy, 0, 3600)).toBe(2_000_000_000);
    expect(echoesBetween(busy, 880, 3600)).toBe(0);
    // Counting two billion hits one by one takes seconds.
    expect(performance.now() - started).toBeLessThan(100);
});

it('puts three hits in a slot a third of it apart', () => {
    const three = { total: 3, hits: [[100, 3]] as const };

    expect([100, 103, 104, 106, 107, 110].map((second) => echoesBetween(three, 100, second))).toEqual([
        0, 1, 2, 2, 3, 3,
    ]);
});

it('replays every hit once however the hour is cut up', () => {
    let replayed = 0;
    for (let second = 0; second < 3600; second += 0.25) replayed += echoesBetween(night, second, second + 0.25);

    expect(replayed).toBe(night.total);
});
