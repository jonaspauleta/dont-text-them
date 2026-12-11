import { describe, expect, it, vi } from 'vite-plus/test';

import { cleanName, createVisitor, NAME_MAX } from './visitor.ts';

describe('cleanName', () => {
    it('keeps at most 16 characters, counting an emoji as one', () => {
        expect(cleanName('a'.repeat(40))).toHaveLength(NAME_MAX);
        expect(Array.from(cleanName('🙂'.repeat(20)))).toHaveLength(NAME_MAX);
    });

    it('drops the space at either end and leaves the one inside', () => {
        expect(cleanName('  Ana Maria  ')).toBe('Ana Maria');
        expect(cleanName('   ')).toBe('');
    });
});

describe('the visitor', () => {
    it('starts with no name and holds what was typed, up to 16 characters', () => {
        const visitor = createVisitor();
        expect(visitor.name()).toBe('');

        visitor.setName('Ana ');
        expect(visitor.name()).toBe('Ana ');
        visitor.setName('x'.repeat(30));
        expect(visitor.name()).toHaveLength(NAME_MAX);
    });

    it('tells whoever listens when the name changes, and only then', () => {
        const visitor = createVisitor();
        const listener = vi.fn();
        const stop = visitor.subscribe(listener);

        visitor.setName('Ana');
        visitor.setName('Ana');
        expect(listener).toHaveBeenCalledTimes(1);

        stop();
        visitor.setName('Bia');
        expect(listener).toHaveBeenCalledTimes(1);
    });
});
