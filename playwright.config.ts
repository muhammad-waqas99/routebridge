import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:3197'

export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  timeout: 90000,
  expect: { timeout: 8000 },
  outputDir: '.next/test-results',
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    reducedMotion: 'reduce',
  },
  webServer: {
    command: 'node tests/serve-demo.mjs',
    url: baseURL + '/login',
    reuseExistingServer: false,
    timeout: 90000,
  },
})
