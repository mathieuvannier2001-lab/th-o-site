// Planning d'exemple : visible sur la maquette pour montrer sa place, jamais sur le site public.
import { test, expect, SLUGS } from './fixtures';
import type { Page } from '@playwright/test';

const PUBLIC = 'http://localhost:4322';
const FICHE = '/logements/appartement-travertin';
/** Mercredi 13 janvier 2027. */
const ouvrir = async (page: Page, chemin = FICHE) => {
  await page.clock.setFixedTime(new Date('2027-01-13T10:00:00Z'));
  await page.goto(chemin);
};

for (const slug of SLUGS) {
  test(`maquette, ${slug} : le calendrier est à sa place, rempli et annoncé comme exemple`, async ({ page }) => {
    await ouvrir(page, `/logements/${slug}`);
    const calendrier = page.locator('#disponibilites');
    await expect(calendrier).toBeVisible();
    await expect(calendrier.locator('.dispo__fictif')).toContainText(/dates fictives/i);
    await expect(calendrier.locator('button[data-occupe]').first()).toBeVisible();
    expect(await calendrier.locator('button[data-jour]:not([aria-disabled="true"])').count()).toBeGreaterThan(5);
    await expect(calendrier.getByText(/Calendrier relevé à/)).toBeHidden();
  });
}

test('un vrai calendrier relié remplace l’exemple', async ({ page }) => {
  await page.route('**/api/disponibilites/*', (route) => route.fulfill({ json: { majLe: '2027-01-13T09:45:00Z', occupe: [{ du: '2027-01-20', au: '2027-01-21' }] } }));
  await ouvrir(page);
  const calendrier = page.locator('#disponibilites');
  await expect(calendrier.locator('button[data-occupe]')).toHaveCount(1);
  await expect(calendrier.locator('.dispo__fictif')).toBeHidden();
  await expect(calendrier.getByText(/Calendrier relevé à/)).toBeVisible();
});

test('dates choisies : rappelées près des boutons, et déjà posées sur Airbnb', async ({ page }) => {
  await page.route('**/api/disponibilites/*', (route) => route.fulfill({ json: { majLe: '2027-01-13T09:45:00Z', occupe: [] } }));
  await ouvrir(page);
  await page.locator('[data-jour="2027-01-19"]').click();
  await page.locator('[data-jour="2027-01-22"]').click();
  const carte = page.locator('#reserver');
  await expect(carte.locator('[data-rappel-dates]')).toHaveText(/19 janvier.*22 janvier.*3\snuits/);
  for (const lien of await page.locator('a[href*="airbnb.fr/rooms/1843575112025179633"]').all()) {
    await expect(lien).toHaveAttribute('href', /check_in=2027-01-19&check_out=2027-01-22/);
  }
  await page.getByRole('button', { name: 'Effacer les dates' }).click();
  await expect(carte.locator('[data-rappel-dates]')).toBeHidden();
  await expect(carte.getByRole('link', { name: 'Réserver sur Airbnb' })).toHaveAttribute('href', 'https://www.airbnb.fr/rooms/1843575112025179633');
});

test('téléphone : la barre du bas mène aux dates', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await ouvrir(page);
  const barre = page.locator('.barre-reservation');
  const dates = barre.getByRole('link', { name: 'Voir les disponibilités' });
  await dates.click();
  await expect(page.locator('#dispo-titre')).toBeInViewport();
  for (const lien of await barre.getByRole('link').all()) {
    const boite = (await lien.boundingBox())!;
    expect(boite.height).toBeGreaterThanOrEqual(44);
    expect(boite.x + boite.width).toBeLessThanOrEqual(360);
  }
});

test('site public : aucune date fictive, aucun lien vers un calendrier absent', async ({ page, request }) => {
  await ouvrir(page, PUBLIC + FICHE);
  await page.waitForLoadState('networkidle');
  await expect(page.locator('#disponibilites')).toBeHidden();
  await expect(page.locator('a[href="#disponibilites"]:visible')).toHaveCount(0);
  expect(await (await request.get(PUBLIC + FICHE)).text()).not.toMatch(/fictif|fictive|data-exemple/i);
});
