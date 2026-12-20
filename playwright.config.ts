import { defineConfig, devices } from '@playwright/test'
import {
  E2E_BASE_URL,
  E2E_EXAM_DURATION_SECONDS,
  E2E_MONGODB_URI,
  E2E_PORT,
  E2E_QUIZ_DURATION_SECONDS,
} from './tests/e2e/e2e.config'

export default defineConfig({
  testDir: './tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',

  use: {
    baseURL: E2E_BASE_URL,
    trace: 'on-first-retry',
    // Slowed down locally so runs can be followed in --headed / --ui; CI keeps full speed
    launchOptions: { slowMo: process.env.CI ? 0 : 500 },
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  webServer: {
    command: `npm run dev -- --port ${E2E_PORT}`,
    url: E2E_BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      // Lets the e2e server start alongside a developer's own `npm run dev` on port 3000
      NUXT_IGNORE_LOCK: '1',
      MONGODB_URI: E2E_MONGODB_URI,
      NEXTAUTH_URL: E2E_BASE_URL,
      // Short attempts so attempt-timeout.spec.ts can pass the deadline; other specs must fit in it
      NUXT_QUIZ_DURATION_SECONDS: String(E2E_QUIZ_DURATION_SECONDS),
      NUXT_EXAM_DURATION_SECONDS: String(E2E_EXAM_DURATION_SECONDS),
    },
  },
})
