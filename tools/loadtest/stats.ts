// The pure arithmetic behind the load test: what was expected, what arrived and whether it passes.

export const MAX_P95_MS = 500;
export const MAX_DROP_RATE = 0.01;

export interface Window {
    from: number;
    to: number;
}

export interface Measurements {
    clients: number;
    opened: number;
    dropped: number;
    expected: number;
    latencies: number[];
}

export interface Summary {
    clients: number;
    opened: number;
    dropped: number;
    drop_rate: number;
    expected: number;
    received: number;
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

/** Every pulse sent while a client was subscribed is one message that client should receive. */
export function expectedMessages(sentAt: readonly number[], windows: readonly Window[]): number {
    return windows.reduce((total, { from, to }) => total + sentAt.filter((at) => at >= from && at <= to).length, 0);
}

export function summarize({ clients, opened, dropped, expected, latencies }: Measurements): Summary {
    const sorted = [...latencies].sort((a, b) => a - b);

    return {
        clients,
        opened,
        dropped,
        drop_rate: clients === 0 ? 0 : dropped / clients,
        expected,
        received: sorted.length,
        p50_ms: percentile(sorted, 50),
        p95_ms: percentile(sorted, 95),
        p99_ms: percentile(sorted, 99),
    };
}

export function failures(summary: Summary): string[] {
    const reasons: string[] = [];

    if (summary.opened < summary.clients) {
        reasons.push(`opened ${summary.opened} of ${summary.clients} connections`);
    }
    if (summary.drop_rate > MAX_DROP_RATE) {
        reasons.push(`drops ${(summary.drop_rate * 100).toFixed(1)}% > ${MAX_DROP_RATE * 100}%`);
    }
    if (summary.p95_ms === null) {
        reasons.push('no messages received');
    } else if (summary.p95_ms > MAX_P95_MS) {
        reasons.push(`p95 ${summary.p95_ms} ms > ${MAX_P95_MS} ms`);
    }

    return reasons;
}
