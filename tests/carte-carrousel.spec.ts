import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';

// Carte de la côte qui se dessine, liée à la liste des communes ; carrousel des logements de l'accueil.

const etatDuTrait = (page: Page, carte: string) =>
  page.locator(`${carte} .carte__trait`).first().evaluate((el) => getComputedStyle(el).strokeDashoffset);

test.describe('carte de la côte', () => {
  test('elle se dessine quand elle arrive à l’écran : trait de côte, puis les communes', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/contact');
    const carte = page.locator('.carte').first();
    await expect(carte).toHaveAttribute('data-revele', 'carte');
    await page.waitForTimeout(600);
    await expect(carte).not.toHaveClass(/est-revele/);
    expect(await etatDuTrait(page, '.carte')).not.toMatch(/^0(px)?$/);
    expect(await page.locator('.carte__commune').first().evaluate((el) => getComputedStyle(el).opacity)).toBe('0');

    await carte.scrollIntoViewIfNeeded();
    await expect(carte).toHaveClass(/est-revele/);
    await page.waitForTimeout(3000);
    expect(await etatDuTrait(page, '.carte')).toMatch(/^0(px)?$/);
    const opacites = await page.locator('.carte__commune').evaluateAll((els) => els.map((el) => getComputedStyle(el).opacity));
    expect(opacites).toHaveLength(11);
    expect(opacites.every((o) => o === '1')).toBe(true);
  });

  test('mouvement réduit : la carte est entière d’emblée', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/contact');
    expect(await etatDuTrait(page, '.carte')).toMatch(/^0(px)?$/);
    const opacites = await page.locator('.carte__commune').evaluateAll((els) => els.map((el) => getComputedStyle(el).opacity));
    expect(opacites.every((o) => o === '1')).toBe(true);
  });

  test('survoler une commune de la liste l’éclaire sur la carte, et inversement ; le focus aussi', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/contact');
    const section = page.locator('section[aria-labelledby="secteur-titre"]');
    await section.scrollIntoViewIfNeeded();
    await page.waitForTimeout(3000);

    const surCarte = (nom: string) => section.locator(`.carte [data-commune="${nom}"]`);
    const dansListe = (nom: string) => section.locator(`.secteurs [data-commune="${nom}"]`);

    await dansListe('Palavas-les-Flots').hover();
    await expect(surCarte('Palavas-les-Flots')).toHaveAttribute('data-actif', '');
    await expect(surCarte('Lunel')).not.toHaveAttribute('data-actif');
    await page.waitForTimeout(400);
    const halo = await surCarte('Palavas-les-Flots').locator('.carte__halo').evaluate((el) => getComputedStyle(el).transform);
    expect(halo).not.toBe('none');

    await surCarte('Lunel').locator('.carte__point').hover({ force: true });
    await expect(dansListe('Lunel')).toHaveAttribute('data-actif', '');
    await expect(surCarte('Palavas-les-Flots')).not.toHaveAttribute('data-actif');

    await page.mouse.move(5, 5);
    await expect(section.locator('[data-actif]')).toHaveCount(0);

    await dansListe('Montpellier').getByRole('link').focus();
    await expect(surCarte('Montpellier')).toHaveAttribute('data-actif', '');
  });
});

test('accueil : la liste des communes éclaire aussi la carte', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const zone = page.locator('[data-section="zone"]');
  await zone.scrollIntoViewIfNeeded();
  await zone.locator('.secteurs [data-commune="Lunel"]').hover();
  await expect(zone.locator('.carte [data-commune="Lunel"]')).toHaveAttribute('data-actif', '');
});

test('ordinateur : les logements se suivent en grandes rangées', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const cartes = page.locator('.selection .carte-logement');
  const [a, b] = [(await cartes.nth(0).boundingBox())!, (await cartes.nth(1).boundingBox())!];
  expect(b.y).toBeGreaterThan(a.y + a.height);
  expect(b.x + b.width).toBeLessThanOrEqual(1280);
});
