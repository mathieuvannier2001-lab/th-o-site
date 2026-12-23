import { test, expect, VILLES } from './fixtures';

const net = (texte: string) => texte.replace(/\s+/g, ' ').trim();

test('chaque ville a son propre contenu : aucun repère, aucune question, aucune réponse en double', async ({ page }) => {
  const vus = new Map<string, string>();
  for (const chemin of Object.keys(VILLES)) {
    await page.goto(chemin);
    const textes = [
      ...(await page.locator('.reperes dd').allTextContents()),
      ...(await page.locator('main details').allTextContents()),
      ...(await page.locator('main .lead').allTextContents()),
    ].map(net).filter((t) => t.length > 40);
    expect(textes.length, chemin).toBeGreaterThanOrEqual(8);
    for (const texte of textes) {
      expect(vus.get(texte), `${chemin} : « ${texte.slice(0, 60)} » déjà écrit`).toBeUndefined();
      vus.set(texte, chemin);
    }
  }
});

test('chaque page de ville est reliée depuis le pied de page', async ({ page }) => {
  await page.goto('/');
  for (const chemin of Object.keys(VILLES)) await expect(page.locator(`footer a[href="${chemin}"]`)).toHaveCount(1);
});

test('Montpellier : règles des résidences principale et secondaire, datées et sourcées', async ({ page }) => {
  await page.goto('/conciergerie-montpellier');
  const regles = page.locator('section[aria-labelledby="regles-titre"]');
  const principale = regles.locator('article').filter({ hasText: 'Résidence principale' });
  const secondaire = regles.locator('article').filter({ hasText: 'Résidence secondaire' });
  await expect(principale).toContainText(/90\sjours/);
  await expect(secondaire).toContainText(/autorisation/);
  await expect(secondaire).toContainText(/770/);
  await expect(secondaire).toContainText(/4\sans/);
  await expect(regles).toContainText(/décembre 2026/);
  expect(await regles.locator('a[href*="montpellier.fr"]').count()).toBeGreaterThanOrEqual(2);
  await expect(page.locator('main')).not.toContainText(/120\sjours par an\./);
});

test('Palavas et Uzès : repères locaux et démarches', async ({ page }) => {
  await page.goto('/conciergerie-palavas-les-flots');
  await expect(page.locator('main')).toContainText('Rive gauche');
  await expect(page.locator('main')).toContainText(/Insee, recensement 2023/);
  await page.goto('/conciergerie-uzes');
  await expect(page.locator('main')).toContainText('place aux Herbes');
  await expect(page.locator('main')).toContainText(/Insee, recensement 2023/);
});
