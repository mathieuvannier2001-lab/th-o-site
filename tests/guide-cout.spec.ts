import { test, expect, GUIDE_COUT } from './fixtures';
import { calculer, comparer } from '../src/lib/cout-conciergerie';

test('calcul : base et TVA changent le prix d’une même commission', () => {
  const base = { loyers: 1000, taux: 20, plateforme: 18.6 };
  expect(calculer({ ...base, base: 'brut', tva: 'comprise' })).toEqual({ plateforme: 186, conciergerie: 200, reste: 614, part: 20 });
  expect(calculer({ ...base, base: 'brut', tva: 'en-plus' })).toEqual({ plateforme: 186, conciergerie: 240, reste: 574, part: 24 });
  expect(calculer({ ...base, base: 'net', tva: 'comprise' })).toEqual({ plateforme: 186, conciergerie: 162.8, reste: 651.2, part: 16.3 });
  expect(calculer({ ...base, base: 'net', tva: 'en-plus' })).toEqual({ plateforme: 186, conciergerie: 195.36, reste: 618.64, part: 19.5 });
});

test('comparaison : les quatre lectures d’un même taux, de la moins chère à la plus chère', () => {
  expect(comparer({ loyers: 1000, taux: 20, plateforme: 18.6 }).map((c) => c.conciergerie)).toEqual([162.8, 195.36, 200, 240]);
});

test('le calculateur répond en direct et refuse les valeurs impossibles', async ({ page }) => {
  await page.goto(GUIDE_COUT);
  const outil = page.locator('.calcul');
  const resultat = outil.getByRole('status');
  await outil.getByLabel(/Loyers/).fill('1500');
  await outil.getByLabel(/Commission/).fill('20');
  await outil.getByLabel(/Frais de la plateforme/).fill('18,6');
  await outil.getByLabel(/payé par le voyageur/).check();
  await outil.getByLabel(/TVA comprise/).check();
  await expect(resultat).toContainText(/921\s€/);
  await expect(resultat).toContainText(/300\s€/);
  await expect(resultat).toContainText(/279\s€/);
  await outil.getByLabel(/TVA en plus/).check();
  await expect(resultat).toContainText(/360\s€/);
  await outil.getByLabel(/Commission/).fill('250');
  await expect(resultat).toContainText(/Vérifiez/);
  await outil.getByLabel(/Commission/).fill('20');
  await outil.getByLabel(/Loyers/).fill('');
  await expect(resultat).toContainText(/Indiquez/);
  await expect(outil).toContainText(/pas notre tarif/);
});

test('sans JavaScript : le tableau comparatif remplace le calculateur', async ({ browser }) => {
  const contexte = await browser.newContext({ javaScriptEnabled: false, baseURL: 'http://localhost:4322' });
  const page = await contexte.newPage();
  await page.goto(GUIDE_COUT);
  await expect(page.locator('.calcul')).toBeHidden();
  await expect(page.locator('table.lectures tbody tr')).toHaveCount(4);
  await contexte.close();
});

test('prix du marché datés et sourcés, sans tarif attribué à Sud Signature ni promesse', async ({ page }) => {
  await page.goto(GUIDE_COUT);
  const main = page.locator('main');
  await expect(main).toContainText(/15\sà\s30\s%/);
  await expect(main).not.toContainText(/garanti|meilleur prix|moins cher que/i);
  const sources = main.locator('.sources');
  for (const hote of ['airbnb.com', 'booking.com', 'lodgify.com', 'impots.gouv.fr']) {
    await expect(sources.locator(`a[href*="${hote}"]`).first()).toBeVisible();
  }
  await expect(sources.locator('time')).toHaveAttribute('datetime', '2026-12-23');
});

test('guide relié au reste du site et décrit comme un article', async ({ page }) => {
  for (const chemin of ['/proprietaires', '/services', '/conciergerie-lunel', '/classement-meuble-tourisme']) {
    await page.goto(chemin);
    await expect(page.locator(`main a[href="${GUIDE_COUT}"]`).first(), chemin).toBeVisible();
    await expect(page.locator(`footer a[href="${GUIDE_COUT}"]`), chemin).toHaveCount(1);
  }
  await page.goto(GUIDE_COUT);
  const blocs = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((b) => JSON.parse(b));
  expect(blocs.find((b) => b['@type'] === 'Article')).toMatchObject({ inLanguage: 'fr', dateModified: '2026-12-23' });
  await expect(page.locator('main a[href="/proprietaires#etude"]').first()).toBeVisible();
});

for (const largeur of [360, 768, 1440]) {
  test(`guide du coût lisible à ${largeur} px, sans débordement`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 900 });
    await page.goto(GUIDE_COUT);
    await expect(page.locator('.calcul')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}
