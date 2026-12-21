import { test as base, expect } from '@playwright/test';

export const CODE_ACCES = 'SUD2027';

/** Pages déverrouillées : la porte d'accès de la maquette est déjà franchie. */
export const test = base.extend<{ deverrouille: void }>({
  deverrouille: [
    async ({ page }, use) => {
      await page.addInitScript(() => localStorage.setItem('ss-acces', 'ok'));
      await use();
    },
    { auto: true },
  ],
});

export { expect };

/** Pages existantes du site (complétée au fil des tâches). */
export const PAGES = ['/'];
