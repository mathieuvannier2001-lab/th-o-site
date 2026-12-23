import { test, expect, GUIDE_CLASSEMENT } from './fixtures';
import { categories, estimer, surfaceMinimale } from '../src/lib/classement';

const categorie = (etoiles: number) => categories.find((c) => c.etoiles === etoiles)!;

test('surface minimale : grille des meublés de tourisme et exemple publié par Atout France', () => {
  expect(categories.map((c) => surfaceMinimale(c, 1, 2))).toEqual([12, 14, 18, 20, 26]);
  expect(surfaceMinimale(categorie(5), 5, 8)).toBe(74); // FAQ Atout France : 5 pièces, 8 personnes
  expect(surfaceMinimale(categorie(3), 2, 6)).toBe(18 + 9 + 2 * 3); // deux voyageurs de plus que deux par pièce
});

test('estimation : catégorie permise, surface manquante et capacité dépassée', () => {
  expect(estimer({ surface: 18, pieces: 1, voyageurs: 2 })).toMatchObject({ etoiles: 3, suivante: { etoiles: 4, surface: 20, manque: 2 } });
  expect(estimer({ surface: 17.9, pieces: 1, voyageurs: 2 }).etoiles).toBe(2);
  expect(estimer({ surface: 11, pieces: 1, voyageurs: 2 })).toMatchObject({ etoiles: 0, suivante: { etoiles: 1, surface: 12, manque: 1 } });
  expect(estimer({ surface: 90, pieces: 2, voyageurs: 4 })).toEqual({ etoiles: 5, suivante: null, tropDeVoyageurs: false });
  expect(estimer({ surface: 60, pieces: 1, voyageurs: 4 }), '5 étoiles : trois voyageurs au plus par pièce').toMatchObject({ etoiles: 4, suivante: null });
  expect(estimer({ surface: 60, pieces: 1, voyageurs: 5 })).toMatchObject({ etoiles: 0, tropDeVoyageurs: true });
});

test('le simulateur répond en direct et reste prudent', async ({ page }) => {
  await page.goto(GUIDE_CLASSEMENT);
  const outil = page.locator('.simulateur');
  const resultat = outil.getByRole('status');
  await outil.getByLabel(/Surface/).fill('28,5');
  await outil.getByLabel(/pièces/).selectOption('2');
  await outil.getByLabel(/voyageurs/).fill('4');
  await expect(resultat).toContainText('jusqu’à 3 étoiles');
  await expect(resultat).toContainText(/4\sétoiles.*30\sm².*1,5\sm²/);
  await expect(outil.locator('.simulateur__arches [data-atteinte]')).toHaveCount(3);
  await outil.getByLabel(/Surface/).fill('40');
  await expect(resultat).toContainText('jusqu’à 5 étoiles');
  await expect(resultat).toContainText(/chambre.*12\sm²/);
  await outil.getByLabel(/voyageurs/).fill('9');
  await expect(resultat).toContainText(/trop de voyageurs/i);
  await outil.getByLabel(/Surface/).fill('');
  await expect(resultat).toContainText(/Indiquez/);
  await expect(outil).toContainText(/Seul l’organisme/);
});

test('sans JavaScript : le tableau des surfaces remplace le simulateur', async ({ browser }) => {
  const contexte = await browser.newContext({ javaScriptEnabled: false, baseURL: 'http://localhost:4322' });
  const page = await contexte.newPage();
  await page.goto(GUIDE_CLASSEMENT);
  await expect(page.locator('.simulateur')).toBeHidden();
  await expect(page.locator('table.surfaces tbody tr')).toHaveCount(5);
  await contexte.close();
});

test('fiscalité : chiffres des revenus 2026, sans promesse, avec sources officielles et date', async ({ page }) => {
  await page.goto(GUIDE_CLASSEMENT);
  const main = page.locator('main');
  await expect(main.locator('table.fiscalite')).toContainText(/83\s600\s€/);
  await expect(main.locator('table.fiscalite')).toContainText(/15\s000\s€/);
  await expect(main).toContainText(/régime réel/);
  await expect(main).toContainText(/comptable/);
  await expect(main).not.toContainText(/garanti|71\s%/i);
  const sources = main.locator('.sources');
  for (const hote of ['economie.gouv.fr', 'atout-france.fr', 'legifrance.gouv.fr', 'adt-herault.fr']) {
    await expect(sources.locator(`a[href*="${hote}"]`).first()).toBeVisible();
  }
  await expect(sources.locator('time')).toHaveAttribute('datetime', '2026-12-23');
});

test('guide relié au reste du site et décrit comme un article', async ({ page }) => {
  for (const chemin of ['/proprietaires', '/services', '/conciergerie-lunel']) {
    await page.goto(chemin);
    await expect(page.locator(`main a[href="${GUIDE_CLASSEMENT}"]`).first(), chemin).toBeVisible();
    await expect(page.locator(`footer a[href="${GUIDE_CLASSEMENT}"]`), chemin).toHaveCount(1);
  }
  await page.goto(GUIDE_CLASSEMENT);
  const blocs = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((b) => JSON.parse(b));
  const article = blocs.find((b) => b['@type'] === 'Article');
  expect(article).toMatchObject({ headline: (await page.locator('h1').textContent())!.replaceAll('\u00a0', ' '), inLanguage: 'fr', dateModified: '2026-12-23' });
  await expect(page.locator('main a[href="/proprietaires#etude"]').first()).toBeVisible();
});

for (const largeur of [360, 768, 1440]) {
  test(`guide lisible à ${largeur} px, sans débordement`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 900 });
    await page.goto(GUIDE_CLASSEMENT);
    await expect(page.locator('.simulateur')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}
