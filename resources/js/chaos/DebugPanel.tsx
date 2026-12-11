import { useEffect, useState } from 'react';

import type { Governor } from './governor.ts';
import './debug.css';

export interface DebugPanelProps {
    governor: Governor;
    level: number;
}

/** The numbers the governor keeps, as a small panel. It loads only when the address ends in `#debug`. */
export default function DebugPanel({ governor, level }: DebugPanelProps) {
    const [stats, setStats] = useState(governor.stats());

    // The wall clock, not the game's: a test's frozen clock must not freeze the readings.
    useEffect(() => {
        const handle = window.setInterval(() => setStats(governor.stats()), 250);

        return () => window.clearInterval(handle);
    }, [governor]);

    return (
        <dl aria-label="Debug" className="fx-debug">
            <div>
                <dt>Frames per second</dt>
                <dd>{stats.fps}</dd>
            </div>
            <div>
                <dt>Flashes per second</dt>
                <dd>{stats.flashes}</dd>
            </div>
            <div>
                <dt>Particles</dt>
                <dd>{stats.particles}</dd>
            </div>
            <div>
                <dt>Chaos level</dt>
                <dd>{level}</dd>
            </div>
        </dl>
    );
}
