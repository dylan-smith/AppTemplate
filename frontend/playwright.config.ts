import { defineConfig } from '@playwright/test'
import { apiUrl, webPort, webUrl } from './e2e/urls'

export default defineConfig({
  testDir: './e2e',
  // The load generator has its own config (playwright.load.config.ts) and runs for minutes, not seconds.
  testIgnore: '**/load.spec.ts',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: process.env.CI
    ? [
        ['github'],
        ['html'],
        ['junit', { outputFile: 'playwright-report/results.xml' }],
        // Says which tests passed only on a retry, for the pull request's test results comment.
        ['json', { outputFile: 'playwright-report/results.json' }],
      ]
    : 'list',
  use: {
    baseURL: webUrl,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium' },
    },
  ],
  webServer: [
    {
      // Without the launch profile, whose URL would replace ASPNETCORE_URLS below.
      command:
        'dotnet run --project ../backend/AppTemplate.Api --no-launch-profile',
      url: `${apiUrl}/health`,
      // Never reuse an API that is already running: it may use a real database, and the tests delete
      // every project. If the API's port is taken, Playwright fails instead.
      reuseExistingServer: false,
      timeout: 120000,
      env: {
        ASPNETCORE_URLS: apiUrl,
        ASPNETCORE_ENVIRONMENT: 'Development',
        // The API allows the origins in its app settings, which are the default ports. This puts the run's web
        // server in the first place of that list, whatever its port.
        Cors__AllowedOrigins__0: webUrl,
        // Always in-memory: the tests delete existing projects, so keep them away from a real database.
        UseInMemoryDatabase: 'true',
        // Development turns it on already; set here too since the tests depend on it (see e2e/fixtures.ts).
        Authentication__AllowTestSignIn: 'true',
      },
    },
    {
      command: `npm run build && npm run preview -- --port ${webPort} --strictPort`,
      env: { VITE_ENABLE_TEST_SIGN_IN: 'true', VITE_API_BASE_URL: apiUrl },
      url: webUrl,
      reuseExistingServer: !process.env.CI,
      timeout: 60000,
    },
  ],
})
