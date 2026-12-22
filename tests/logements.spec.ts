import { test, expect, SLUGS } from './fixtures';

/** Informations et annonces envoyées par Théo le 2026-12-21. */
const FICHES: Record<string, { voyageurs: string; airbnb: string; booking: string; equipements: string[] }> = {
  'appartement-travertin': {
    voyageurs: '4 voyageurs',
    airbnb: 'https://www.airbnb.fr/rooms/1843575112025179633',
    booking: 'https://www.booking.com/Share-Ag7hjL',
    equipements: ['Climatisation réversible', 'Télévision connectée', 'Lave-vaisselle', 'Lave-linge'],
  },
  'studio-atelier': {
    voyageurs: '2 voyageurs',
    airbnb: 'https://www.airbnb.fr/rooms/1596893330031603386',
    booking: 'https://www.booking.com/Share-wNXuiz',
    equipements: ['Climatisation réversible', 'Télévision connectée', 'Wifi'],
  },
};

for (const slug of SLUGS) {
  test(`fiche ${slug} : informations de Théo et vrais liens de réservation`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/logements/${slug}`);
    const entete = page.locator('.fiche__entete');
    await expect(entete.locator('h1')).toBeVisible();
    await expect(entete).toContainText('Lunel, centre historique');
    await expect(page.locator('main .provisoire')).toHaveCount(0);
    const reservation = page.locator('#reserver');
    for (const [nom, href] of [['Airbnb', FICHES[slug].airbnb], ['Booking.com', FICHES[slug].booking]]) {
      const lien = reservation.getByRole('link', { name: `Réserver sur ${nom}` });
      await expect(lien).toHaveAttribute('href', href);
      await expect(lien).toHaveAttribute('target', '_blank');
    }
    await expect(page.locator('.fiche__caracteristiques')).toContainText(FICHES[slug].voyageurs);
    for (const equipement of FICHES[slug].equipements) {
      await expect(page.locator('.fiche__equipements').getByText(equipement, { exact: true })).toBeVisible();
    }
    await expect(page.locator('.fiche__infos')).toContainText('16 h');
    await expect(page.locator('.fiche__infos')).toContainText('11 h');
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
