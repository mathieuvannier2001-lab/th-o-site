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
  for (const titre of ['Votre planning', 'À venir', 'Votre tableau de bord', 'Dans votre logement', 'Vos documents']) {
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

/** Le tableau de bord, dans l'espace comme sur la page Propriétaires. */
const tableau = (page: Page) => page.locator('.tableau:visible');
const nombre = (texte: string) => Number(texte.replace(/[^0-9]/g, ''));
const carte = (page: Page, nom: string) => tableau(page).getByRole('group', { name: 'Ce que montre le graphique' }).getByRole('button', { name: new RegExp(`^${nom}`) });
const arches = (page: Page) => tableau(page).getByRole('group', { name: 'Choisir un mois' }).getByRole('button');

for (const chemin of [ESPACE, '/proprietaires']) {
  test(`tableau de bord sur ${chemin} : revenus, dépenses, ménages et temps du dernier mois terminé, et le compte est juste`, async ({ page }) => {
    await ouvrir(page, chemin);
    const t = tableau(page);
    await expect(t).toContainText(/Décembre.*nuits réservées sur 31, en \d+\sséjours/);
    const versements = nombre(await carte(page, 'Revenus').locator('[data-valeur]').innerText());
    const depenses = nombre(await carte(page, 'Dépenses').locator('[data-valeur]').innerText());
    expect(depenses).toBeGreaterThan(0);
    expect(nombre(await t.locator('[data-reste]').innerText())).toBe(versements - depenses);
    await expect(carte(page, 'Ménages')).toContainText(/\d/);
    await expect(carte(page, 'Temps passé')).toContainText(/\d+\sh/);
    await expect(t).toContainText(/ni nos tarifs, ni une promesse de revenus/);
  });
}

test('tableau de bord : choisir un mois change tous les chiffres, comparés au mois d’avant', async ({ page }) => {
  await ouvrir(page);
  await expect(arches(page)).toHaveCount(6);
  await expect(arches(page).nth(5)).toHaveAttribute('aria-pressed', 'true');
  const avant = await carte(page, 'Revenus').innerText();
  await arches(page).nth(4).click();
  await expect(arches(page).nth(4)).toHaveAttribute('aria-pressed', 'true');
  await expect(tableau(page)).toContainText(/Novembre.*nuits réservées sur 30/);
  await expect(carte(page, 'Revenus')).toContainText(/€ de (plus|moins) qu’en octobre/);
  expect(await carte(page, 'Revenus').innerText()).not.toBe(avant);
  await expect(tableau(page).getByRole('status')).toHaveText(/^Novembre, revenus\s:.*€.*octobre\.$/);
  // Les chiffres qui défilent s'arrêtent sur la bonne valeur, celle écrite sous l'arche.
  const ecrit = nombre(await arches(page).nth(4).locator('[data-court]').innerText());
  await expect.poll(async () => nombre(await carte(page, 'Revenus').locator('[data-valeur]').innerText())).toBe(ecrit);
});

test('tableau de bord : chaque carte change le graphique, et son détail fait le total', async ({ page }) => {
  await ouvrir(page);
  const t = tableau(page);
  for (const [nom, legende, parts] of [
    ['Dépenses', 'Dépenses, en euros', ['Conciergerie', 'Ménage et linge', 'Entretien']],
    ['Ménages', 'Ménages', ['Après un départ', 'Grand ménage']],
    ['Temps passé', 'Temps passé, en heures', ['Ménage et linge', 'Accueil et messages', 'Entretien']],
    ['Revenus', 'Revenus, en euros', ['Airbnb', 'Booking.com']],
  ] as [string, string, string[]][]) {
    await carte(page, nom).click();
    await expect(carte(page, nom)).toHaveAttribute('aria-pressed', 'true');
    await expect(t.getByRole('group', { name: 'Ce que montre le graphique' }).locator('[aria-pressed="true"]')).toHaveCount(1);
    await expect(t.locator('[data-legende-graphe]')).toHaveText(legende);
    const lignes = t.locator('[data-parts] li:visible');
    await expect(lignes).toHaveCount(parts.length);
    for (const [i, part] of parts.entries()) await expect(lignes.nth(i)).toContainText(part);
  }
  const lignes = t.locator('[data-parts] li:visible [data-part-valeur]');
  const somme = async () => (await lignes.allInnerTexts()).map(nombre).reduce((a, b) => a + b, 0);
  await expect.poll(somme).toBe(nombre(await arches(page).nth(5).locator('[data-court]').innerText()));
});

test('tableau de bord : les arches montent et descendent en douceur ; en mouvement réduit, d’un coup', async ({ page }) => {
  await ouvrir(page);
  const niveau = arches(page).nth(2).locator('[data-niveau]');
  await tableau(page).scrollIntoViewIfNeeded();
  await arches(page).nth(5).scrollIntoViewIfNeeded();
  await expect.poll(() => niveau.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).d)).toBeGreaterThan(0.2);
  expect(await niveau.evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration))).toBeGreaterThan(0.3);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await niveau.evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration))).toBeLessThan(0.02);
  await carte(page, 'Dépenses').click();
  const court = nombre(await arches(page).nth(5).locator('[data-court]').innerText());
  expect(nombre(await carte(page, 'Dépenses').locator('[data-valeur]').innerText())).toBe(court);
});

