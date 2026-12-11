import { useEffect, useRef } from 'react';

import type { Governor } from './governor.ts';
import type { Particles } from './particles.ts';

interface Props {
    particles: Particles;
    governor: Governor;
}

/**
 * The canvas the particles fly on, and the frame loop that moves them. The loop also feeds the governor the real time of
 * every frame, so it can tell when a frame runs long. A hidden tab draws no frames, so showing or hiding the page starts
 * the count again: the wait is not a slow frame.
 */
export function ParticleCanvas({ particles, governor }: Props) {
    const canvas = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const element = canvas.current!;
        const context = element.getContext('2d')!;
        let ratio = 1;
        const resize = () => {
            ratio = window.devicePixelRatio || 1;
            element.width = Math.max(1, Math.round(element.clientWidth * ratio));
            element.height = Math.max(1, Math.round(element.clientHeight * ratio));
        };
        resize();
        const observer = new ResizeObserver(resize);
        observer.observe(element);
        let frame = 0;

        const loop = (timestamp: number) => {
            governor.frame(timestamp);
            particles.step();
            context.setTransform(ratio, 0, 0, ratio, 0, 0);
            context.clearRect(0, 0, element.clientWidth, element.clientHeight);
            particles.draw(context);
            frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);
        const visibility = () => governor.resetFrames();
        document.addEventListener('visibilitychange', visibility);

        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
            document.removeEventListener('visibilitychange', visibility);
        };
    }, [particles, governor]);

    return <canvas ref={canvas} data-effect="particles" className="fx-particles" />;
}
