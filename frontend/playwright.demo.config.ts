import { defineConfig } from '@playwright/test'
import e2e from './playwright.config'

// Records the demo video (see demo/tour.spec.ts and .claude/skills/demo-video/SKILL.md). It runs against the app as
// E2E does, on the same two servers with an in-memory database and test sign-in, so the E2E config's servers are
// reused as they are.
export default defineConfig({
  testDir: './demo',
  testMatch: '**/tour.spec.ts',
  workers: 1,
  retries: 0,
  // One long test: the tour is watched at a person's pace.
  timeout: 10 * 60_000,
  reporter: 'list',
  use: {
    trace: 'off',
    launchOptions: { args: ['--force-device-scale-factor=1.5'] },
    // A step that finds nothing fails in seconds, and not when the whole tour times out.
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
  },
  expect: { timeout: 10_000 },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: e2e.webServer,
})
