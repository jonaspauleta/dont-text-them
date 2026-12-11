import { lazy, type RefObject, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { StageHandle } from '../ui/MonsterStage.tsx';
import type { Setup } from '../ui/setup.ts';
import { Feed } from './Feed.tsx';
import { Hud } from './Hud.tsx';
import { ParticleCanvas } from './ParticleCanvas.tsx';
import { Popup } from './Popup.tsx';
import type { EffectEvent } from './events.ts';
import { useItems } from './items.ts';
import { layersFor } from './levels.ts';
import { createParticles } from './particles.ts';
import { useCalm, useMuted } from './preferences.ts';
import { levelUp, react, type Stagehands } from './reactions.ts';
import { sound } from './sound.ts';
import { emptyTally, tally } from './tally.ts';
import { buzz } from './vibrate.ts';
import './chaos.css';

// A chunk of its own: nobody downloads the debug panel unless the address asks for it.
const DebugPanel = lazy(() => import('./DebugPanel.tsx'));

export interface ChaosProps {
    setup: Setup;
    /** The session's chaos level. Layers come on as it rises and fade as it falls. */
    level: number;
    /** Changes whenever the game did something, and `events` is what it did. */
    version: number;
    events: readonly EffectEvent[];
    /** Picks the lines, so the same monster always says the same things. */
    seedKey: string;
    /** The monster, to hit. */
    stage: RefObject<StageHandle | null>;
}

/**
 * Everything that answers a tap, laid over the stage. It reads the game's events and its chaos level and never changes
 * the game. Every effect is inside the stage, so nothing can reach the panel below it, and each flash and each particle
 * is asked of the governor first.
 */
export function Chaos({ setup, level, version, events, seedKey, stage }: ChaosProps) {
    const { clock, random, governor, bridge } = setup;
    const calm = useCalm();
    const muted = useMuted();
    const layers = layersFor(level);
    const root = useRef<HTMLDivElement>(null);
    const { shown, show, clear } = useItems(clock);
    const particles = useMemo(() => createParticles(governor, random, clock.now), [governor, random, clock]);
    const [totals, setTotals] = useState(emptyTally);
    const running = useRef(emptyTally);
    const [debug] = useState(() => window.location.hash === '#debug');

    const latest = useRef({ level, calm, seedKey });
    latest.current = { level, calm, seedKey };

    const hands = useCallback(
        (): Stagehands => ({
            layers: layersFor(latest.current.level),
            calm: latest.current.calm,
            seedKey: latest.current.seedKey,
            governor,
            random,
            stage: stage.current,
            width: root.current?.clientWidth ?? 0,
            height: root.current?.clientHeight ?? 0,
            burst: particles.burst,
            show,
            play: sound.play,
            vibrate: buzz,
        }),
        [governor, random, stage, particles, show],
    );

    const play = useCallback(
        (incoming: readonly EffectEvent[]) => {
            if (latest.current.level === 0) return;
            const now = hands();
            for (const event of incoming) {
                const after = tally(running.current, event);
                react(event, running.current, after, now);
                running.current = after;
            }
            setTotals(running.current);
        },
        [hands],
    );

    // What the game did since the last render. The first run is whatever the screen was opened with, not a new event.
    const seen = useRef(version);
    useEffect(() => {
        if (seen.current === version) return;
        seen.current = version;
        play(events);
    }, [version, events, play]);

    const before = useRef(level);
    useEffect(() => {
        const rose = level > before.current;
        before.current = level;
        if (rose) levelUp(level, hands());
        if (level === 0) {
            // The countdown: the sound stops and what is left on the stage goes.
            sound.cut();
            particles.clear();
            clear();
        }
    }, [level, hands, particles, clear]);

    useEffect(() => {
        sound.listen();
    }, []);
    useEffect(() => {
        if (muted) sound.cut();
    }, [muted]);
    useEffect(() => {
        bridge?.effects(play);

        return () => bridge?.effects(null);
    }, [bridge, play]);

    return (
        <div ref={root} className="fx-root" aria-hidden="true" data-calm={calm || undefined}>
            <ParticleCanvas particles={particles} governor={governor} />
            <Hud layers={layers} totals={totals} clock={clock} seedKey={seedKey} />
            <Feed layers={layers} clock={clock} calm={calm} seedKey={seedKey} />
            {shown.map((item) => (
                <Popup key={item.id} item={item} />
            ))}
            {debug && (
                <Suspense fallback={null}>
                    <DebugPanel governor={governor} level={level} />
                </Suspense>
            )}
        </div>
    );
}