test('tableau de bord : glisser sur les arches fait défiler les mois', async ({ page }) => {
  await ouvrir(page);
  await arches(page).nth(5).scrollIntoViewIfNeeded();
  const [de, vers] = [(await arches(page).nth(5).boundingBox())!, (await arches(page).nth(1).boundingBox())!];
  await page.mouse.move(de.x + de.width / 2, de.y + de.height / 2);
  await page.mouse.down();
  await page.mouse.move(vers.x + vers.width / 2, vers.y + vers.height / 2, { steps: 12 });
  await expect(arches(page).nth(1)).toHaveAttribute('aria-pressed', 'true');
  await page.mouse.up();
  await expect(arches(page).nth(1)).toHaveAttribute('aria-pressed', 'true');
});

test('tableau de bord : rien ne saute d’un mois ou d’une carte à l’autre', async ({ page }) => {
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ouvrir(page, '/proprietaires');
    const hauteurs = new Set<number>();
    for (const nom of ['Dépenses', 'Ménages', 'Temps passé', 'Revenus']) {
      await carte(page, nom).click();
      for (const mois of [0, 3, 5]) {
        await arches(page).nth(mois).click();
        hauteurs.add(Math.round((await tableau(page).boundingBox())!.height));
      }
    }
    expect([...hauteurs], `à ${width} px`).toHaveLength(1);
  }
});

test('tableau de bord : tous les chiffres se lisent aussi en tableau', async ({ page }) => {
  await ouvrir(page);
  await tableau(page).getByText('Voir les chiffres en tableau').click();
  const lignes = tableau(page).locator('table tbody tr');
  await expect(lignes).toHaveCount(6);
  await expect(lignes.last()).toContainText(/Décembre/);
  const cellules = (await lignes.last().locator('td').allInnerTexts()).map(nombre);
  expect(cellules[2]).toBe(cellules[0] - cellules[1]);
});

test('tableau de bord : sur téléphone, ouvrir le tableau de chiffres n’élargit rien, il défile dans son cadre', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await ouvrir(page);
  const verre = tableau(page).locator('.tableau__verre');
  const lueur = tableau(page).locator('.tableau__lueur');
  const [largeur, place] = [(await verre.boundingBox())!.width, await lueur.evaluate((el) => (el as HTMLElement).offsetTop)];
  await tableau(page).getByText('Voir les chiffres en tableau').click();
  await expect(tableau(page).locator('table')).toBeVisible();
  expect((await verre.boundingBox())!.width).toBe(largeur);
  expect(await lueur.evaluate((el) => (el as HTMLElement).offsetTop), 'la lueur reste derrière le verre').toBe(place);
  const cadre = tableau(page).getByRole('region', { name: /^Chiffres de/ });
  expect((await cadre.boundingBox())!.width).toBeLessThanOrEqual(largeur);
  expect(await cadre.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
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
    await expect(panneau(page).locator('.cal table').first()).toBeVisible();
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
  await expect(page.locator('.apercu-espace')).toContainText(/chiffres fictifs/);
  await expect(page.locator('footer').getByRole('link', { name: 'Espace propriétaire' })).toHaveAttribute('href', ESPACE);
  await expect(page.locator('.apercu-espace .tableau')).toBeVisible();
});

test('site public : le tableau de bord s’essaie sur la page Propriétaires, annoncé comme un exemple', async ({ page }) => {
  await page.goto(`${PUBLIC}/proprietaires`);
  const apercu = page.locator('.apercu-espace');
  await expect(apercu).toContainText(/Exemple, chiffres fictifs/);
  await expect(apercu).toContainText(/ni une promesse de revenus/);
  // Des chiffres inventés ne portent pas le nom d'un vrai logement.
  await expect(apercu).not.toContainText(/Travertin|Atelier/);
  await apercu.getByRole('button', { name: /Ménages/ }).click();
  await expect(apercu.locator('[data-legende-graphe]')).toHaveText('Ménages');
  await expect(apercu.getByRole('link', { name: 'Demander mon étude' })).toHaveAttribute('href', '#etude');
  await expect(apercu.getByRole('link', { name: /Entrer dans votre espace/ })).toHaveAttribute('href', '/espace');
});

test('hors des moteurs, et absent du site public', async ({ request }) => {
  expect(await (await request.get(ESPACE)).text()).toMatch(/<meta name="robots" content="noindex/);
  expect(await (await request.get('/sitemap-0.xml')).text()).not.toContain('mon-espace');
  expect((await request.get(PUBLIC + ESPACE)).status()).toBe(404);
  for (const chemin of PAGES) expect(await (await request.get(PUBLIC + chemin)).text(), chemin).not.toMatch(chemin === '/proprietaires' ? /mon-espace/i : /mon-espace|fictif|fictive/i);
});

test('site public : hors du tableau de bord annoncé comme exemple, aucun fichier ne contient de données inventées', () => {
  const fichiers = readdirSync('dist-lancement', { recursive: true, encoding: 'utf8' }).filter((f) => /\.(html|js|json|xml)$/.test(f));
  expect(fichiers.length).toBeGreaterThan(20);
  const invente = (f: string) => (f === 'proprietaires.html' ? /Camille|bouilloire|données fictives|dates fictives/i : /Camille|bouilloire|données fictives|dates fictives|chiffres fictifs/i);
  const suspects = fichiers.filter((f) => invente(f).test(readFileSync(join('dist-lancement', f), 'utf8')));
  expect(suspects).toEqual([]);
});
