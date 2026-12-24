// Tournage de la vidéo : npx playwright test -c scripts/tutoriel (voir filmer.spec.ts).
import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: '.', timeout: 180_000, workers: 1, reporter: 'line', use: { trace: 'off', locale: 'fr-FR', timezoneId: 'Europe/Paris' } });
