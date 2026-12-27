import { defineConfig } from '@playwright/test'
const remote = process.env.SITE_URL
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  workers: 2,
  retries: 0,
  timeout: 60000,
  expect: { timeout: 15000 },
  reporter: 'list',
  use: {
    baseURL: remote || 'http://127.0.0.1:4173/connect-four-benchmark/',
    trace: 'retain-on-failure',
  },
  webServer: remote
    ? undefined
    : {
        command: 'npm run preview -- --host 127.0.0.1 --strictPort',
        url: 'http://127.0.0.1:4173/connect-four-benchmark/',
      },
})
