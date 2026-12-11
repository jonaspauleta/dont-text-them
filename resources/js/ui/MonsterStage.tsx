import { type ReactNode, type Ref, useEffect, useImperativeHandle, useRef } from 'react';

import { preferences } from '../chaos/preferences.ts';
import { drawSprite } from '../sprite/draw.ts';
import type { Sprite } from '../sprite/generate.ts';
import type { Clock } from './clock.ts';
import { type Blow, type Feel, type Motion, pose } from './pose.ts';
import { drawPlatform, drawScene, NIGHT } from './scene.ts';

/** Something that just happened to the monster. A new `id` starts the motion again. */
export interface Cue {
    readonly kind: Motion['kind'];
    readonly id: number;
}

export interface StageHandle {
    /** Starts the motion of a blow now. A new one replaces the one before. */
    punch: (feel: Feel) => void;
}

interface Props {
    ref?: Ref<StageHandle>;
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

/** What a flash of the whole stage is washed with. */
const WASH = 'rgb(255 255 255 / 0.4)';

/** The stage: a night scene and one monster, drawn on a canvas that fills it. Overlays go in `children`. */
export function MonsterStage({
    ref,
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
    const motion = useRef<Motion | null>(null);
    const blow = useRef<Blow | null>(null);
    look.current = { sprite, mirrored, ghost, dark, size };

    useImperativeHandle(ref, () => ({ punch: (feel) => void (blow.current = { ...feel, start: clock.now() }) }), [
        clock,
    ]);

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
            const calm = preferences.calm();
            const full = Math.max(1, Math.floor(Math.min(width * 0.78, height * 0.6) / sprite.width));
            const scale = Math.max(1, Math.floor(full * { full: 1, small: 0.75, corner: 0.5 }[stance]));
            const unit = Math.max(2, Math.floor(full / 2));
            const floorY = Math.round((height * 0.8) / unit) * unit;

            const { dx, dy, shake, flash, wash, dim, tilt, fade, slide } = pose({
                time,
                scale,
                unit,
                calm,
                motion: motion.current,
                blow: blow.current,
                span: width,
            });
            // The canvas says when it is flashing, so what the governor allowed can be seen at work.
            if (element.dataset.flash !== String(flash)) element.dataset.flash = String(flash);

            context.fillStyle = NIGHT;
            context.fillRect(0, 0, width, height);
            context.save();
            context.translate(shake, 0);
            drawScene(context, width, height, unit, sprite.palette[2]!, floorY);

            const size = sprite.width * scale;
            const left = stance === 'corner' ? Math.round(width * 0.04) : Math.round((width - size) / 2);
            const centerX = left + size / 2;
            drawPlatform(context, Math.round(centerX), floorY, size * 0.42, unit);

            context.save();
            context.globalAlpha = (ghost ? 0.28 : dim ? 0.5 : 1) * fade;
            if (mirrored) {
                context.translate(width, 0);
                context.scale(-1, 1);
            }
            // Mirrored, the screen's right is the drawing's left.
            const x = (mirrored ? width - left - size : left) + dx + (mirrored ? -slide : slide);
            const y = floorY - size + 2 * scale + dy;
            if (tilt !== 0) {
                // A fall turns the monster over about its middle, towards the screen's right.
                context.translate(x + size / 2, y + size / 2);
                context.rotate(mirrored ? -tilt : tilt);
                context.translate(-(x + size / 2), -(y + size / 2));
            }
            drawSprite(context, sprite, x, y, scale, { flash });
            context.restore();
            context.restore();
            if (wash) {
                context.fillStyle = WASH;
                context.fillRect(0, 0, width, height);
            }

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
