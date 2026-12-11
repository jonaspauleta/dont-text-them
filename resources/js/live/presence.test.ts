import { expect, it } from 'vite-plus/test';

import type { LiveApi } from './api.ts';
import { BEAT_MS, pageId, startPresence } from './presence.ts';
import { fakeApi, ok, settle, testWallClock } from './test-helpers.ts';

it('beats at once and every 30 seconds with the page id and its band at the time', async () => {
    const clock = testWallClock('2026-03-29T00:59:50Z');
    const { api, callsTo, answer } = fakeApi();
    answer('beat', ok({ awake: 7 }), ok({ awake: 8 }));
    const bandAt = (utc: number) => (utc >= Date.parse('2026-03-29T01:00:00Z') ? 60 : 0);

    const presence = startPresence(api, clock, '0123456789abcdef', bandAt);
    await settle();
    expect(presence.view()).toEqual({ count: 7, quiet: false, offline: false });

    clock.advance(BEAT_MS);
    await settle();
    expect(callsTo('beat').map((call) => call.args)).toEqual([
        ['0123456789abcdef', 0],
        ['0123456789abcdef', 60],
    ]);
    expect(presence.view().count).toBe(8);
    presence.stop();
});

it('keeps time from when each beat starts, however slow the answer', async () => {
    const clock = testWallClock('2026-12-11T10:00:00Z');
    const { api, callsTo } = fakeApi();
    const unanswered: LiveApi = { ...api, beat: (...args) => (void api.beat(...args), new Promise(() => {})) };

    const presence = startPresence(unanswered, clock, '0123456789abcdef', () => 0);
    clock.advance(BEAT_MS);
    clock.advance(BEAT_MS);

    expect(callsTo('beat')).toHaveLength(3);
    presence.stop();
});

it('calls fewer than five quiet', async () => {
    const clock = testWallClock('2026-12-11T10:00:00Z');
    const { api, answer } = fakeApi();
    answer('beat', ok({ awake: 4 }), ok({ awake: 5 }));

    const presence = startPresence(api, clock, '0123456789abcdef', () => 0);
    await settle();
    expect(presence.view().quiet).toBe(true);
    clock.advance(BEAT_MS);
    await settle();
    expect(presence.view().quiet).toBe(false);
    presence.stop();
});

it('says it is offline when a beat goes nowhere, keeps the last count, and recovers', async () => {
    const clock = testWallClock('2026-12-11T10:00:00Z');
    const { api, answer } = fakeApi();
    answer('beat', ok({ awake: 12 }), { ok: false }, ok({ awake: 11 }));
    const presence = startPresence(api, clock, '0123456789abcdef', () => 0);
    const heard: boolean[] = [];
    presence.subscribe(() => heard.push(presence.view().offline));

    await settle();
    clock.advance(BEAT_MS);
    await settle();
    expect(presence.view()).toEqual({ count: 12, quiet: false, offline: true });
    clock.advance(BEAT_MS);
    await settle();

    expect(heard).toEqual([false, true, false]);
    presence.stop();
});

it('stops beating when it stops', async () => {
    const clock = testWallClock('2026-12-11T10:00:00Z');
    const { api, callsTo } = fakeApi();
    const presence = startPresence(api, clock, '0123456789abcdef', () => 0);
    await settle();

    presence.stop();
    clock.advance(10 * BEAT_MS);
    await settle();

    expect(callsTo('beat')).toHaveLength(1);
});

it('makes a page id of 16 hex digits from 8 bytes', () => {
    expect(pageId(new Uint8Array([0, 1, 2, 171, 205, 239, 16, 255]))).toBe('000102abcdef10ff');
    expect(pageId()).toMatch(/^[0-9a-f]{16}$/);
    expect(pageId()).not.toBe(pageId());
});
