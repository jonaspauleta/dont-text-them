import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { StageHandle } from '../ui/MonsterStage.tsx';
import type { Setup } from '../ui/setup.ts';
import { Feed } from './Feed.tsx';
import { Hud } from './Hud.tsx';
import { ParticleCanvas } from './ParticleCanvas.tsx';
import { Popup } from './Popup.tsx';
import type { EffectEvent } from './events.ts';
import { layerOf, useItems } from './items.ts';
import { layersFor } from './levels.ts';
import { createParticles } from './particles.ts';
import { useCalm, useMuted } from './preferences.ts';
import { levelUp, react, type Stagehands } from './reactions.ts';
import { type Sfx, sound } from './sound.ts';
import { emptyTally, type Tally, tally } from './tally.ts';
import { useDebugPanel } from './use-debug-panel.ts';
import { buzz } from './vibrate.ts';
import './chaos.css';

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
    /** The coins the tally starts with: the ones earned before these effects came on stage. */
    coins?: number;
}

/**
 * Everything that answers a tap, laid over the stage. It reads the game's events and its chaos level and never changes
 * the game. Every effect is inside the stage, so nothing can reach the panel below it, and each flash and each particle
 * is asked of the governor first.
 */
export function Chaos({ setup, level, version, events, seedKey, stage, coins = 0 }: ChaosProps) {
    const { clock, random, governor, bridge } = setup;
    const calm = useCalm();
    const muted = useMuted();
    const layers = layersFor(level);
    const root = useRef<HTMLDivElement>(null);
    const { shown, show, release, clear } = useItems(clock);
    const particles = useMemo(() => createParticles(governor, random, clock.now), [governor, random, clock]);
    const [totals, setTotals] = useState<Tally>(() => ({ ...emptyTally, coins }));
    const running = useRef(totals);
    const Debug = useDebugPanel();

    const latest = useRef({ level, calm, seedKey });
    latest.current = { level, calm, seedKey };

    // Sound is an effect like the rest: it starts when the governor says so.
    const play = useCallback(
        (sfx: Sfx) => {
            if (governor.allow('sound')) sound.play(sfx);
        },
        [governor],
    );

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
            play,
            vibrate: buzz,
        }),
        [governor, random, stage, particles, show, play],
    );

    const answer = useCallback(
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
        answer(events);
    }, [version, events, answer]);

    const before = useRef(level);
    useEffect(() => {
        const rose = level > before.current;
        const fell = level < before.current;
        before.current = level;
        if (rose) levelUp(level, hands());
        if (fell) {
            // What a layer made fades with the layer, so nothing outlives the level that switched it on.
            const on = layersFor(level);
            release((item) => {
                const layer = layerOf(item);

                return layer === null || on[layer];
            });
            particles.fade((kind) => on[kind]);
        }
        if (level === 0) {
            // The countdown: the sound stops and what is left on the stage goes.
            sound.cut();
            particles.clear();
            clear();
        }
    }, [level, hands, particles, release, clear]);

    // CALM turned on, by the visitor or by the device: what is already flying stops where it is.
    useEffect(() => {
        if (calm) particles.settle();
    }, [calm, particles]);

    useEffect(() => {
        sound.listen();
    }, []);
    useEffect(() => {
        if (muted) sound.cut();
    }, [muted]);
    useEffect(() => {
        bridge?.effects(answer);

        return () => bridge?.effects(null);
    }, [bridge, answer]);

    return (
        <div ref={root} className="fx-root" aria-hidden="true" data-calm={calm || undefined}>
            <ParticleCanvas particles={particles} governor={governor} />
            <Hud layers={layers} totals={totals} clock={clock} seedKey={seedKey} />
            <Feed layers={layers} clock={clock} governor={governor} play={play} calm={calm} seedKey={seedKey} />
            {shown.map((item) => (
                <Popup key={item.id} item={item} />
            ))}
            {Debug && <Debug governor={governor} level={level} />}
        </div>
    );
}
