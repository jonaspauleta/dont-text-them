import { usePage } from '@inertiajs/react';
import { type ComponentType, useEffect, useState } from 'react';

import type { DebugPanelProps } from './DebugPanel.tsx';

/**
 * The debug panel, once it has loaded, and only when the address ends in `#debug` on a server started for browser tests
 * (`test_hooks`, which the game page carries). It comes in a chunk of its own, so
 * nobody else downloads it. It is a developer's aid and nothing waits for it: if it does not load, the game plays on.
 */
export function useDebugPanel(): ComponentType<DebugPanelProps> | null {
    const [panel, setPanel] = useState<ComponentType<DebugPanelProps> | null>(null);
    const { test_hooks: hooked } = usePage<{ test_hooks: boolean }>().props;

    useEffect(() => {
        if (!hooked || window.location.hash !== '#debug') return;
        let current = true;
        import('./DebugPanel.tsx').then(
            ({ default: loaded }) => current && setPanel(() => loaded),
            () => {
                // The chunk did not come: no panel.
            },
        );

        return () => {
            current = false;
        };
    }, [hooked]);

    return panel;
}
