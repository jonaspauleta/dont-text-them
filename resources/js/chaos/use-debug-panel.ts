import { type ComponentType, useEffect, useState } from 'react';

import type { DebugPanelProps } from './DebugPanel.tsx';

/**
 * The debug panel, once it has loaded, and only when the address ends in `#debug`. It comes in a chunk of its own, so
 * nobody else downloads it. It is a developer's aid and nothing waits for it: if it does not load, the game plays on.
 */
export function useDebugPanel(): ComponentType<DebugPanelProps> | null {
    const [panel, setPanel] = useState<ComponentType<DebugPanelProps> | null>(null);

    useEffect(() => {
        if (window.location.hash !== '#debug') return;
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
    }, []);

    return panel;
}
