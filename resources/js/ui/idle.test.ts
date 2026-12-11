import { describe, expect, it, vi } from 'vite-plus/test';

import { idleTimer } from './idle.ts';
import { manualClock } from './manual-clock.ts';

describe('idleTimer', () => {
    it('calls back once after the wait, and not before', () => {
        const clock = manualClock();
        const onIdle = vi.fn();
        idleTimer(clock, 6000, onIdle).restart();

        clock.advance(5999);
        expect(onIdle).not.toHaveBeenCalled();
        clock.advance(1);
        clock.advance(60_000);
        expect(onIdle).toHaveBeenCalledOnce();
    });

    it('waits the whole time again after each restart', () => {
        const clock = manualClock();
        const onIdle = vi.fn();
        const idle = idleTimer(clock, 6000, onIdle);
        idle.restart();
        clock.advance(5000);
        idle.restart();
        clock.advance(5000);
        expect(onIdle).not.toHaveBeenCalled();

        clock.advance(1000);
        expect(onIdle).toHaveBeenCalledOnce();
    });

    it('does nothing once stopped, or before it was started', () => {
        const clock = manualClock();
        const onIdle = vi.fn();
        const idle = idleTimer(clock, 6000, onIdle);
        clock.advance(60_000);
        idle.restart();
        idle.stop();
        clock.advance(60_000);

        expect(onIdle).not.toHaveBeenCalled();
    });
});
