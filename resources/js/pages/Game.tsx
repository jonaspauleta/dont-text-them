import { usePage } from '@inertiajs/react';
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { EffectEvent } from '../chaos/events.ts';
import { FLAGS_TO_PICK } from '../game/picking.ts';
import { buildSeedKey } from '../sprite/seed.ts';
import { FightFailed } from '../ui/FightFailed.tsx';
import { FlagGrid } from '../ui/FlagGrid.tsx';
import { type Cue, type StageHandle } from '../ui/MonsterStage.tsx';
import { PickerStage } from '../ui/PickerStage.tsx';
import { Shell } from '../ui/Shell.tsx';
import { type Entry, parseEntry } from '../ui/address.ts';
import { type Setup, useSetup } from '../ui/setup.ts';
import { LAST_SNAP_MS } from '../ui/timing.ts';
import { useFight } from '../ui/use-fight.ts';
import { loadLive } from '../ui/use-live.ts';
import { usePicker } from '../ui/use-picker.ts';

interface Props {
    /** The site's public address (`APP_URL`), which a friend's link points at. */
    app_url: string;
    /** The server was started for browser tests: `?test=1` and `#debug` do something. */
    test_hooks: boolean;
}

export default function Game({ app_url, test_hooks }: Props) {
    const { url } = usePage();
    const entry = useMemo(() => parseEntry(url), [url]);
    const setup = useSetup(test_hooks && entry.test);

    useLayoutEffect(() => {
        document.getElementById('premise')?.remove();
    }, []);

    return setup === null ? null : <Session setup={setup} entry={entry} siteUrl={app_url} />;
}

/** The picker, and the fight once the flags are in. The picker is only usable once the fight's code is here. */
function Session({ setup, entry, siteUrl }: { setup: Setup; entry: Entry; siteUrl: string }) {
    const { fight, failed, retry } = useFight();
    // An open page counts as awake from the picker on. The live layer waits for the fight's code, which the picker needs first.
    useEffect(() => {
        if (fight !== null) void loadLive();
    }, [fight]);
    // The visitor is building a friend's monster, not playing: nothing is picked for them and no fight follows.
    const [forFriend, setForFriend] = useState(false);
    // Plays finished in this page load: only the first can come by a friend's link, and only the first gets the owner's quote.
    const [plays, setPlays] = useState(0);
    const { picked, tapped, unknown, pick, reset } = usePicker(setup, entry, fight !== null, forFriend);
    const stage = useRef<StageHandle>(null);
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
    // Each tap is a pick, from the first one, and the picker is at chaos level 1 from then on.
    const events = useMemo<readonly EffectEvent[]>(
        () => (picked.length === 0 ? [] : [{ kind: 'pick' }]),
        [picked.length],
    );

    // Starting over forgets the monster that landed, or the same three flags in the same order would skip their beat.
    const startOver = (friend: boolean) => {
        setLanded(null);
        setForFriend(friend);
        reset();
    };
    const finish = (friend: boolean) => {
        setPlays((count) => count + 1);
        startOver(friend);
    };

    if (settled && fight !== null && !forFriend) {
        return (
            <fight.Fight
                setup={setup}
                siteUrl={siteUrl}
                picks={picked}
                fromFriend={entry.friend && plays === 0}
                firstPlay={plays === 0}
                coins={tapped}
                onReplay={() => finish(false)}
                onBuildFriend={() => finish(true)}
            />
        );
    }

    let panel: ReactNode = <FlagGrid picked={picked} onPick={pick} disabled={fight === null} />;
    // Only the picker has room for the line to the receipts: the friend's link needs the room for its four controls.
    let strip = true;
    if (failed) panel = <FightFailed seed={picked.join('.')} onRetry={retry} />;
    else if (settled && forFriend && fight !== null) {
        strip = false;
        panel = (
            <fight.FriendLink
                siteUrl={siteUrl}
                seedKey={buildSeedKey(picked)}
                onAnother={() => startOver(true)}
                onOwn={() => startOver(false)}
            />
        );
    } else if (settled) {
        panel = null;
        strip = false;
    }

    return (
        <Shell
            stage={
                <PickerStage
                    picked={picked}
                    clock={setup.clock}
                    cue={cue}
                    unknown={unknown}
                    title={forFriend ? "Build your friend's ex" : undefined}
                    stage={stage}
                    effects={
                        fight && (
                            <fight.Chaos
                                setup={setup}
                                level={picked.length === 0 ? 0 : 1}
                                version={picked.length}
                                events={events}
                                seedKey=""
                                stage={stage}
                            />
                        )
                    }
                />
            }
            panel={panel}
            strip={strip}
        />
    );
}
