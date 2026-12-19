// ESLint flat config. CI fails on any error; warnings are allowed but shown.
import js from '@eslint/js';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default [
  {
    ignores: ['build/**', 'dist/**', 'node_modules/**', 'public/pyodide/**', 'coverage/**', 'playwright-report/**', 'test-results/**'],
  },
  js.configs.recommended,
  {
    files: ['src/**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser },
    },
    plugins: { react, 'react-hooks': reactHooks },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.recommended.rules,
      ...react.configs['jsx-runtime'].rules,
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'react/prop-types': 'off',
      'react/no-unescaped-entities': 'off',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
    },
  },
  {
    files: ['src/**/*.test.{js,jsx}', 'src/setupTests.js', 'src/test-support/**'],
    languageOptions: { globals: { ...globals.browser, ...globals.node, ...globals.vitest } },
  },
  {
    files: ['server/**/*.js', 'api/**/*.js', 'public/judgeCore.js'],
    languageOptions: { sourceType: 'commonjs', globals: { ...globals.node } },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }],
      // The server deliberately matches control characters to strip or reject them.
      'no-control-regex': 'off',
    },
  },
  {
    files: ['scripts/**/*.mjs', 'e2e/**/*.js', '*.config.js', 'vite.config.js', 'playwright.config.js'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    files: ['e2e/**/*.js', 'playwright.config.js'],
    languageOptions: { sourceType: 'commonjs' },
  },
  {
    files: ['public/testRunnerWorker.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.worker } },
  },
  {
    // A module worker (Pyodide needs import()).
    files: ['public/pythonRunnerWorker.js'],
    languageOptions: { sourceType: 'module', globals: { ...globals.worker } },
  },
  {
    // Loaded both in a worker (self) and by Node scripts (module).
    files: ['public/judgeCore.js'],
    languageOptions: { globals: { ...globals.node, ...globals.worker } },
  },
  {
    files: ['src/pages/practice/trace/traceWorkerHarness.js'],
    languageOptions: { globals: { ...globals.node } },
  },
];
