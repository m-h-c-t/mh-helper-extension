import eslint from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import pluginVitest from '@vitest/eslint-plugin';
import perfectionist from 'eslint-plugin-perfectionist';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
    eslint.configs.recommended,
    // https://typescript-eslint.io/getting-started/typed-linting
    tseslint.configs.recommendedTypeChecked,
    tseslint.configs.stylisticTypeChecked,
    stylistic.configs.customize({
        braceStyle: '1tbs',
        commaDangle: 'only-multiline',
        indent: 4,
        semi: true,
    }),
    {
        languageOptions: {
            parserOptions: {
                projectService: {
                    allowDefaultProject: ['eslint.config.mjs'],
                },
                // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                tsconfigRootDir: import.meta.dirname,
            },
            globals: {
                ...globals.browser,
                ...globals.webextensions,
            },
        },
    },

    {
        // This projects preferred rules
        files: ['**/*.{js,mjs,cjs,ts}'],
        plugins: {
            '@perfectionist': perfectionist,
        },
        rules: {
            'no-unused-vars': 'off',
            '@stylistic/max-statements-per-line': ['error', {max: 2}],
            '@stylistic/member-delimiter-style': ['error', {
                singleline: {
                    delimiter: 'comma',
                    requireLast: false,
                },
                multiline: {
                    delimiter: 'semi',
                }
            }],
            '@stylistic/list-style': ['error', {
                overrides: {
                    '{}': {singleLine: {spacing: 'never'}},
                    'ImportAttributes': {singleLine: {spacing: 'always'}},
                    'ImportDeclaration': {singleLine: {spacing: 'always'}},
                }
            }],
            '@stylistic/operator-linebreak': 'off',
            '@perfectionist/sort-imports': 'error',
            '@typescript-eslint/consistent-type-imports': 'error',
            '@typescript-eslint/no-unused-vars': ['error', {args: 'none'}],
        },
    },

    // Context boundaries: code that runs outside the MouseHunt page (background, popup, options)
    // or is meant to be context-agnostic must not pull in page-only code (`hg`/`user` globals, game DOM).
    {
        files: [
            'src/scripts/entrypoints/background/**',
            'src/scripts/entrypoints/options/**',
            'src/scripts/entrypoints/popup/**',
            'src/scripts/entrypoints/theme/**',
            'src/scripts/**/*.background.ts',
            'src/scripts/services/**',
            'src/scripts/types/**',
            'src/scripts/util/**',
        ],
        rules: {
            'no-restricted-imports': ['error', {
                patterns: [{
                    regex: '^(@scripts/page(/|$)|(\\.\\.?/)+page(/|$))',
                    allowTypeImports: true,
                    message: 'Page-only code (src/scripts/page) cannot be imported outside the page context.',
                }, {
                    regex: '\\.page$',
                    allowTypeImports: true,
                    message: 'The page half of a feature (*.page.ts) cannot be imported outside the page context. Share types via *.protocol.ts.',
                }],
            }],
        },
    },

    // Test-specific rules
    {
        files: ['**/*.spec.ts'],
        plugins: {
            vitest: pluginVitest,
        },
        languageOptions: {
            globals: pluginVitest.environments.env.globals,
        },
        rules: {
            '@typescript-eslint/no-unsafe-argument': 'off',
            '@typescript-eslint/no-unsafe-assignment': 'off',
            '@typescript-eslint/no-unused-expressions': 'off',
            '@typescript-eslint/unbound-method': 'off',
        },
    },

    {
        files: ['**/*.js'],
        extends: [tseslint.configs.disableTypeChecked],
    },

    // Keep ignores at the end
    {
        ignores: [
            '**/coverage/**',
            '**/dist/**',
            '**/node_modules/**',
            '**/third_party/**',
            '**/webpack/**',

            '**/webpack.*.js',
            '**/jest.config.js',
        ],
    },
);
