import { expect, it } from 'vite-plus/test';

import type { Answer, Boss, Echoes } from './api.ts';
import { BATCH_MS } from './batch.ts';
import { ECHO_MS, enterBossFight, POLL_MS } from './boss-fight.ts';
import type { SocketHandlers } from './socket.ts';
import { boss, fakeApi, ok, settle, state, testWallClock } from './test-helpers.ts';

/** 02:14:30 in the +1:00 band. */
const START = '2026-12-11T01:14:30Z';

const PAGE = '0123456789abcdef';

/** An answer the test gives when it chooses: `give` settles it. */
function later() {
    let give!: (answer: Answer<unknown>) => void;
    const answer = new Promise<Answer<unknown>>((resolve) => (give = resolve));

    return { answer, give };
}

/** A fight whose socket the test controls: it broadcasts with `socket.send` and fails with `socket.drop`. */
function fight({ busy = true, echoes = null as Echoes | null } = {}) {
    const clock = testWallClock(START);
    const server = fakeApi();
    const socket = { handlers: null as SocketHandlers | null, closed: false };
    server.answer('state', ok(state({ boss: { ...boss(400), awake: busy ? 9 : 2, echoes } })));
    const fight = enterBossFight(60, PAGE, server.api, clock, (_, handlers) => {
        socket.handlers = handlers;

        return () => void (socket.closed = true);
    });

    return {
        clock,
        server,
        fight,
        socket: {
            ...socket,
            send: (b: Boss) => socket.handlers!.onBoss(b),
            live: () => socket.handlers!.onLive(),
            drop: () => socket.handlers!.onDown(),
            closed: () => socket.closed,
        },
    };
}

it('starts from the state and follows the socket', async () => {
    const { fight: bossFight, socket } = fight();
    await settle();
    expect(bossFight.view()).toMatchObject({ boss: { health: 400 }, awake: 9, quiet: false, link: 'polling' });

    socket.live();
    expect(bossFight.view().link).toBe('socket');
    socket.send(boss(350, 50));

    expect(bossFight.view().boss).toEqual(boss(350, 50));
});

it('says it is offline when polling fails and the socket never became live', async () => {
    const clock = testWallClock(START);
    const server = fakeApi();
    const bossFight = enterBossFight(60, PAGE, server.api, clock, () => () => {});
    await settle();

    expect(bossFight.view().link).toBe('offline');
});

it('asks for the state every ten seconds, however busy the socket and the taps are', async () => {
    const { clock, server, fight: bossFight, socket } = fight();
    await settle();

    for (let second = 1; second <= 20; second += 1) {
        server.answer('hits', ok(boss(400 - second, second)));
        bossFight.tap();
        socket.send(boss(400 - second, second));
        clock.advance(1000);
        await settle();
    }

    expect(server.callsTo('state')).toHaveLength(3);
});

it('hears the band go quiet from the state while the socket only carries the boss', async () => {
    const echoes = { total: 5, hits: [[870, 5]] as const };
    const { clock, server, fight: bossFight, socket } = fight();
    await settle();
    expect(bossFight.view()).toMatchObject({ quiet: false, echoes: null });

    server.answer('state', ok(state({ boss: { ...boss(380, 20), awake: 2, echoes } })));
    for (let second = 1; second <= 10; second += 1) {
        socket.send(boss(400 - second, second));
        clock.advance(1000);
    }
    await settle();

    expect(bossFight.view()).toMatchObject({ awake: 2, quiet: true, echoes });
});

it('keeps a boss that is down down when a slower answer arrives late', async () => {
    const { clock, server, fight: bossFight, socket } = fight();
    await settle();
    server.answer('hits', ok(boss(10, 390)));
    server.answer('state', ok(state({ boss: { ...boss(30, 370), awake: 9, echoes: null } })));

    bossFight.tap();
    socket.send(boss(0, 400));
    clock.advance(BATCH_MS);
    await settle();
    clock.advance(POLL_MS);
    await settle();

    expect(server.callsTo('hits')).toHaveLength(1);
    expect(server.callsTo('state')).toHaveLength(2);
    expect(bossFight.view().boss).toEqual(boss(0, 400));
});

it('takes the boss the server has now when the one shown is gone, however few its hits', async () => {
    const { clock, server, fight: bossFight, socket } = fight();
    await settle();
    socket.send(boss(0, 400));
    server.answer('state', ok(state({ boss: { ...boss(400, 0, 400, 2), awake: 9, echoes: null } })));

    clock.advance(POLL_MS);
    await settle();
    expect(bossFight.view().boss).toEqual(boss(400, 0, 400, 2));

    socket.send(boss(0, 400));
    expect(bossFight.view().boss).toEqual(boss(400, 0, 400, 2));
});

it('polls without the socket, and says it is offline when polling fails too', async () => {
    const { clock, server, fight: bossFight, socket } = fight();
    await settle();
    socket.drop();
    expect(bossFight.view().link).toBe('polling');

    clock.advance(POLL_MS);
    await settle();
    expect(bossFight.view().link).toBe('offline');

    server.answer('state', ok(state({ boss: { ...boss(300, 100), awake: 9, echoes: null } })));
    clock.advance(POLL_MS);
    await settle();
    expect(bossFight.view()).toMatchObject({ link: 'polling', boss: { health: 300 } });
});

it('sends the taps in batches and shows the boss the server sends back', async () => {
    const { clock, server, fight: bossFight } = fight();
    await settle();
    server.answer('hits', ok(boss(397, 3)));

    bossFight.tap();
    bossFight.tap();
    bossFight.tap();
    clock.advance(BATCH_MS);
    await settle();

    expect(server.callsTo('hits').map((call) => call.args)).toEqual([[PAGE, 60, 3]]);
    expect(bossFight.view().boss).toEqual(boss(397, 3));
});

