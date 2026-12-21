import { test, expect, PAGES } from './fixtures';

for (const path of PAGES) {
  for (const width of [320, 1440]) {
    test(`${path} à ${width}px : les deux CTA d'en-tête sont visibles et bien liés`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      const header = page.locator('header.site-header');
      const confier = header.getByRole('link', { name: 'Confier mon logement', exact: true });
      const reserver = header.getByRole('link', { name: 'Réserver', exact: true });
      await expect(confier).toBeVisible();
      await expect(reserver).toBeVisible();
      await expect(confier).toHaveAttribute('href', '/proprietaires#etude');
      await expect(reserver).toHaveAttribute('href', '/logements');
    });

    test(`${path} à ${width}px : aucun débordement horizontal`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test(`${path} : un seul h1, bandeau maquette, pied de page complet`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('h1')).toHaveCount(1);
    const bandeau = page.locator('.bandeau-maquette');
    await expect(bandeau).toBeVisible();
    await expect(bandeau).toContainText('Maquette de travail');
    const footer = page.locator('footer.site-footer');
    for (const name of ['Mentions légales', 'Confidentialité', 'Cookies']) {
      await expect(footer.getByRole('link', { name })).toBeVisible();
    }
    await expect(footer.getByRole('link', { name: 'Instagram @sudsignature' })).toHaveAttribute('href', 'https://www.instagram.com/sudsignature/');
    await expect(page.getByRole('link', { name: 'Écrire sur WhatsApp' })).toBeVisible();
  });
}

test('le logo ramène à l’accueil', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('header.site-header').getByRole('link', { name: /Sud Signature/ }).first()).toHaveAttribute('href', '/');
});

test('menu mobile : ouverture, aria-expanded et fermeture par Échap', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const bouton = page.getByRole('button', { name: 'Menu' });
  await expect(bouton).toHaveAttribute('aria-expanded', 'false');
  await bouton.click();
  await expect(bouton).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Nos services' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(bouton).toHaveAttribute('aria-expanded', 'false');
});

test('les icônes gardent leurs formes (rectangle de l’icône e-mail)', async ({ page }) => {
  await page.goto('/');
  const rect = page.locator('footer.site-footer a[href^="mailto:"] svg rect');
  await expect(rect).toHaveAttribute('width', '20');
  await expect(rect).toHaveAttribute('height', '16');
});
