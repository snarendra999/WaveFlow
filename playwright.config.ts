import { defineConfig, devices } from '@playwright/test';

const procEnv = (
  globalThis as { process?: { env?: Record<string, string | undefined> } }
).process?.env;
const isCI = Boolean(procEnv?.CI);
const chromePath = procEnv?.PLAYWRIGHT_CHROME_PATH;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4174',
    trace: 'on-first-retry',
    ...(chromePath ? { launchOptions: { executablePath: chromePath } } : {}),
  },
  projects: [
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 7'] },
    },
  ],
  webServer: {
    command: 'npx vite --port 4174 --host 127.0.0.1 --strictPort',
    url: 'http://127.0.0.1:4174',
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      VITE_DEMO_MODE: 'true',
    },
  },
});
