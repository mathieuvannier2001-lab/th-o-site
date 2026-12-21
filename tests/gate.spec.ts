import { test, expect } from '@playwright/test';
import { CODE_ACCES } from './fixtures';

// Porte d'accès de la maquette (protection légère côté navigateur).
test('sans code, la porte d’accès masque le site', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Maquette privée' })).toBeVisible();
  await expect(page.locator('header.site-header')).toBeHidden();
});

test('un code erroné affiche un message d’erreur', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Code d’accès').fill('MAUVAIS');
  await page.getByRole('button', { name: 'Entrer' }).click();
  await expect(page.getByText('Ce code ne correspond pas')).toBeVisible();
  await expect(page.locator('header.site-header')).toBeHidden();
});

test('le bon code ouvre le site et reste mémorisé', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Code d’accès').fill(CODE_ACCES.toLowerCase());
  await page.getByRole('button', { name: 'Entrer' }).click();
  await expect(page.locator('header.site-header')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Maquette privée' })).toBeHidden();
});

test('un lien avec ?acces= déverrouille et nettoie l’adresse', async ({ page }) => {
  await page.goto(`/?acces=${CODE_ACCES}`);
  await expect(page.locator('header.site-header')).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test('la porte d’accès tient dans un écran de 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  const carte = await page.locator('.porte__carte').boundingBox();
  expect(carte!.x).toBeGreaterThanOrEqual(0);
  expect(carte!.x + carte!.width).toBeLessThanOrEqual(320);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('un lien profond avec ?acces= ouvre la fiche demandée et nettoie l’adresse', async ({ page }) => {
  await page.goto(`/logements/appartement-travertin?acces=${CODE_ACCES}`);
  await expect(page.locator('.fiche__entete h1')).toBeVisible();
  await expect(page).toHaveURL(/\/logements\/appartement-travertin$/);
});

test('un lien avec un code erroné affiche la porte et un message d’erreur', async ({ page }) => {
  await page.goto('/logements/appartement-travertin?acces=FAUX');
  await expect(page.getByRole('heading', { name: 'Maquette privée' })).toBeVisible();
  await expect(page.getByText('Ce code ne correspond pas')).toBeVisible();
  await expect(page).toHaveURL(/\/logements\/appartement-travertin$/);
});
