// Espace propriétaire d'exemple : sur la maquette seulement, données fictives.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { test, expect, PAGES } from './fixtures';

const PUBLIC = 'http://localhost:4322';
const ESPACE = '/proprietaires/mon-espace';
/** Mercredi 13 janvier 2027 : la semaine commence le lundi 11. */
const ouvrir = async (page: Page, chemin = ESPACE) => {
  await page.clock.setFixedTime(new Date('2027-01-13T10:00:00Z'));
  await page.goto(chemin);
};
const panneau = (page: Page) => page.locator('[data-panneau]:visible');

test('un propriétaire voit d’un coup d’œil où en est son logement', async ({ page }) => {
  await ouvrir(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Bonjour');
  await expect(page.locator('[data-situation]:visible')).toContainText(/chez vous jusqu’au jeudi 14 janvier/);
  const vue = panneau(page);
  await expect(vue).toHaveCount(1);
  for (const titre of ['Votre planning', 'À venir', 'Nuits et versements', 'Dans votre logement', 'Vos documents']) {
    await expect(vue.getByRole('heading', { name: titre })).toBeVisible();
  }
  await expect(vue.locator('[data-a-venir] li').first()).toContainText(/jeudi 14 janvier.*Départ/s);
  await expect(page.locator('main')).toContainText(/données fictives/i);
  await expect(page.locator('main')).toContainText(/versent directement|versés directement/);
});

test('changer de logement change tout le tableau de bord', async ({ page }) => {
  await ouvrir(page);
  await expect(panneau(page)).toHaveAttribute('data-panneau', 'appartement-travertin');
  await page.getByRole('radio', { name: 'Studio Atelier' }).check({ force: true });
  await expect(panneau(page)).toHaveAttribute('data-panneau', 'studio-atelier');
  await expect(panneau(page).getByText(/Rien n’attend votre accord/)).toBeVisible();
});

test('planning : une nuit de voyageurs s’explique, une date libre se réserve pour soi et bloque la fiche', async ({ page }) => {
  await ouvrir(page);
  const vue = panneau(page);
  const statut = vue.locator('.cal [role="status"]');
  await vue.locator('[data-jour="2027-01-13"]').click();
  await expect(statut).toContainText(/12 janvier.*14 janvier.*(Airbnb|Booking)/);

  await vue.locator('[data-jour="2027-01-18"]').click();
  await vue.locator('[data-jour="2027-01-20"]').click();
  await vue.getByRole('button', { name: 'Me garder ces dates' }).click();
  await expect(vue.locator('[data-mes-dates]')).toContainText(/18 janvier.*20 janvier/);
  await expect(vue.locator('[data-jour="2027-01-18"]')).toHaveAttribute('aria-label', /vos dates/);
  await expect(statut).toContainText(/Exemple.*rien n’est envoyé/);

  await page.goto('/logements/appartement-travertin');
  await expect(page.locator('#disponibilites [data-jour="2027-01-18"]')).toHaveAttribute('aria-label', /occupé/);

  await page.goto(ESPACE);
  await panneau(page).getByRole('button', { name: /Libérer/ }).click();
  await expect(panneau(page).locator('[data-jour="2027-01-18"]')).toHaveAttribute('aria-label', /libre/);
});

test('planning : la date de départ choisie reste lisible, même le jour où des voyageurs arrivent', async ({ page }) => {
  await page.goto('/proprietaires/mon-espace');
  const cal = page.locator('[data-panneau]:visible .cal');
  // Une arrivée de voyageurs précédée de deux nuits libres : on se garde les dates jusqu'à ce jour-là.
  const [debut, fin] = await cal.evaluate((el) => {
    const jours = [...el.querySelectorAll<HTMLElement>('[data-jour]')];
    const libre = (b?: HTMLElement) => b && b.getAttribute('aria-disabled') !== 'true' && !b.closest('td')!.dataset.soir;
    const i = jours.findIndex((b, n) => b.closest('td')!.dataset.soir && !b.closest('td')!.dataset.matin && libre(jours[n - 1]) && libre(jours[n - 2]));
    return [jours[i - 2].dataset.jour, jours[i].dataset.jour];
  });
  await cal.locator(`[data-jour="${debut}"]`).click();
  await cal.locator(`[data-jour="${fin}"]`).click();
  const bouton = cal.locator(`[data-jour="${fin}"]`);
  await expect(bouton).toHaveAttribute('aria-pressed', 'true');
  const { texte, fond } = await bouton.evaluate((b) => ({ texte: getComputedStyle(b).color, fond: getComputedStyle(b).backgroundColor }));
  expect(texte).not.toBe(fond);
});

test('arcade des mois : chaque arche se remplit et donne son détail', async ({ page }) => {
  await ouvrir(page);
  const arches = panneau(page).locator('.arcade-mois button');
  await expect(arches).toHaveCount(6);
  const detail = panneau(page).locator('.arcade-mois [role="status"]');
  // Le dernier mois terminé s'ouvre d'abord : c'est celui dont on connaît les montants.
  await expect(arches.nth(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(detail).toContainText(/Décembre.*sur 31/);
  await arches.nth(1).click();
  await expect(arches.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(detail).toContainText(/Novembre.*nuits.*sur 30.*séjours/);
});

test('montants versés : par plateforme et au total pour un mois terminé, jamais pour un mois en cours', async ({ page }) => {
  await ouvrir(page);
  const arcade = panneau(page).locator('.arcade-mois');
  const montants = arcade.locator('dl');
  const lire = async (nom: string) => Number((await montants.locator('div', { hasText: nom }).locator('dd').innerText()).replace(/[^0-9]/g, ''));
  for (const mois of [0, 1, 2]) {
    await arcade.getByRole('button').nth(mois).click();
    await expect(montants).toBeVisible();
    expect(await lire('Airbnb')).toBeGreaterThan(0);
    expect(await lire('Airbnb') + await lire('Booking.com')).toBe(await lire('Total'));
  }
  const hauteur = (await arcade.boundingBox())!.height;
  for (const mois of [3, 4]) {
    await arcade.getByRole('button').nth(mois).click();
    await expect(montants).toBeHidden();
    await expect(arcade.getByText(/une fois le mois terminé/)).toBeVisible();
  }
  expect((await arcade.boundingBox())!.height, 'rien ne saute en changeant de mois').toBe(hauteur);
  await expect(panneau(page).getByText('Montants fictifs')).toBeVisible();
});

test('l’exemple ne promet que ce que les calendriers transmettent : pas de nombre de voyageurs', async ({ page }) => {
  await ouvrir(page);
  await panneau(page).locator('[data-jour="2027-01-13"]').click();
  expect(await page.locator('main').innerText()).not.toMatch(/\d+\s+voyageurs?/);
  await expect(page.locator('main')).toContainText(/Airbnb et Booking\.com.*sans mot de passe/s);
  await expect(page.locator('main')).not.toContainText(/Quel logiciel/);
});

test('accord à donner : la réponse se voit et se reprend', async ({ page }) => {
  await ouvrir(page);
  const accord = panneau(page).locator('.accord');
  await accord.getByRole('button', { name: 'Donner mon accord' }).click();
  await expect(accord.getByRole('status')).toContainText(/Accord donné/);
  await accord.getByRole('button', { name: 'Annuler' }).click();
  await expect(accord.getByRole('button', { name: 'Donner mon accord' })).toBeFocused();
});

for (const largeur of [320, 390, 820, 1440]) {
  test(`espace à ${largeur} px : accessible, sans débordement, cibles assez grandes`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ouvrir(page);
    await expect(panneau(page).locator('table').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const petites = await page.locator('main button:visible, main .bouton:visible').evaluateAll((els) =>
      els.filter((el) => { const r = el.getBoundingClientRect(); return r.height < 43.5 || r.width < 34; }).map((el) => el.outerHTML.slice(0, 90)));
    expect(petites).toEqual([]);
    const { violations } = await new AxeBuilder({ page }).include('main').analyze();
    expect(violations.map((v) => `${v.id} ${v.nodes[0].target}`)).toEqual([]);
  });
}

test('la page Propriétaires et le pied de page y mènent, sur la maquette', async ({ page }) => {
  await ouvrir(page, '/proprietaires');
  await expect(page.locator('main').getByRole('link', { name: 'Visiter l’espace propriétaire' })).toHaveAttribute('href', ESPACE);
  await expect(page.locator('.apercu-espace')).toContainText(/fictives/);
  await expect(page.locator('footer').getByRole('link', { name: 'Espace propriétaire' })).toHaveAttribute('href', ESPACE);
  await expect(page.locator('.apercu-espace .arcade-mois button')).toHaveCount(6);
});

test('hors des moteurs, et absent du site public', async ({ request }) => {
  expect(await (await request.get(ESPACE)).text()).toMatch(/<meta name="robots" content="noindex/);
  expect(await (await request.get('/sitemap-0.xml')).text()).not.toContain('mon-espace');
  expect((await request.get(PUBLIC + ESPACE)).status()).toBe(404);
  for (const chemin of PAGES) expect(await (await request.get(PUBLIC + chemin)).text(), chemin).not.toMatch(/mon-espace|fictif|fictive/i);
});

test('site public : aucun fichier ne contient les données d’exemple', () => {
  const fichiers = readdirSync('dist-lancement', { recursive: true, encoding: 'utf8' }).filter((f) => /\.(html|js|json|xml)$/.test(f));
  expect(fichiers.length).toBeGreaterThan(20);
  const suspects = fichiers.filter((f) => /Camille|bouilloire|données fictives|dates fictives/i.test(readFileSync(join('dist-lancement', f), 'utf8')));
  expect(suspects).toEqual([]);
});
