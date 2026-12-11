import { describe, expect, it } from 'vite-plus/test';

import { wrapLines } from './PixelText.tsx';

describe('wrapLines', () => {
    it('breaks at spaces and keeps each line within the width', () => {
        expect(wrapLines('YOUR EX IS A PIXEL MONSTER', 12)).toEqual(['YOUR EX IS A', 'PIXEL', 'MONSTER']);
    });

    it('leaves a word longer than the width on a line of its own', () => {
        expect(wrapLines('A SITUATIONSHIP B', 5)).toEqual(['A', 'SITUATIONSHIP', 'B']);
    });

    it('keeps one line when the width is not limited', () => {
        expect(wrapLines('ONE TWO THREE', Infinity)).toEqual(['ONE TWO THREE']);
    });
});
