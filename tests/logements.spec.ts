import { test, expect, SLUGS } from './fixtures';

for (const slug of SLUGS) {
  test(`fiche ${slug} : nom provisoire, caractéristiques et boutons de réservation`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/logements/${slug}`);
    const entete = page.locator('.fiche__entete');
    await expect(entete.locator('h1')).toBeVisible();
    await expect(entete.locator('.provisoire').first()).toBeVisible();
    const reservation = page.locator('#reserver');
    await expect(reservation.getByRole('link', { name: 'Réserver sur Airbnb' })).toBeVisible();
    await expect(reservation.getByRole('link', { name: 'Réserver sur Booking.com' })).toBeVisible();
    await expect(page.locator('.fiche__caracteristiques')).toContainText('voyageurs');
    await expect(page.locator('.barre-reservation')).toBeHidden();
  });

  test(`fiche ${slug} : galerie avec textes alternatifs et visionneuse au clavier`, async ({ page }) => {
    await page.goto(`/logements/${slug}`);
    const images = page.locator('.galerie img');
    expect(await images.count()).toBeGreaterThanOrEqual(5);
    for (const alt of await images.evaluateAll((els) => els.map((img) => img.getAttribute('alt') ?? ''))) {
      expect(alt.trim().length).toBeGreaterThan(8);
    }
    await page.locator('.galerie button').first().click();
    const visionneuse = page.getByRole('dialog', { name: /Photos/ });
    await expect(visionneuse).toBeVisible();
    await expect(visionneuse.locator('.visionneuse__compteur')).toHaveText(/^1 \/ \d+$/);
    await page.keyboard.press('ArrowRight');
    await expect(visionneuse.locator('.visionneuse__compteur')).toHaveText(/^2 \/ \d+$/);
    await page.keyboard.press('Escape');
    await expect(visionneuse).toBeHidden();
  });

  test(`fiche ${slug} : barre de réservation fixe sur mobile`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/logements/${slug}`);
    const barre = page.locator('.barre-reservation');
    await expect(barre).toBeVisible();
    await expect(barre.getByRole('link', { name: 'Réserver sur Airbnb' })).toBeVisible();
    await expect(barre.getByRole('link', { name: 'Réserver sur Booking.com' })).toBeVisible();
    const boite = await barre.boundingBox();
    expect(boite!.y + boite!.height).toBeGreaterThanOrEqual(843);
  });
}
