import { describe, expect, it } from 'vite-plus/test';

import {
    expectedDeliveries,
    failures,
    latencyOf,
    percentile,
    readPulse,
    summarize,
} from '../../../tools/loadtest/stats.ts';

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

describe('expectedDeliveries', () => {
    it('counts the scheduled pulses in each connected window, whatever arrived', () => {
        expect(expectedDeliveries(4, [{ from: 0, to: 300_000 }])).toBe(1200);
        expect(
            expectedDeliveries(4, [
                { from: 0, to: 1000 },
                { from: 0, to: 500 },
            ]),
        ).toBe(6);
    });

    it('counts nothing for a window that never opened', () => {
        expect(expectedDeliveries(4, [{ from: 1000, to: 500 }])).toBe(0);
    });
});

describe('latencyOf', () => {
    it("is the time from the publisher's send to the receipt", () => {
        expect(latencyOf(1000, 1036)).toBe(36);
        expect(latencyOf(1000, 1000)).toBe(0);
    });

    it('is nothing for a Pulse that arrived before it was sent, which only two clocks that disagree can show', () => {
        expect(latencyOf(1036, 1000)).toBeNull();
    });
});

describe('readPulse', () => {
    it('reads a Pulse on the live channel', () => {
        const frame = JSON.stringify({
            event: 'Pulse',
            channel: 'live',
            data: JSON.stringify({ seq: 3, sent_at_ms: 1000 }),
        });

        expect(readPulse(frame)).toEqual({ seq: 3, sent_at_ms: 1000 });
    });

    it('rejects malformed frames, other channels and missing fields', () => {
        expect(readPulse('{not json')).toBeNull();
        expect(
            readPulse(JSON.stringify({ event: 'Pulse', channel: 'other', data: '{"seq":1,"sent_at_ms":1}' })),
        ).toBeNull();
        expect(readPulse(JSON.stringify({ event: 'Pulse', channel: 'live', data: '{"seq":1}' }))).toBeNull();
        expect(readPulse(JSON.stringify({ event: 'Pulse', channel: 'live', data: '{oops' }))).toBeNull();
    });
});

describe('summarize', () => {
    it('reports counts, rates and latency percentiles', () => {
        const summary = summarize({
            clients: 4,
            opened: 4,
            subscribed: 4,
            failed: 0,
            dropped: 1,
            protocol_errors: 0,
            negative_latencies: 0,
            expected: 5,
            latencies: [30, 10, 20, 40],
        });

        expect(summary).toEqual({
            clients: 4,
            opened: 4,
            subscribed: 4,
            failed: 0,
            dropped: 1,
            drop_rate: 0.25,
            protocol_errors: 0,
            negative_latencies: 0,
            expected: 5,
            received: 4,
            loss_rate: 0.2,
            p50_ms: 30,
            p95_ms: null,
            p99_ms: null,
        });
    });

    it('ranks lost messages as never arriving, so loss counts against the latency percentiles', () => {
        const summary = summarize({
            clients: 1,
            opened: 1,
            subscribed: 1,
            failed: 0,
            dropped: 0,
            protocol_errors: 0,
            negative_latencies: 0,
            expected: 1000,
            latencies: Array.from({ length: 990 }, (_, i) => (i < 941 ? 100 : 600)),
        });

        expect(summary.p50_ms).toBe(100);
        expect(summary.p95_ms).toBe(600);
        expect(failures(summary)).toEqual(['p95 600 ms > 500 ms']);
    });
});

describe('failures', () => {
    const passing = summarize({
        clients: 200,
        opened: 200,
        subscribed: 200,
        failed: 0,
        dropped: 2,
        protocol_errors: 0,
        negative_latencies: 0,
        expected: 100,
        latencies: Array.from({ length: 99 }, () => 500),
    });

    it('passes at 1% drops, 1% loss and a p95 of 500 ms', () => {
        expect(failures(passing)).toEqual([]);
    });

    it('fails above 1% drops', () => {
        expect(failures({ ...passing, dropped: 3, drop_rate: 0.015 })).toEqual(['drops 1.5% > 1%']);
    });

    it('fails when more than 1% of scheduled messages never arrived', () => {
        expect(failures({ ...passing, received: 98, loss_rate: 0.02 })).toEqual(['lost 2.0% of 100 messages > 1%']);
    });

    it('fails when p95 is above 500 ms', () => {
        expect(failures({ ...passing, p95_ms: 501 })).toEqual(['p95 501 ms > 500 ms']);
    });

    it('fails on connections that never subscribed and on protocol errors', () => {
        expect(failures({ ...passing, subscribed: 150, failed: 50, protocol_errors: 2 })).toEqual([
            'subscribed 150 of 200 connections (50 failed)',
            '2 malformed or repeated frames',
        ]);
    });

    it('fails when a latency sample was negative, since the two clocks cannot be compared', () => {
        expect(failures({ ...passing, negative_latencies: 3 })).toEqual([
            "3 latency samples were negative: the publisher's clock is ahead of the test's",
        ]);
    });

    it('fails when no message arrived', () => {
        expect(failures({ ...passing, received: 0, loss_rate: 1, p95_ms: null })).toContain('no messages received');
    });

    it('fails when more than 5% of scheduled messages never arrived in time to rank', () => {
        expect(failures({ ...passing, received: 90, loss_rate: 0.1, p95_ms: null })).toContain(
            'p95 not reached: over 5% of messages never arrived',
        );
    });
});
