import { describe, expect, it } from 'vite-plus/test';

import { expectedMessages, failures, percentile, summarize } from '../../../tools/loadtest/stats.ts';

describe('percentile', () => {
    it('picks the nearest rank from sorted values', () => {
        const values = Array.from({ length: 100 }, (_, i) => i + 1);

        expect(percentile(values, 50)).toBe(50);
        expect(percentile(values, 95)).toBe(95);
        expect(percentile(values, 99)).toBe(99);
    });

    it('has no value for no samples', () => {
        expect(percentile([], 95)).toBeNull();
    });
});

describe('expectedMessages', () => {
    const pulses = [1000, 1250, 1500, 1750];

    it('counts each pulse sent while a client was subscribed', () => {
        expect(expectedMessages(pulses, [{ from: 1000, to: 2000 }])).toBe(4);
        expect(expectedMessages(pulses, [{ from: 1200, to: 1600 }])).toBe(2);
    });

    it('adds the clients together', () => {
        expect(
            expectedMessages(pulses, [
                { from: 0, to: 9999 },
                { from: 1600, to: 9999 },
            ]),
        ).toBe(5);
    });
});

describe('summarize', () => {
    it('reports counts, drop rate and latency percentiles', () => {
        const summary = summarize({
            clients: 4,
            opened: 4,
            dropped: 1,
            expected: 10,
            latencies: [30, 10, 20, 40],
        });

        expect(summary).toEqual({
            clients: 4,
            opened: 4,
            dropped: 1,
            drop_rate: 0.25,
            expected: 10,
            received: 4,
            p50_ms: 20,
            p95_ms: 40,
            p99_ms: 40,
        });
    });
});

describe('failures', () => {
    const passing = summarize({ clients: 200, opened: 200, dropped: 2, expected: 4, latencies: [100, 200, 300, 500] });

    it('passes at 1% drops and a p95 of 500 ms', () => {
        expect(failures(passing)).toEqual([]);
    });

    it('fails above 1% drops', () => {
        expect(failures({ ...passing, dropped: 3, drop_rate: 0.015 })).toEqual(['drops 1.5% > 1%']);
    });

    it('fails when p95 is above 500 ms', () => {
        expect(failures({ ...passing, p95_ms: 501 })).toEqual(['p95 501 ms > 500 ms']);
    });

    it('fails when connections did not all open or no message arrived', () => {
        expect(failures({ ...passing, opened: 150, received: 0, p95_ms: null })).toEqual([
            'opened 150 of 200 connections',
            'no messages received',
        ]);
    });
});
