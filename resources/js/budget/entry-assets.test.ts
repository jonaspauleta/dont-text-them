import { describe, expect, it } from 'vite-plus/test';

import { entryAssets } from '../../../tools/entry-assets.ts';

describe('entryAssets', () => {
    it('follows static imports and collects each file and stylesheet once', () => {
        const manifest = {
            'resources/js/app.tsx': {
                file: 'assets/app.js',
                css: ['assets/app.css'],
                imports: ['_vendor.js'],
                dynamicImports: ['resources/js/pages/Later.tsx'],
            },
            'resources/js/pages/Game.tsx': { file: 'assets/Game.js', imports: ['_vendor.js'] },
            'resources/js/pages/Later.tsx': { file: 'assets/Later.js' },
            '_vendor.js': { file: 'assets/vendor.js', css: ['assets/vendor.css'] },
        };

        expect(entryAssets(manifest, ['resources/js/app.tsx', 'resources/js/pages/Game.tsx'])).toEqual([
            'assets/app.js',
            'assets/app.css',
            'assets/vendor.js',
            'assets/vendor.css',
            'assets/Game.js',
        ]);
    });

    it('fails on an entry the manifest does not have', () => {
        expect(() => entryAssets({}, ['resources/js/app.tsx'])).toThrow('resources/js/app.tsx');
    });
});
