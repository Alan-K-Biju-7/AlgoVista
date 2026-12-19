// Lighthouse CI: run with `npx @lhci/cli autorun` after `npm run build`.
// It starts the Node server on the production build and checks the main pages.
const PORT = 8796;

module.exports = {
  ci: {
    collect: {
      startServerCommand: `PORT=${PORT} HOST=127.0.0.1 NODE_ENV=development LOCAL_DATABASE_PATH=/tmp/algovista-lhci.json FRONTEND_ORIGINS=http://127.0.0.1:${PORT} node server/index.js`,
      startServerReadyPattern: 'backend running on',
      url: ['/', '/dsa-beginners', '/concepts', '/practice', '/practice/two-sum', '/simulator', '/train'].map((p) => `http://127.0.0.1:${PORT}${p}`),
      numberOfRuns: 3,
      settings: { onlyCategories: ['performance', 'accessibility', 'best-practices'] },
    },
    assert: {
      assertions: {
        // Shared CI runners vary from run to run, so performance is checked at
        // 0.9 on the median of three runs; locally these pages score 94-99.
        'categories:performance': ['error', { minScore: 0.9, aggregationMethod: 'median-run' }],
        'categories:accessibility': ['error', { minScore: 1 }],
        'categories:best-practices': ['error', { minScore: 1 }],
      },
    },
    upload: { target: 'filesystem', outputDir: '.lighthouseci' },
  },
};
