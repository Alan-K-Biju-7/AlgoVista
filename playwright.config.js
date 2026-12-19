// Real-browser tests. They exercise the production build served by the Node
// backend, so browser-only behaviour (workers, Monaco, routing) is covered.
const { defineConfig, devices } = require('@playwright/test');

const PORT = Number(process.env.E2E_PORT || 8790);
const chromePath = process.env.PW_CHROME_PATH;

module.exports = defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], ...(chromePath ? { launchOptions: { executablePath: chromePath } } : {}) },
    },
    ...(process.env.CI ? [{ name: 'firefox', use: { ...devices['Desktop Firefox'] } }] : []),
  ],
  webServer: {
    command: 'node server/index.js',
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      PORT: String(PORT),
      HOST: '127.0.0.1',
      NODE_ENV: 'development',
      LOCAL_DATABASE_PATH: `${require('os').tmpdir()}/algovista-e2e-${Date.now()}.json`,
      FRONTEND_ORIGINS: `http://127.0.0.1:${PORT}`,
      GEMINI_API_KEY: '',
    },
  },
});
