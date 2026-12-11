// Usage: npm run loadtest -- --url <ws url> --key <app key> [--clients 2000] [--seconds 300] [--ramp 100] [--rate 4]
// Opens --clients Pusher-protocol connections to a Reverb server, --ramp a second, and subscribes each to `live`.
// Once every connection has subscribed it measures the Pulse broadcasts (`cargo run -- live:pulse --rate=<rate>`,
// started first and run longer than this test) for --seconds, against the publisher's schedule of --rate a second.
// The latency of a Pulse is this machine's clock minus the publisher's timestamp, so both must tell the same time: run
// them on one machine, or on hosts whose clocks are synchronised, and know that the answer is only as good as that. A Pulse
// that arrives before it was sent fails the run, because it shows the clocks disagree.
// Prints progress to stderr and one JSON summary line to stdout.
// Exit code: 0 on a pass; 1 when connections failed, drops or lost messages are above 1%, p95 latency is above
// 500 ms (lost messages rank as never arriving), a frame was malformed or repeated or a latency was negative; 2 on bad
// usage.
import { parseArgs } from 'node:util';

import { expectedDeliveries, failures, latencyOf, readPulse, summarize } from './stats.ts';

const USAGE =
    'Usage: npm run loadtest -- --url <ws url> --key <app key> [--clients 2000] [--seconds 300] [--ramp 100] [--rate 4]';
// Pulses sent near the end of the window still get this long to arrive.
const DELIVERY_GRACE_MS = 2000;
// Connections that have not subscribed this long after the ramp count as failed, as do any that subscribe later.
const SETUP_GRACE_MS = 30_000;

let options;
try {
    options = readOptions(process.argv.slice(2));
} catch (error) {
    console.error(`${error.message}\n${USAGE}`);
    process.exit(2);
}

const clients = [];
const latencies = [];
let protocolErrors = 0;
let negativeLatencies = 0;
let windowStart = Infinity;
let windowEnd = Infinity;

const ramp = setInterval(() => {
    for (let i = 0; i < options.ramp && clients.length < options.clients; i++) {
        clients.push(connect());
    }
    if (clients.length >= options.clients) {
        clearInterval(ramp);
    }
}, 1000);

const progress = setInterval(() => {
    const live = clients.filter((client) => client.subscribedAt !== null && client.closedAt === null).length;
    console.error(`${live} subscribed, ${latencies.length} received`);
}, 10_000);

const setupDeadline = Date.now() + Math.ceil(options.clients / options.ramp) * 1000 + SETUP_GRACE_MS;
while (Date.now() < setupDeadline && !(clients.length === options.clients && clients.every(settled))) {
    await sleep(100);
}
clearInterval(ramp);

windowStart = Date.now();
windowEnd = windowStart + options.seconds * 1000;
console.error(
    `measuring ${clients.filter((client) => client.subscribedAt !== null).length} connections for ${options.seconds}s`,
);
await sleep(windowEnd + DELIVERY_GRACE_MS - Date.now());
clearInterval(progress);

const opened = clients.filter((client) => client.openedAt !== null);
const subscribed = clients.filter(measured);
for (const client of clients) {
    client.finishing = true;
    client.socket.close();
}

const summary = summarize({
    clients: options.clients,
    opened: opened.length,
    subscribed: subscribed.length,
    failed: options.clients - subscribed.length,
    dropped: subscribed.filter((client) => client.closedAt !== null && client.closedAt <= windowEnd).length,
    protocol_errors: protocolErrors,
    negative_latencies: negativeLatencies,
    expected: expectedDeliveries(
        options.rate,
        subscribed.map((client) => ({ from: windowStart, to: Math.min(client.closedAt ?? windowEnd, windowEnd) })),
    ),
    latencies,
});
const reasons = failures(summary);

console.error(reasons.length === 0 ? 'loadtest: PASS' : `loadtest: FAIL (${reasons.join('; ')})`);
await new Promise((resolve) => process.stdout.write(`${JSON.stringify(summary)}\n`, resolve));
process.exit(reasons.length === 0 ? 0 : 1);

function connect() {
    const client = {
        socket: null,
        openedAt: null,
        subscribedAt: null,
        closedAt: null,
        finishing: false,
        seen: new Set(),
    };
    const url = `${options.url}/app/${encodeURIComponent(options.key)}?protocol=7&client=js&version=8.6.0`;

    client.socket = new WebSocket(url);
    client.socket.addEventListener('open', () => {
        client.openedAt = Date.now();
    });
    client.socket.addEventListener('message', ({ data }) => handle(client, data));
    client.socket.addEventListener('close', () => {
        if (!client.finishing && client.closedAt === null) {
            client.closedAt = Date.now();
        }
    });

    return client;
}

function settled(client) {
    return client.subscribedAt !== null || client.closedAt !== null;
}

// Only a connection subscribed and still open when the window opened was under load for all of it.
function measured(client) {
    return (
        client.subscribedAt !== null &&
        client.subscribedAt <= windowStart &&
        (client.closedAt === null || client.closedAt > windowStart)
    );
}

function handle(client, frame) {
    let event;
    try {
        event = JSON.parse(frame).event;
    } catch {
        protocolErrors++;
        return;
    }

    switch (event) {
        case 'pusher:connection_established':
            send(client, 'pusher:subscribe', { channel: 'live' });
            break;
        case 'pusher_internal:subscription_succeeded':
            client.subscribedAt = Date.now();
            break;
        case 'pusher:ping':
            send(client, 'pusher:pong', {});
            break;
        case 'Pulse':
            record(client, readPulse(frame));
            break;
    }
}

function record(client, pulse) {
    if (pulse === null || client.seen.has(pulse.seq)) {
        protocolErrors++;
        return;
    }
    client.seen.add(pulse.seq);
    if (measured(client) && pulse.sent_at_ms >= windowStart && pulse.sent_at_ms < windowEnd) {
        const latency = latencyOf(pulse.sent_at_ms, Date.now());
        if (latency === null) {
            negativeLatencies++;
        } else {
            latencies.push(latency);
        }
    }
}

function send(client, event, data) {
    client.socket.send(JSON.stringify({ event, data }));
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

function readOptions(args) {
    const { values } = parseArgs({
        args,
        options: {
            url: { type: 'string' },
            key: { type: 'string' },
            clients: { type: 'string', default: '2000' },
            seconds: { type: 'string', default: '300' },
            ramp: { type: 'string', default: '100' },
            rate: { type: 'string', default: '4' },
        },
    });

    const url = URL.canParse(values.url ?? '') ? new URL(values.url) : null;
    if (!url || !['ws:', 'wss:'].includes(url.protocol) || values.url.includes('#') || !values.key) {
        throw new Error('--url (ws:// or wss://, no #fragment) and --key are required.');
    }

    return {
        url: values.url.replace(/\/$/, ''),
        key: values.key,
        clients: positive('clients', values.clients),
        seconds: positive('seconds', values.seconds),
        ramp: positive('ramp', values.ramp),
        rate: positive('rate', values.rate),
    };
}

function positive(name, value) {
    const number = Number(value);
    if (!Number.isInteger(number) || number < 1) {
        throw new Error(`--${name} must be a whole number above 0.`);
    }

    return number;
}
