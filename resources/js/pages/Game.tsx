import { usePage } from '@inertiajs/react';
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useState } from 'react';

import { FLAGS_TO_PICK } from '../game/picking.ts';
import { FightFailed } from '../ui/FightFailed.tsx';
import { FlagGrid } from '../ui/FlagGrid.tsx';
import { type Cue } from '../ui/MonsterStage.tsx';
import { PickerStage } from '../ui/PickerStage.tsx';
import { Shell } from '../ui/Shell.tsx';
import { type Entry, parseEntry } from '../ui/address.ts';
import { type Setup, useSetup } from '../ui/setup.ts';
import { LAST_SNAP_MS } from '../ui/timing.ts';
import { useFight } from '../ui/use-fight.ts';
import { usePicker } from '../ui/use-picker.ts';

export default function Game() {
    const { url } = usePage();
    const entry = useMemo(() => parseEntry(url), [url]);
    const setup = useSetup(entry);

    useLayoutEffect(() => {
        document.getElementById('premise')?.remove();
    }, []);

    return setup === null ? null : <Session setup={setup} entry={entry} />;
}

/** The picker, and the fight once the flags are in. The picker is only usable once the fight's code is here. */
function Session({ setup, entry }: { setup: Setup; entry: Entry }) {
    const { Fight, failed, retry } = useFight();
    const { picked, unknown, pick, reset } = usePicker(setup, entry, Fight !== null);
    const done = picked.length === FLAGS_TO_PICK;
    // A monster that came with the address has nothing to snap; one picked by hand shows its last part for a beat first.
    const [landed, setLanded] = useState(done ? picked.join('.') : null);
    const settled = done && landed === picked.join('.');
    useEffect(() => {
        if (!done || settled) return;
        const timer = setup.clock.setTimeout(() => setLanded(picked.join('.')), LAST_SNAP_MS);

        return () => setup.clock.clearTimeout(timer);
    }, [done, settled, picked, setup.clock]);
    const cue = useMemo<Cue | null>(
        () => (picked.length === 0 ? null : { kind: 'snap', id: picked.length }),
        [picked.length],
    );

    // Starting over forgets the monster that landed, or the same three flags in the same order would skip their beat.
    const startOver = () => {
        setLanded(null);
        reset();
    };

    if (settled && Fight !== null) return <Fight setup={setup} picks={picked} onReplay={startOver} />;

    let panel: ReactNode = <FlagGrid picked={picked} onPick={pick} disabled={Fight === null} />;
    if (failed) panel = <FightFailed seed={picked.join('.')} onRetry={retry} />;
    else if (settled) panel = null;

    return (
        <Shell stage={<PickerStage picked={picked} clock={setup.clock} cue={cue} unknown={unknown} />} panel={panel} />
    );
}