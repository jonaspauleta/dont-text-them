import { type ReactNode, useEffect, useRef } from 'react';

import { attackLunge, drawSprite, hitReaction, idleBob } from '../sprite/draw.ts';
import type { Sprite } from '../sprite/generate.ts';
import type { Clock } from './clock.ts';
import { drawPlatform, drawScene, NIGHT } from './scene.ts';

/** Something that just happened to the monster. A new `id` starts the motion again. */
export interface Cue {
    readonly kind: 'lunge' | 'hit' | 'snap';
    readonly id: number;
}

interface Props {
    sprite: Sprite;
    clock: Clock;
    cue?: Cue | null;
    /** Faces the other way: the visitor's own monster. */
    mirrored?: boolean;
    /** Drawn faint, as the monster that is not yet put together. */
    ghost?: boolean;
    /** The stage is empty and dark: the cut before the finished monster appears. */
    dark?: boolean;
    /** How big the monster stands: small leaves room above it, corner puts it to one side, waiting. */
    size?: 'full' | 'small' | 'corner';
    children?: ReactNode;
}

const SNAP_MS = 140;
const SNAP_HOP = -3;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The stage: a night scene and one monster, drawn on a canvas that fills it. Overlays go in `children`. */
export function MonsterStage({
    sprite,
    clock,
    cue = null,
    mirrored = false,
    ghost = false,
    dark = false,
    size = 'full',
    children,
}: Props) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const look = useRef({ sprite, mirrored, ghost, dark, size });
    const motion = useRef<{ kind: Cue['kind']; start: number } | null>(null);
    look.current = { sprite, mirrored, ghost, dark, size };

    const cueId = cue?.id;
    const cueKind = cue?.kind;
    useEffect(() => {
        if (cueKind !== undefined) motion.current = { kind: cueKind, start: clock.now() };
    }, [cueId, cueKind, clock]);

    useEffect(() => {
        const element = canvas.current!;
        const context = element.getContext('2d')!;
        const resize = () => {
            const ratio = window.devicePixelRatio || 1;
            element.width = Math.max(1, Math.round(element.clientWidth * ratio));
            element.height = Math.max(1, Math.round(element.clientHeight * ratio));
        };
        resize();
        const observer = new ResizeObserver(resize);
        observer.observe(element);
        let frame = 0;

        const draw = () => {
            const { sprite, mirrored, ghost, dark, size: stance } = look.current;
            const { width, height } = element;
            if (dark) {
                context.fillStyle = NIGHT;
                context.fillRect(0, 0, width, height);
                frame = requestAnimationFrame(draw);

                return;
            }
            const time = clock.now();
            const calm = reducedMotion();
            const full = Math.max(1, Math.floor(Math.min(width * 0.78, height * 0.6) / sprite.width));
            const scale = Math.max(1, Math.floor(full * { full: 1, small: 0.75, corner: 0.5 }[stance]));
            const unit = Math.max(2, Math.floor(full / 2));
            const floorY = Math.round((height * 0.8) / unit) * unit;

            drawScene(context, width, height, unit, sprite.palette[2]!, floorY);

            let dx = 0;
            let dy = calm ? 0 : idleBob(time) * scale;
            const current = motion.current;
            if (current !== null) {
                const elapsed = time - current.start;
                if (current.kind === 'lunge' && !calm) dy += attackLunge(elapsed) * scale;
                if (current.kind === 'snap' && !calm && elapsed >= 0 && elapsed < SNAP_MS) dy += SNAP_HOP * scale;
                // The hit is shown by knockback alone: a flash would need the governor that counts them, and that comes later.
                if (current.kind === 'hit' && !calm) dx = hitReaction(elapsed).dx * scale;
            }

            const size = sprite.width * scale;
            const left = stance === 'corner' ? Math.round(width * 0.04) : Math.round((width - size) / 2);
            const centerX = left + size / 2;
            drawPlatform(context, Math.round(centerX), floorY, size * 0.42, unit);

            context.save();
            context.globalAlpha = ghost ? 0.28 : 1;
            if (mirrored) {
                context.translate(width, 0);
                context.scale(-1, 1);
            }
            const x = mirrored ? width - left - size : left;
            drawSprite(context, sprite, x + dx, floorY - size + 2 * scale + dy, scale);
            context.restore();

            frame = requestAnimationFrame(draw);
        };
        frame = requestAnimationFrame(draw);

        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, [clock]);

    return (
        <div className="absolute inset-0">
            <canvas
                ref={canvas}
                className="absolute inset-0 h-full w-full [image-rendering:pixelated]"
                aria-hidden="true"
            />
            {children}
        </div>
    );
}
