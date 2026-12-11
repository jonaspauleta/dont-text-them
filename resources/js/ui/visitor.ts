import { useSyncExternalStore } from 'react';

export const NAME_MAX = 16;

/** The name as it is kept: at most 16 characters (emoji count as one), with no space at either end. */
export function cleanName(raw: string): string {
    return Array.from(raw).slice(0, NAME_MAX).join('').trim();
}

/**
 * The visitor's own name, if they gave one. It lives in this page's memory and nowhere else: not in the address, not in
 * storage, not in any request. A reload forgets it.
 */
export interface Visitor {
    name: () => string;
    setName: (raw: string) => void;
    subscribe: (listener: () => void) => () => void;
}

export function createVisitor(): Visitor {
    let name = '';
    const listeners = new Set<() => void>();

    return {
        name: () => name,
        setName(raw) {
            // What is typed is kept as it is, so the field does not fight a space typed between two words.
            const next = Array.from(raw).slice(0, NAME_MAX).join('');
            if (next === name) return;
            name = next;
            listeners.forEach((listener) => listener());
        },
        subscribe(listener) {
            listeners.add(listener);

            return () => void listeners.delete(listener);
        },
    };
}

export const visitor = createVisitor();

/** The name typed so far, as typed. Show it with `cleanName`. */
export const useVisitorName = (): string => useSyncExternalStore(visitor.subscribe, visitor.name);
