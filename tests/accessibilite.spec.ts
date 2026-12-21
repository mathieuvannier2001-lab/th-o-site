import AxeBuilder from '@axe-core/playwright';
import { test, expect, PAGES } from './fixtures';

const NORMES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

for (const chemin of [...PAGES, '/404']) {
  for (const largeur of [390, 1440]) {
    test(`${chemin} à ${largeur} px : aucune violation d’accessibilité sérieuse ou critique`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: largeur === 390 ? 844 : 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(chemin);
      const { violations } = await new AxeBuilder({ page }).withTags(NORMES).analyze();
      const graves = violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${v.id} (${v.impact}) : ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`);
      expect(graves).toEqual([]);
    });
  }
}

test('porte d’accès : aucune violation sérieuse ou critique', async ({ browser }) => {
  const contexte = await browser.newContext();
  const page = await contexte.newPage();
  await page.goto('/');
  await expect(page.locator('.porte')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).withTags(NORMES).analyze();
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  await contexte.close();
});
