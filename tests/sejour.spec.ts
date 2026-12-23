import AxeBuilder from '@axe-core/playwright';
import { test, expect, SLUGS } from './fixtures';
import { livrets } from '../src/data/livrets';

const LANCEMENT = 'http://localhost:4322';

for (const slug of SLUGS) {
  test(`livret ${slug} : l’essentiel du séjour, hors des moteurs`, async ({ page }) => {
    await page.goto(`/sejour/${slug}`);
    const main = page.locator('main');
    await expect(main).toContainText(/16\sh/);
    await expect(main).toContainText(/11\sh/);
    await expect(main.locator('a[href="tel:+33769473801"]').first()).toBeVisible();
    await expect(main.locator('a[href="tel:112"]')).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  });
}

test('livret lisible à 360 px, sans débordement', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(`/sejour/${SLUGS[0]}`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('aucun mot de passe ni code d’entrée dans les livrets', () => {
  expect(JSON.stringify(livrets)).not.toMatch(/mot de passe\s*:|code\s*:|digicode\s*\d|bo[iî]te à clés?\s*:?\s*\d/i);
});

test('site public : un livret n’est servi qu’une fois complété, et jamais annoncé', async ({ request }) => {
  for (const slug of SLUGS) {
    const statut = (await request.get(`${LANCEMENT}/sejour/${slug}`)).status();
    expect(statut).toBe(livrets[slug].pret ? 200 : 404);
  }
  for (const base of ['', LANCEMENT]) {
    expect(await (await request.get(`${base}/sitemap-0.xml`)).text()).not.toContain('/sejour/');
    expect(await (await request.get(`${base}/`)).text()).not.toContain('/sejour/');
  }
});
