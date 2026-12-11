import { readdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';

import { describe, expect, it } from 'vite-plus/test';

const rustFiles = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory()
            ? rustFiles(join(dir, entry.name))
            : entry.name.endsWith('.rs')
              ? [join(dir, entry.name)]
              : [],
    );

/** Every file the server binary has compiled in, as a path from the repository root. */
function embeddedFiles(): string[] {
    const files = rustFiles('src').flatMap((file) =>
        [...readFileSync(file, 'utf8').matchAll(/include_(?:str|bytes)!\("([^"]+)"\)/g)].map(([, path]) =>
            relative('.', resolve(dirname(file), path!)),
        ),
    );

    return [...new Set(files)];
}

describe('npm run dev restarts the server for what the binary embeds', () => {
    const script: string = JSON.parse(readFileSync('package.json', 'utf8')).scripts['dev:server'];
    const watched = [...script.matchAll(/--watch (\S+)/g)].map(([, path]) => path!);
    const extensions = /--ext (\S+)/.exec(script)![1]!.split(',');

    it('embeds some files, so that this test checks something', () => {
        expect(embeddedFiles()).toContain('resources/data/sprite.json');
    });

    it.each(embeddedFiles())('watches %s', (file) => {
        expect(extensions).toContain(extname(file).slice(1));
        expect(watched.some((path) => file === path || file.startsWith(`${path}/`))).toBe(true);
    });
});
