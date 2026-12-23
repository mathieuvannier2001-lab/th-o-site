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

test.describe('carrousel des logements de l’accueil (téléphone)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('les logements défilent à l’horizontale, le suivant dépasse pour inviter à glisser', async ({ page }) => {
    await page.goto('/');
    const selection = page.locator('.selection');
    const style = await selection.evaluate((el) => ({ x: getComputedStyle(el).overflowX, snap: getComputedStyle(el).scrollSnapType }));
    expect(style.x).toBe('auto');
    expect(style.snap).toContain('x');
    const cartes = selection.locator('.carte-logement');
    const [premiere, seconde] = [(await cartes.nth(0).boundingBox())!, (await cartes.nth(1).boundingBox())!];
    expect(Math.abs(premiere.y - seconde.y)).toBeLessThan(2); // côte à côte
    expect(premiere.width).toBeGreaterThan(390 * 0.7);
    expect(premiere.width).toBeLessThan(390 * 0.9);
    expect(seconde.x).toBeLessThan(390); // la suivante dépasse à droite
  });

  test('boutons précédent et suivant, compteur annoncé, bords désactivés', async ({ page }) => {
    await page.goto('/');
    const commandes = page.locator('[data-section="logements"] .selection__commandes');
    await commandes.scrollIntoViewIfNeeded();
    const precedent = commandes.getByRole('button', { name: 'Logement précédent' });
    const suivant = commandes.getByRole('button', { name: 'Logement suivant' });
    const compteur = commandes.locator('[aria-live="polite"]');
    await expect(precedent).toBeDisabled();
    await expect(suivant).toBeEnabled();
    await expect(compteur).toHaveText(/Logement 1 sur 2/);

    await suivant.click();
    await expect(compteur).toHaveText(/Logement 2 sur 2/);
    await expect(suivant).toBeDisabled();
    await expect(suivant, 'au bout, le bouton garde le focus clavier').toBeFocused();
    await expect(precedent).toBeEnabled();
    // Le compteur change avant la fin du défilement doux : attendre que la carte soit entière à l'écran.
    await expect(async () => {
      const seconde = (await page.locator('.selection .carte-logement').nth(1).boundingBox())!;
      expect(seconde.x).toBeGreaterThanOrEqual(0);
      expect(seconde.x + seconde.width).toBeLessThanOrEqual(390);
    }).toPass({ timeout: 3000 });

    await precedent.click();
    await expect(compteur).toHaveText(/Logement 1 sur 2/);
  });

  test('glisser au doigt met aussi le compteur à jour', async ({ page }) => {
    await page.goto('/');
    const selection = page.locator('.selection');
    await selection.scrollIntoViewIfNeeded();
    await selection.evaluate((el) => el.scrollTo({ left: el.scrollWidth, behavior: 'instant' }));
    await expect(page.locator('[data-section="logements"] .selection__commandes [aria-live="polite"]')).toHaveText(/Logement 2 sur 2/);
  });
});

test('ordinateur : les logements se suivent en grandes rangées, sans commandes de carrousel', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await expect(page.locator('[data-section="logements"] .selection__commandes')).toBeHidden();
  const cartes = page.locator('.selection .carte-logement');
  const [a, b] = [(await cartes.nth(0).boundingBox())!, (await cartes.nth(1).boundingBox())!];
  expect(b.y).toBeGreaterThan(a.y + a.height);
  expect(b.x + b.width).toBeLessThanOrEqual(1280);
});
