// Points relevés à l'audit du 24 décembre 2026.
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

const parcourir = async (page: Page) => {
  const hauteur = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < hauteur; y += 700) { await page.evaluate((v) => scrollTo(0, v), y); await page.waitForTimeout(60); }
};

/** Agrandissement de chaque photo au-delà de la taille demandée dans « sizes » (1 = juste). */
const agrandissements = (page: Page) => page.locator('main img').evaluateAll((imgs) =>
  (imgs as HTMLImageElement[]).filter((i) => i.checkVisibility() && i.naturalWidth && i.offsetWidth > 60).map((i) => ({
    nom: i.currentSrc.split('/').pop()!.split('.')[0],
    facteur: Math.max(i.offsetWidth / i.naturalWidth, i.offsetHeight / i.naturalHeight),
  })).filter((i) => i.facteur > 1.25).map((i) => `${i.nom} ×${i.facteur.toFixed(2)}`));

for (const [chemin, largeur] of [['/', 390], ['/logements', 1440], ['/services', 390], ['/services', 1440], ['/a-propos', 390], ['/proprietaires', 1440]] as const) {
  test(`photos nettes sur ${chemin} à ${largeur} px`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 860 });
    await page.goto(chemin);
    await parcourir(page);
    expect(await agrandissements(page)).toEqual([]);
  });
}

test('contact : ni l’e-mail ni l’adresse ne se coupent au milieu d’un mot', async ({ page }) => {
  for (const largeur of [360, 390]) {
    await page.setViewportSize({ width: largeur, height: 800 });
    await page.goto('/contact');
    const lignes = (nom: string) => page.locator('.coordonnees').getByRole('link', { name: nom }).evaluate((a) => {
      const r = document.createRange();
      const textes = new Map<number, string>();
      const lire = (n: Node) => {
        if (n.nodeType === Node.TEXT_NODE) for (let i = 0; i < n.textContent!.length; i++) {
          r.setStart(n, i); r.setEnd(n, i + 1);
          const y = Math.round(r.getBoundingClientRect().top);
          textes.set(y, (textes.get(y) ?? '') + n.textContent![i]);
        } else n.childNodes.forEach(lire);
      };
      lire(a);
      return [...textes.values()].map((t) => t.trim()).filter(Boolean);
    });
    for (const ligne of await lignes('conciergeriesudsignature@gmail.com')) {
      expect(['conciergeriesudsignature@gmail.com', 'conciergeriesudsignature', '@gmail.com']).toContain(ligne);
    }
    expect((await lignes('47 cours Gabriel Péri, 34400 Lunel')).at(-1)).toMatch(/34400\sLunel$/);
  }
});

test('contact et à propos : l’ouverture montre une vraie photo', async ({ page }) => {
  for (const chemin of ['/contact', '/a-propos']) {
    await page.goto(chemin);
    await expect(page.locator('#ouverture img'), chemin).toBeVisible();
  }
});

test('propriétaires : les huit prises en charge, réunies en trois temps illustrés', async ({ page }) => {
  await page.goto('/proprietaires');
  const temps = page.locator('.temps');
  await expect(temps).toHaveCount(3);
  await expect(temps.locator('img')).toHaveCount(3);
  for (const titre of ['Un logement valorisé', 'Des réservations suivies', 'Une tarification dynamique', 'Des démarches accompagnées']) {
    await expect(temps.getByText(titre, { exact: true })).toBeVisible();
  }
});

test('téléphone : équipements sur deux colonnes, et pas de grand vide noir avant le pied de page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/logements/appartement-travertin');
  const colonnes = await page.locator('.fiche__equipements').evaluate((ul) => getComputedStyle(ul).gridTemplateColumns.split(' ').length);
  expect(colonnes).toBe(2);
  await page.goto('/');
  const vide = await page.evaluate(() => {
    const bas = document.querySelector('.appel__actions')!.getBoundingClientRect().bottom;
    return document.querySelector('.site-footer__marque img')!.getBoundingClientRect().top - bas;
  });
  expect(vide).toBeLessThan(120);
});

test('guides : les notes gardent une longueur de ligne lisible', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const chemin of ['/conciergerie-montpellier', '/classement-meuble-tourisme']) {
    await page.goto(chemin);
    const longues = await page.locator('main p, main li').evaluateAll((els) =>
      els.filter((el) => el.checkVisibility() && (el.textContent ?? '').length > 160 && el.getBoundingClientRect().width / (parseFloat(getComputedStyle(el).fontSize) * 0.48) > 92)
        .map((el) => el.textContent!.trim().slice(0, 50)));
    expect(longues, chemin).toEqual([]);
  }
});
