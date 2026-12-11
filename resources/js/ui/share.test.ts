import { describe, expect, it } from 'vite-plus/test';

import { copy } from '../game/data.ts';
import { monsterLink } from './address.ts';
import { loseVerdict } from './lines.ts';
import { canShareFiles, sharePayload, storyLink, storyPath } from './share.ts';

const KEY = 'healing-podcast.love-bombing.situationship';

describe('storyPath', () => {
    it('asks for the story of a win with the time', () => {
        expect(storyPath(KEY, true, 65_000)).toBe(`/story/${KEY}/win.png?t=65`);
        expect(storyPath(KEY, true, 5_999_000)).toBe(`/story/${KEY}/win.png?t=5999`);
    });

    it('asks for the untimed story of a win longer than the image can write, so it never names a wrong time', () => {
        expect(storyPath(KEY, true, 6_000_000)).toBe(`/story/${KEY}/win.png`);
        expect(storyPath(KEY, true, 9_000_000)).toBe(`/story/${KEY}/win.png`);
    });

    it('asks for the story of a loss without one, so every play of the monster shares one image', () => {
        expect(storyPath(KEY, false, 65_000)).toBe(`/story/${KEY}/lose.png`);
    });
});

describe('storyLink', () => {
    it('is the story image on the site, with or without a closing slash on the site', () => {
        expect(storyLink('https://donttextthem.lol', KEY, true, 65_000)).toBe(
            `https://donttextthem.lol/story/${KEY}/win.png?t=65`,
        );
        expect(storyLink('https://donttextthem.lol/', KEY, false, 65_000)).toBe(
            `https://donttextthem.lol/story/${KEY}/lose.png`,
        );
    });
});

describe('canShareFiles', () => {
    it('is true when the browser takes a PNG in a share', () => {
        let asked: ShareData | undefined;
        const sharer = {
            canShare: (data?: ShareData) => {
                asked = data;
                return true;
            },
        };

        expect(canShareFiles(sharer)).toBe(true);
        expect(asked?.files?.[0]).toMatchObject({ name: 'story.png', type: 'image/png' });
    });

    it('is false when the browser takes no files, or cannot share at all', () => {
        expect(canShareFiles({ canShare: (data?: ShareData) => data?.files === undefined })).toBe(false);
        expect(canShareFiles({})).toBe(false);
    });
});

describe('monsterLink', () => {
    it('is the monster on the site, with or without a closing slash on the site', () => {
        expect(monsterLink('https://donttextthem.lol', KEY)).toBe(`https://donttextthem.lol/m/${KEY}`);
        expect(monsterLink('https://donttextthem.lol/', KEY)).toBe(`https://donttextthem.lol/m/${KEY}`);
    });
});

describe('loseVerdict', () => {
    it('is a line from share.lose with the monster filled in', () => {
        const line = loseVerdict(KEY, 'THE TEST');

        expect(line).not.toContain('{');
        expect(copy.share.lose.map((lose) => lose.replaceAll('{monster}', 'THE TEST'))).toContain(line);
    });
});

describe('sharePayload', () => {
    const file = new File(['png'], 'story.png', { type: 'image/png' });
    const accepting = (accepts: (data: ShareData) => boolean) => ({
        canShare: (data?: ShareData) => accepts(data ?? {}),
    });

    it('prefers the story as a file, with the text and the address', () => {
        const payload = sharePayload(
            accepting(() => true),
            file,
            'A line.',
            'https://x.test/m/k',
        );

        expect(payload).toEqual({ files: [file], text: 'A line.', url: 'https://x.test/m/k' });
    });

    it('falls back to the text and the address when files are not accepted', () => {
        const payload = sharePayload(
            accepting((data) => data.files === undefined),
            file,
            'A line.',
            'https://x.test/m/k',
        );

        expect(payload).toEqual({ text: 'A line.', url: 'https://x.test/m/k' });
    });

    it('sends the text and the address when there is no file yet', () => {
        expect(
            sharePayload(
                accepting(() => true),
                null,
                'A line.',
                'https://x.test/m/k',
            ),
        ).toEqual({
            text: 'A line.',
            url: 'https://x.test/m/k',
        });
    });

    it('is nothing when the browser has no canShare, or accepts no payload', () => {
        expect(sharePayload({}, file, 'A line.', 'https://x.test/m/k')).toBeNull();
        expect(
            sharePayload(
                accepting(() => false),
                file,
                'A line.',
                'https://x.test/m/k',
            ),
        ).toBeNull();
    });
});
