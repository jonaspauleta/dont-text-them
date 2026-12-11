import { expect, it } from 'vite-plus/test';

import { BATCH_MS, createBatcher } from './batch.ts';
import { testWallClock } from './test-helpers.ts';

it('sends the taps of each quarter second as one count', () => {
    const clock = testWallClock('2026-12-11T01:30:00Z');
    const sent: number[] = [];
    const batcher = createBatcher(clock, (count) => sent.push(count));

    batcher.tap();
    batcher.tap();
    clock.advance(BATCH_MS - 1);
    batcher.tap();
    expect(sent).toEqual([]);
    clock.advance(1);
    expect(sent).toEqual([3]);

    clock.advance(10 * BATCH_MS);
    expect(sent).toEqual([3]);
    batcher.tap();
    clock.advance(BATCH_MS);
    expect(sent).toEqual([3, 1]);
});

it('sends what is waiting when it stops, and nothing after', () => {
    const clock = testWallClock('2026-12-11T01:30:00Z');
    const sent: number[] = [];
    const batcher = createBatcher(clock, (count) => sent.push(count));

    batcher.tap();
    batcher.tap();
    batcher.stop();
    clock.advance(BATCH_MS);

    expect(sent).toEqual([2]);
});
