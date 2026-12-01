import { defineConfig, devices } from '@playwright/test'

/**
 * Tests de bout en bout sur la vraie pile : API + worker + application Studio
 * + PostgreSQL. Les emails sont lus dans var/mail (transport « file »).
 */
export default defineConfig({
  testDir: './specs',
  globalSetup: './global-setup.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    baseURL: process.env.STUDIO_URL ?? 'http://localhost:3001',
    trace: 'off',
    locale: 'fr-FR',
    timezoneId: 'Africa/Abidjan',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /mobile\.spec\.ts/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: {
    command: 'pnpm dev',
    cwd: '../..',
    url: 'http://localhost:3001/connexion',
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
