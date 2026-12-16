import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'dist-demo', '.runtime', 'node_modules', 'playwright-report', 'test-results', 'coverage'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Client data must never reach the console.
      'no-console': 'error',
      // Imported text is rendered as plain text only.
      'no-restricted-syntax': [
        'error',
        { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: 'Never render HTML.' },
        { selector: "MemberExpression[property.name=/^(innerHTML|outerHTML)$/]", message: 'Never write HTML.' },
        { selector: "CallExpression[callee.property.name='insertAdjacentHTML']", message: 'Never write HTML.' },
        { selector: "MemberExpression[object.name=/^(localStorage|sessionStorage|indexedDB)$/]", message: 'Client data must not be stored in the browser.' },
        { selector: "MemberExpression[property.name=/^(localStorage|sessionStorage|indexedDB|cookie)$/]", message: 'Client data must not be stored in the browser.' },
        { selector: "CallExpression[callee.name='fetch']", message: 'The app makes no network requests.' },
        { selector: "NewExpression[callee.name=/^(XMLHttpRequest|WebSocket|EventSource)$/]", message: 'The app makes no network requests.' },
        { selector: "MemberExpression[property.name='sendBeacon']", message: 'The app makes no network requests.' },
      ],
    },
  },
  {
    files: ['server/**/*.{js,mjs}', 'scripts/**/*.{js,mjs,ts}', 'tools/**/*.mjs', 'tests/**/*.ts', 'e2e/**/*.{ts,mjs}', '*.config.{js,ts}'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['tests/**/*.ts', 'e2e/**/*.ts'],
    rules: { '@typescript-eslint/no-explicit-any': 'off' },
  },
  {
    rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_' }] },
  },
  {
    files: ['server/sw-template.js'],
    languageOptions: { globals: { ...globals.serviceworker, __CACHE_VERSION__: 'readonly', __PRECACHE__: 'readonly' } },
  },
);
