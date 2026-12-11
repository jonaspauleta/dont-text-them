import inertia from '@inertiajs/vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { type Plugin, defineConfig, lazyPlugins } from 'vite-plus';

// The server fills in the slop lines and sends them with the receipts page, so the game's bundle leaves them out.
const withoutSlopCopy = (): Plugin => ({
    name: 'without-slop-copy',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
        if (!id.endsWith('/resources/data/copy.json')) return null;

        const copy = JSON.parse(code);
        delete copy.slop;

        return JSON.stringify(copy);
    },
});

export default defineConfig({
    lint: {
        // The workflow scripts are kept exactly as they ran: they use globals only the workflow runner provides.
        ignorePatterns: ['public/**', 'storage/**', 'target/**', 'harness/workflows/**'],
        options: { denyWarnings: true, typeAware: true, typeCheck: true },
    },
    fmt: {
        printWidth: 120,
        tabWidth: 4,
        singleQuote: true,
        ignorePatterns: ['**/*.md', 'resources/views/**', 'content/**', 'docs/**', 'slop/**', 'harness/workflows/**'],
    },
    test: {
        include: ['resources/js/**/*.test.ts'],
    },
    plugins: lazyPlugins(() => [
        // Unit tests need no asset pipeline, and the Laravel plugin refuses to start outside a build when CI is set.
        ...(process.env.VITEST
            ? []
            : [
                  laravel({
                      input: 'resources/js/app.tsx',
                      refresh: ['resources/views/**'],
                      // The Rust server uses HTTP by default.
                      detectTls: false,
                  }),
              ]),
        withoutSlopCopy(),
        inertia(),
        react(),
        tailwindcss(),
    ]),
    server: {
        host: 'localhost',
        // The app writes to storage/ and Cargo to target/: neither is a change to the frontend.
        watch: { ignored: ['**/storage/**', '**/target/**'] },
    },
});
