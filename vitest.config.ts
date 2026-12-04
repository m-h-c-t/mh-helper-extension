import tsConfigPaths from 'vite-tsconfig-paths';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
    plugins: [tsConfigPaths()],
    test: {
        globals: true,
        coverage: {
            include: ['src/**/*.{js,ts}'],
        },
        projects: [
            {
                extends: true,
                test: {
                    name: 'unit',
                    globals: true,
                    include: ['tests/scripts/**/*.{test,spec}.{js,ts,tsx}'],
                    exclude: [...configDefaults.exclude],
                },
            },
            {
                extends: true,
                resolve: {
                    // Use the browser interceptors that the extension ships with. The node versions can't be
                    // applied alongside nock's since mswjs only allows `fetch` to be patched once per build.
                    alias: [
                        {
                            find: /^@mswjs\/interceptors\/(fetch|XMLHttpRequest)$/,
                            replacement: '@mswjs/interceptors/$1/web',
                        },
                    ],
                },
                test: {
                    name: 'e2e',
                    environment: './tests/e2e/util/environment.ts',
                    include: ['tests/e2e/**/*.{test,spec}.{js,ts,tsx}'],
                    testTimeout: 60000,
                    setupFiles: [
                        './tests/e2e/util/setup-env.ts'
                    ],
                    environmentOptions: {
                        happyDOM: {
                            url: 'https://www.mousehuntgame.com/',
                        }
                    }
                },
            }
        ]
    },
});
