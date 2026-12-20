import { configDefaults, defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { exitWithParent } from './exitWithParent.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), exitWithParent()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts',
    css: true,
    exclude: [...configDefaults.exclude, 'e2e/**', 'demo/**'],
    reporters: process.env.CI ? ['default', 'junit'] : ['default'],
    outputFile: { junit: 'vitest-report/results.xml' },
    // Only collected when run with --coverage, as CI does.
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/test/**', 'src/**/*.test.{ts,tsx}', 'src/**/fixtures.ts'],
      reporter: ['text', 'json-summary'],
      reportsDirectory: 'coverage',
    },
  },
})
