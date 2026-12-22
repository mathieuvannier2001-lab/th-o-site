import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  reporter: [['list']],
  timeout: 30_000,
  use: {
    baseURL: 'http://localhost:4321',
    trace: 'off',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: [
    {
      command: 'npm run build && node scripts/serve-dist.mjs',
      port: 4321,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      // Version de lancement, construite à côté de la maquette.
      command: 'npm run build -- --outDir dist-lancement && node scripts/serve-dist.mjs',
      env: { LANCEMENT: '1', DOSSIER: 'dist-lancement', PORT: '4322' },
      port: 4322,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
