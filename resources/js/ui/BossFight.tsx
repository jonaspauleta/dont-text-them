import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { copy } from '../game/data.ts';
import { type BossFight as Fight, type BossFightView, ENTERING } from '../live/boss-fight.ts';
import type { LiveClient } from '../live/client.ts';
import { lineFor } from './lines.ts';
import { PixelText } from './PixelText.tsx';
import { Shell } from './Shell.tsx';
import './live.css';

interface Props {
    live: LiveClient;
    seedKey: string;
    onLeave: () => void;
}

/**
 * The "U UP?" boss: one health pool for everyone awake in the visitor's band at their 2am. Every number on it is the
 * server's. On a quiet night the night before's hits come back as faint echoes, and the stage says that is what they are.
 */
export function BossFight({ live, seedKey, onLeave }: Props) {
    const [fight, setFight] = useState<Fight | null>(null);
    const view = useSyncExternalStore(fight?.subscribe ?? nobody, fight?.view ?? entering);
    const { boss } = view;
    const down = boss !== null && boss.health === 0;

    // The fight opens its socket and starts asking, so it starts with the screen and ends with it.
    useEffect(() => {
        const entered = live.enterBossFight();
        setFight(entered);

        return () => entered.leave();
    }, [live]);
    // The band's hour ended under the visitor: the boss has gone, and so does its screen.
    useEffect(() => {
        if (view.over) onLeave();
    }, [view.over, onLeave]);

    return (
        <Shell
            stage={
                <div className="boss-stage absolute inset-0 flex flex-col items-center justify-center gap-4 bg-ink p-4 text-center">
                    <EchoHits echoed={view.echoed} />
                    <h1 className="m-0">
                        <PixelText text="U UP?" color={down ? '#8b8fa3' : '#ff8fa6'} shadow="#8c1d2c" size="0.5rem" />
                    </h1>
                    <p className="m-0 max-w-[20rem] text-xs text-sand">
                        {lineFor(copy.live.uup, seedKey, 'uup-fight')}
                    </p>
                    {view.echoes !== null && view.awake !== null && (
                        <p data-testid="echo-label" className="m-0 text-xs text-dust">
                            {copy.live.echoes[0]!.replace('{awake}', String(view.awake)).replace(
                                '{echoes}',
                                view.echoes.total.toLocaleString('en-US'),
                            )}
                        </p>
                    )}
                </div>
            }
            panel={
                <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 py-2">
                    <Health view={view} />
                    <p className="m-0 text-sm leading-snug font-bold" aria-live="polite">
                        {fightLine(view, seedKey)}
                    </p>
                    <div className="mt-auto flex flex-col gap-2">
                        <button
                            type="button"
                            className="chip min-h-16 w-full items-center text-center text-xl"
                            disabled={fight === null || down}
                            onClick={() => fight?.tap()}
                        >
                            Hit
                        </button>
                        <button
                            type="button"
                            className="chip w-full items-center text-center text-base"
                            onClick={onLeave}
                        >
                            Leave
                        </button>
                    </div>
                </div>
            }
        />
    );
}

function Health({ view: { boss } }: { view: BossFightView }) {
    return (
        <div>
            <div className="flex items-baseline justify-between gap-1 text-[0.6875rem] font-bold tracking-wider uppercase">
                <span>U UP? HP</span>
                <span className="tabular-nums">
                    {boss === null
                        ? '?'
                        : `${boss.health.toLocaleString('en-US')}/${boss.max_health.toLocaleString('en-US')}`}
                </span>
            </div>
            <div
                className="meter"
                role="progressbar"
                aria-label="U UP? HP"
                aria-valuenow={boss?.health}
                aria-valuemin={0}
                aria-valuemax={boss?.max_health}
            >
                <span
                    style={{
                        width: `${boss === null ? 100 : (boss.health / boss.max_health) * 100}%`,
                        background: 'var(--color-blush)',
                    }}
                />
            </div>
        </div>
    );
}

const nobody = () => () => {};
const entering = () => ENTERING;

/** What the panel says: a refusal, the lost connection or taps that got no answer first, then who is here. */
function fightLine({ refused, link, unconfirmed, awake, quiet }: BossFightView, seedKey: string): string | null {
    if (refused !== null) return refused;
    if (link === 'offline' || unconfirmed) return lineFor(copy.system.offline, seedKey, 'live-offline');
    if (awake === null) return null;
    if (quiet) return lineFor(copy.live.quiet, seedKey, 'live-quiet');

    return lineFor(copy.live.awake, seedKey, 'live-awake').replace('{count}', awake.toLocaleString('en-US'));
}

/** At most this many echoes show at once, however many come due together. */
const MOST_ECHOES_SHOWN = 6;
const ECHO_FADE_MS = 700;

/** The night before's hits as they come due: faint marks around the boss that fade where they land. */
function EchoHits({ echoed }: { echoed: number }) {
    const [marks, setMarks] = useState<readonly { id: number; x: number; y: number }[]>([]);
    const seen = useRef(echoed);
    const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

    useEffect(() => {
        const due = Math.min(echoed - seen.current, MOST_ECHOES_SHOWN);
        seen.current = echoed;
        if (due <= 0) return;
        const fresh = Array.from({ length: due }, (_, n) => ({
            id: echoed - n,
            x: 20 + Math.random() * 60,
            y: 15 + Math.random() * 50,
        }));
        setMarks((shown) => [...shown, ...fresh]);
        const timer = setTimeout(() => {
            timers.current.delete(timer);
            setMarks((shown) => shown.filter((mark) => !fresh.includes(mark)));
        }, ECHO_FADE_MS);
        timers.current.add(timer);
    }, [echoed]);
    useEffect(() => {
        const pending = timers.current;

        return () => pending.forEach((timer) => clearTimeout(timer));
    }, []);

    return (
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            {marks.map((mark) => (
                <span
                    key={mark.id}
                    data-echo=""
                    className="echo-mark"
                    style={{ left: `${mark.x}%`, top: `${mark.y}%` }}
                    ref={(element) =>
                        void element?.animate([{ opacity: 1 }, { opacity: 0 }], {
                            duration: ECHO_FADE_MS,
                            easing: 'steps(4)',
                            fill: 'forwards',
                        })
                    }
                />
            ))}
        </div>
    );
}
