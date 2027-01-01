import { defineConfig, devices } from '@playwright/test'

/**
 * Tests in a real browser, for what the simulated DOM cannot show: touch, offline use and the app
 * update. They use the built app in dist, so run `npm run build` first.
 */
export default defineConfig({
  testDir: 'browser',
  // Not *.test.ts or *.spec.ts, which Vitest would run too.
  testMatch: '*.browser.ts',
  forbidOnly: !!process.env.CI,
  use: { ...devices['Pixel 7'] },
})
