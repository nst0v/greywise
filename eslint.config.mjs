import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { FlatCompat } from '@eslint/eslintrc';
import prettier from 'eslint-config-prettier';
import i18next from 'eslint-plugin-i18next';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import tseslint from 'typescript-eslint';

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

export default tseslint.config(
  {
    ignores: [
      '.next/**',
      'greywiese-reference/**',
      '.local/**',
      'node_modules/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      'next-env.d.ts',
      'src/payload-types.ts',
      'src/app/(payload)/admin/importMap.js',
      'tests/fixtures/**',
    ],
  },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  ...tseslint.configs.strict,
  { rules: jsxA11y.flatConfigs.strict.rules },
  {
    files: ['**/*.{js,mjs,ts,tsx}'],
    settings: {
      'import/resolver': { typescript: true, node: true },
    },
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'import/order': [
        'error',
        {
          groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index', 'type'],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
      'no-console': 'error',
      'no-warning-comments': ['error', { terms: ['todo', 'fixme'], location: 'start' }],
    },
  },
  {
    files: ['scripts/**/*.{js,mjs,ts}'],
    rules: { 'no-console': 'off' },
  },
  {
    files: ['**/*.tsx'],
    plugins: { i18next },
    rules: {
      'i18next/no-literal-string': [
        'error',
        {
          mode: 'jsx-only',
          'jsx-attributes': {
            exclude: [
              'className',
              'name',
              'autoComplete',
              'inputMode',
              'autoCapitalize',
              'accept',
              'value',
              'mode',
              'document',
              'style',
              'id',
              'href',
              'src',
              'lang',
              'dir',
              'type',
              'role',
              'rel',
              'target',
              'attribute',
              'defaultTheme',
              'hrefLang',
              'locale',
              'variant',
              'tone',
              'icon',
              'aspect',
              'kind',
              'surface',
              'position',
              'sizes',
              'align',
              'side',
              'orientation',
              'strokeWidth',
              'swipeDirection',
              'route',
              'current',
              'data-.*',
              'aria-hidden',
              'aria-live',
              'aria-current',
              'aria-controls',
              'aria-describedby',
              'aria-labelledby',
            ],
          },
        },
      ],
    },
  },
  prettier,
);
