// The pure arithmetic behind the load test: what was expected, what arrived and whether it passes.

export const MAX_P95_MS = 500;
export const MAX_DROP_RATE = 0.01;
export const MAX_LOSS_RATE = 0.01;

export interface Window {
    from: number;
    to: number;
}

export interface Pulse {
    seq: number;
    sent_at_ms: number;
}

export interface Measurements {
    clients: number;
    opened: number;
    subscribed: number;
    failed: number;
    dropped: number;
    protocol_errors: number;
    /** Pulses that arrived before their send time, which only a publisher clock ahead of this one can explain. */
    negative_latencies: number;
    expected: number;
    latencies: number[];
}

export interface Summary {
    clients: number;
    opened: number;
    subscribed: number;
    failed: number;
    dropped: number;
    drop_rate: number;
    protocol_errors: number;
    negative_latencies: number;
    expected: number;
    received: number;
    loss_rate: number;
    p50_ms: number | null;
    p95_ms: number | null;
    p99_ms: number | null;
}

export function percentile(sorted: readonly number[], p: number): number | null {
    if (sorted.length === 0) {
        return null;
    }

    return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)];
}

/** The delay of a Pulse, or null when it arrived before it was sent: the two clocks disagree, so it measures nothing. */
export function latencyOf(sentAtMs: number, receivedAtMs: number): number | null {
    return receivedAtMs >= sentAtMs ? receivedAtMs - sentAtMs : null;
}

/** The publisher's schedule, not what arrived, decides how many messages each connected window should hold. */
export function expectedDeliveries(rate: number, windows: readonly Window[]): number {
    return windows.reduce((total, { from, to }) => total + Math.max(0, Math.floor(((to - from) / 1000) * rate)), 0);
}

/** A Pulse frame on `live` with numeric fields, or null for anything malformed. */
export function readPulse(frame: string): Pulse | null {
    try {
        const message = JSON.parse(frame);
        if (message?.event !== 'Pulse' || message.channel !== 'live') {
            return null;
        }
        const { seq, sent_at_ms } = JSON.parse(message.data);

        return Number.isInteger(seq) && Number.isFinite(sent_at_ms) ? { seq, sent_at_ms } : null;
    } catch {
        return null;
    }
}

/** Lost messages rank as never arriving, so a percentile only counts messages that came in time. */
export function summarize({
    clients,
    opened,
    subscribed,
    failed,
    dropped,
    protocol_errors,
    negative_latencies,
    expected,
    latencies,
}: Measurements): Summary {
    const received = latencies.length;
    const lost = Math.max(0, expected - received);
    const ranked = [...latencies].sort((a, b) => a - b).concat(Array.from({ length: lost }, () => Infinity));
    const finite = (value: number | null) => (value === null || value === Infinity ? null : value);

    return {
        clients,
        opened,
        subscribed,
        failed,
        dropped,
        drop_rate: clients === 0 ? 0 : dropped / clients,
        protocol_errors,
        negative_latencies,
        expected,
        received,
        loss_rate: expected === 0 ? 0 : lost / expected,
        p50_ms: finite(percentile(ranked, 50)),
        p95_ms: finite(percentile(ranked, 95)),
        p99_ms: finite(percentile(ranked, 99)),
    };
}

export function failures(summary: Summary): string[] {
    const reasons: string[] = [];

    if (summary.subscribed < summary.clients) {
        reasons.push(`subscribed ${summary.subscribed} of ${summary.clients} connections (${summary.failed} failed)`);
    }
    if (summary.drop_rate > MAX_DROP_RATE) {
        reasons.push(`drops ${(summary.drop_rate * 100).toFixed(1)}% > ${MAX_DROP_RATE * 100}%`);
    }
    if (summary.protocol_errors > 0) {
        reasons.push(`${summary.protocol_errors} malformed or repeated frames`);
    }
    if (summary.negative_latencies > 0) {
        reasons.push(
            `${summary.negative_latencies} latency samples were negative: the publisher's clock is ahead of the test's`,
        );
    }
    if (summary.loss_rate > MAX_LOSS_RATE) {
        reasons.push(
            `lost ${(summary.loss_rate * 100).toFixed(1)}% of ${summary.expected} messages > ${MAX_LOSS_RATE * 100}%`,
        );
    }
    if (summary.received === 0) {
        reasons.push('no messages received');
    } else if (summary.p95_ms === null) {
        reasons.push('p95 not reached: over 5% of messages never arrived');
    } else if (summary.p95_ms > MAX_P95_MS) {
        reasons.push(`p95 ${summary.p95_ms} ms > ${MAX_P95_MS} ms`);
    }

    return reasons;
}
