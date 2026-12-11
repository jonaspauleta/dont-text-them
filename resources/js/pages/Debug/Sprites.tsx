import { type CSSProperties, useEffect, useRef } from 'react';

import { drawSprite } from '../../sprite/draw.ts';
import { generateSprite } from '../../sprite/generate.ts';
import { monsterName } from '../../sprite/name.ts';
import { sampleSeedKeys } from '../../sprite/seed.ts';

// A development-only sheet for judging the art (src/routes/debug.rs). Nothing in the game links here. It uses inline
// styles rather than Tailwind classes, so it adds nothing to the stylesheet every visitor loads.
const COUNT = 60;
const SCALE = 6;
const SIZE = 32 * SCALE;

const styles = {
    page: {
        minHeight: '100vh',
        margin: 0,
        padding: 24,
        background: '#18151f',
        color: '#f4f1ea',
        font: '12px/1.3 monospace',
    },
    grid: { display: 'flex', flexWrap: 'wrap', gap: 24 },
    card: { width: SIZE, margin: 0 },
    canvas: { display: 'block', background: '#26222f' },
    key: { display: 'block', color: '#8b8fa3' },
} satisfies Record<string, CSSProperties>;

function Monster({ seedKey }: { seedKey: string }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const { name, level } = monsterName(seedKey);

    useEffect(() => {
        drawSprite(canvas.current!.getContext('2d')!, generateSprite(seedKey), 0, 0, SCALE);
    }, [seedKey]);

    return (
        <figure style={styles.card}>
            <canvas ref={canvas} width={SIZE} height={SIZE} style={styles.canvas} />
            <figcaption>
                {name}, Lv. {level}
                <span style={styles.key}>{seedKey}</span>
            </figcaption>
        </figure>
    );
}

export default function Sprites() {
    return (
        <main style={styles.page}>
            <h1 style={{ margin: '0 0 24px', fontSize: 14 }}>
                {COUNT} of 2,024 monsters at {SCALE}x
            </h1>
            <div style={styles.grid}>
                {sampleSeedKeys(COUNT).map((seedKey) => (
                    <Monster key={seedKey} seedKey={seedKey} />
                ))}
            </div>
        </main>
    );
}