it('shows the server’s line for taps that came too fast, until one goes through', async () => {
    const { clock, server, fight: bossFight } = fight();
    await settle();
    server.answer('hits', { ok: false, status: 429, message: 'Slow down.' }, ok(boss(399, 1)));

    bossFight.tap();
    clock.advance(BATCH_MS);
    await settle();
    expect(bossFight.view().refused).toBe('Slow down.');

    bossFight.tap();
    clock.advance(BATCH_MS);
    await settle();
    expect(bossFight.view().refused).toBeNull();
});

it('says the last batch is unconfirmed when its answer never came, until the server shows how things are', async () => {
    const { clock, server, fight: bossFight } = fight();
    await settle();
    server.answer('hits', { ok: false }, { ok: false, status: 500 });

    bossFight.tap();
    clock.advance(BATCH_MS);
    await settle();
    expect(bossFight.view()).toMatchObject({ unconfirmed: true, refused: null, over: false });

    server.answer('state', ok(state({ boss: { ...boss(380, 20), awake: 9, echoes: null } })));
    clock.advance(POLL_MS);
    await settle();
    expect(bossFight.view()).toMatchObject({ unconfirmed: false, boss: { health: 380, hits: 20 } });

    bossFight.tap();
    clock.advance(BATCH_MS);
    await settle();
    expect(bossFight.view().unconfirmed).toBe(true);

    server.answer('hits', ok(boss(370, 30)));
    bossFight.tap();
    clock.advance(BATCH_MS);
    await settle();
    expect(bossFight.view()).toMatchObject({ unconfirmed: false, boss: { health: 370 } });
});

it('does not let an older batch that failed late mark a newer one unconfirmed', async () => {
    const { clock, server, fight: bossFight } = fight();
    await settle();
    const older = later();
    server.answer('hits', older.answer, ok(boss(390, 10)));

    bossFight.tap();
    clock.advance(BATCH_MS);
    bossFight.tap();
    clock.advance(BATCH_MS);
    await settle();
    older.give({ ok: false });
    await settle();

    expect(server.callsTo('hits')).toHaveLength(2);
    expect(bossFight.view()).toMatchObject({ unconfirmed: false, boss: { health: 390 } });
});

it('keeps the warning when an older batch succeeds after a newer one failed', async () => {
    const { clock, server, fight: bossFight } = fight();
    await settle();
    const older = later();
    server.answer('hits', older.answer, { ok: false });

    bossFight.tap();
    clock.advance(BATCH_MS);
    bossFight.tap();
    clock.advance(BATCH_MS);
    await settle();
    older.give(ok(boss(395, 5)));
    await settle();

    expect(bossFight.view().unconfirmed).toBe(true);
});

it('clears the warning only with a state asked for after the batch failed', async () => {
    const { clock, server, fight: bossFight } = fight();
    await settle();
    const stale = later();
    server.answer('state', stale.answer, ok(state({ boss: { ...boss(370, 30), awake: 9, echoes: null } })));
    server.answer('hits', { ok: false });

    clock.advance(POLL_MS - BATCH_MS);
    bossFight.tap();
    clock.advance(BATCH_MS);
    await settle();
    expect(bossFight.view().unconfirmed).toBe(true);
    stale.give(ok(state({ boss: { ...boss(380, 20), awake: 9, echoes: null } })));
    await settle();
    expect(bossFight.view().unconfirmed).toBe(true);

    clock.advance(POLL_MS);
    await settle();
    expect(bossFight.view()).toMatchObject({ unconfirmed: false, boss: { health: 370 } });
});

it('does not call a refused batch unconfirmed: the server answered it', async () => {
    const { clock, server, fight: bossFight } = fight();
    await settle();
    server.answer('hits', { ok: false, status: 429, message: 'Slow down.' });

    bossFight.tap();
    clock.advance(BATCH_MS);
    await settle();

    expect(bossFight.view().unconfirmed).toBe(false);
});

it('is over when the server has no boss for the band any more', async () => {
    const { clock, server, fight: bossFight } = fight();
    await settle();
    server.answer('hits', { ok: false, status: 404 });

    bossFight.tap();
    clock.advance(BATCH_MS);
    await settle();

    expect(bossFight.view().over).toBe(true);
});

it('replays the night before’s hits as they come due on a quiet night', async () => {
    // 02:14:30 now: five hits from 02:14:30 to 02:14:40 the night before, and two at 02:31.
    const echoes = {
        total: 7,
        hits: [
            [870, 5],
            [1860, 2],
        ] as const,
    };
    const { clock, fight: bossFight } = fight({ busy: false, echoes });
    await settle();
    expect(bossFight.view()).toMatchObject({ quiet: true, echoes, echoed: 0 });

    clock.advance(4 * ECHO_MS);
    expect(bossFight.view().echoed).toBe(1);
    clock.advance(9 * 1000);
    expect(bossFight.view().echoed).toBe(5);
});

it('replays nothing on a busy night', async () => {
    const { clock, fight: bossFight } = fight({ echoes: { total: 5, hits: [[870, 5]] } });
    await settle();

    clock.advance(10_000);

    expect(bossFight.view()).toMatchObject({ quiet: false, echoes: null, echoed: 0 });
});

it('leaves with its last taps sent, its socket closed and nothing more asked', async () => {
    const { clock, server, fight: bossFight, socket } = fight();
    await settle();

    bossFight.tap();
    bossFight.leave();
    clock.advance(10 * POLL_MS);
    await settle();

    expect(server.callsTo('hits').map((call) => call.args)).toEqual([[PAGE, 60, 1]]);
    expect(server.callsTo('state')).toHaveLength(1);
    expect(socket.closed()).toBe(true);
});
