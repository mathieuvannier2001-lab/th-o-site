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

/** Logements présentés sur le site. */
export const SLUGS = ['appartement-travertin', 'studio-atelier'];

/** Pages locales : une commune, une page. */
export const VILLES = {
  '/conciergerie-montpellier': 'Montpellier',
  '/conciergerie-lunel': 'Lunel',
  '/conciergerie-la-grande-motte': 'La Grande-Motte',
  '/conciergerie-nimes': 'Nîmes',
  '/conciergerie-palavas-les-flots': 'Palavas-les-Flots',
  '/conciergerie-uzes': 'Uzès',
};

/** Guides pratiques pour les propriétaires. */
export const GUIDE_CLASSEMENT = '/classement-meuble-tourisme';
export const GUIDE_COUT = '/tarif-conciergerie-airbnb';

/** Pages existantes du site. */
export const PAGES = [
  '/',
  '/proprietaires',
  '/logements',
  ...SLUGS.map((slug) => `/logements/${slug}`),
  '/services',
  '/a-propos',
  '/contact',
  ...Object.keys(VILLES),
  GUIDE_CLASSEMENT,
  GUIDE_COUT,
  '/mentions-legales',
  '/confidentialite',
  '/cookies',
  '/merci',
];
