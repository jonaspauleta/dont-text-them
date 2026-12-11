// Usage: npm run loadtest -- --url <ws url> --key <app key> [--clients 2000] [--seconds 300] [--ramp 100]
// Opens --clients Pusher-protocol connections to a Reverb server, --ramp a second, subscribes each to `live`
// and measures the Pulse broadcasts (`cargo run -- live:pulse`) for --seconds from the start, ramp included.
// Prints progress to stderr and one JSON summary line to stdout.
// Exit code: 0 on a pass, 1 when p95 latency is above 500 ms, drops are above 1% or connections failed, 2 on bad usage.
import { parseArgs } from 'node:util';

import { expectedMessages, failures, summarize } from './stats.ts';

const USAGE = 'Usage: npm run loadtest -- --url <ws url> --key <app key> [--clients 2000] [--seconds 300] [--ramp 100]';

let options;
try {
    options = readOptions(process.argv.slice(2));
} catch (error) {
    console.error(`${error.message}\n${USAGE}`);
    process.exit(2);
}

const clients = [];
const sentAt = new Map();
const latencies = [];
const startedAt = Date.now();
const endsAt = startedAt + options.seconds * 1000;

const ramp = setInterval(() => {
    for (let i = 0; i < options.ramp && clients.length < options.clients; i++) {
        clients.push(connect());
    }
    if (clients.length >= options.clients) {
        clearInterval(ramp);
    }
}, 1000);

const progress = setInterval(() => {
    const open = clients.filter((client) => client.subscribedAt !== null && client.closedAt === null).length;
    console.error(`${Math.round((Date.now() - startedAt) / 1000)}s: ${open} subscribed, ${latencies.length} received`);
}, 10_000);

await new Promise((resolve) => setTimeout(resolve, endsAt - Date.now()));
clearInterval(ramp);
clearInterval(progress);

const finishedAt = Date.now();
for (const client of clients) {
    client.finishing = true;
    client.socket.close();
}

const summary = summarize({
    clients: options.clients,
    opened: clients.filter((client) => client.subscribedAt !== null).length,
    dropped: clients.filter((client) => client.closedAt !== null).length,
    expected: expectedMessages(
        [...sentAt.values()],
        clients
            .filter((client) => client.subscribedAt !== null)
            .map((client) => ({ from: client.subscribedAt, to: client.closedAt ?? finishedAt })),
    ),
    latencies,
});
const reasons = failures(summary);

console.error(reasons.length === 0 ? 'loadtest: PASS' : `loadtest: FAIL (${reasons.join('; ')})`);
console.log(JSON.stringify(summary));
process.exit(reasons.length === 0 ? 0 : 1);

function connect() {
    const client = { socket: null, subscribedAt: null, closedAt: null, finishing: false };
    const url = `${options.url}/app/${encodeURIComponent(options.key)}?protocol=7&client=js&version=8.6.0`;

    client.socket = new WebSocket(url);
    client.socket.addEventListener('message', ({ data }) => handle(client, JSON.parse(data)));
    client.socket.addEventListener('close', () => {
        if (!client.finishing && client.closedAt === null) {
            client.closedAt = Date.now();
        }
    });

    return client;
}

function handle(client, message) {
    switch (message.event) {
        case 'pusher:connection_established':
            send(client, 'pusher:subscribe', { channel: 'live' });
            break;
        case 'pusher_internal:subscription_succeeded':
            client.subscribedAt = Date.now();
            break;
        case 'pusher:ping':
            send(client, 'pusher:pong', {});
            break;
        case 'Pulse': {
            const pulse = JSON.parse(message.data);
            sentAt.set(pulse.seq, pulse.sent_at_ms);
            latencies.push(Date.now() - pulse.sent_at_ms);
            break;
        }
    }
}

function send(client, event, data) {
    client.socket.send(JSON.stringify({ event, data }));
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
        },
    });

    if (!values.url?.startsWith('ws') || !values.key) {
        throw new Error('--url (ws:// or wss://) and --key are required.');
    }

    return {
        url: values.url.replace(/\/$/, ''),
        key: values.key,
        clients: positive('clients', values.clients),
        seconds: positive('seconds', values.seconds),
        ramp: positive('ramp', values.ramp),
    };
}

function positive(name, value) {
    const number = Number(value);
    if (!Number.isInteger(number) || number < 1) {
        throw new Error(`--${name} must be a whole number above 0.`);
    }

    return number;
}
