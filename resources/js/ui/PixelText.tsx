import { type CSSProperties, useLayoutEffect, useMemo, useRef } from 'react';

import { sprite } from '../sprite/data.ts';
import { drawText, textBitmap } from '../sprite/font.ts';

interface Props {
    text: string;
    /** Draws the text this colour, with `shadow` one pixel down and right when given. */
    color: string;
    shadow?: string;
    /** Longest line in characters: longer text breaks at spaces. */
    columns?: number;
    /** One font pixel, as a CSS length. It follows the page's font size, so zoom scales it. */
    size?: string;
    className?: string;
}

const LINE_GAP = 2;

/** The words of `text` in lines of at most `columns` characters. A word longer than that keeps a line to itself. */
export function wrapLines(text: string, columns: number): string[] {
    const lines: string[] = [];
    for (const word of text.split(' ')) {
        const last = lines.length - 1;
        if (last >= 0 && lines[last]!.length + 1 + word.length <= columns) {
            lines[last] += ` ${word}`;
        } else {
            lines.push(word);
        }
    }

    return lines;
}

/** Text in the game's pixel font, drawn on a canvas. Screen readers get the same text as plain words. */
export function PixelText({ text, color, shadow, columns = Infinity, size = '0.25rem', className = '' }: Props) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const lines = useMemo(() => wrapLines(text, columns), [text, columns]);
    const widest = Math.max(...lines.map((line) => textBitmap(line).width));
    const inset = shadow === undefined ? 0 : 1;
    const width = widest + inset;
    const height = lines.length * (sprite.font.height + LINE_GAP) - LINE_GAP + inset;

    useLayoutEffect(() => {
        const context = canvas.current!.getContext('2d')!;
        context.clearRect(0, 0, width, height);
        lines.forEach((line, row) => {
            const x = Math.floor((widest - textBitmap(line).width) / 2);
            const y = row * (sprite.font.height + LINE_GAP);
            if (shadow !== undefined) drawText(context, line, x + 1, y + 1, 1, shadow);
            drawText(context, line, x, y, 1, color);
        });
    }, [lines, color, shadow, widest, width, height]);

    return (
        <span className={className}>
            <canvas
                ref={canvas}
                width={width}
                height={height}
                aria-hidden="true"
                className="pixel-text"
                style={{ '--cols': width, '--rows': height, '--px': size } as CSSProperties}
            />
            <span className="sr-only">{text}</span>
        </span>
    );
}
