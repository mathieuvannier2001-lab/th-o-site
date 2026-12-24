// Espace de gestion de Théo et Kevin : exemple sur la maquette seulement, chiffres fictifs.
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { test, expect, PAGES } from './fixtures';

const PUBLIC = 'http://localhost:4322';
const GESTION = '/equipe/gestion';
const ONGLETS = ['À faire', 'Le mois', 'Marges', 'Comptabilité', 'Propriétaires'];
const ouvrir = async (page: Page, chemin = GESTION) => {
  await page.clock.setFixedTime(new Date('2027-01-13T10:00:00Z'));
  await page.goto(chemin);
};
const onglet = (page: Page, nom: string) => page.getByRole('tab', { name: new RegExp(`^${nom}`) });
const vue = (page: Page) => page.getByRole('tabpanel');
const centimes = (t: string) => Math.round(Number(t.replace(/[^\d,−-]/g, '').replace('−', '-').replace(',', '.')) * 100);

test('à l’ouverture : ce qu’il y a à faire, et rien d’autre', async ({ page }) => {
  await ouvrir(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/gestion/i);
  await expect(page.locator('main')).toContainText(/données fictives/i);
  await expect(page.locator('main')).toContainText(/un propriétaire ne voit jamais cette page/i);
  for (const nom of ONGLETS) await expect(onglet(page, nom)).toBeVisible();
  await expect(vue(page)).toHaveCount(1);
  await expect(vue(page).locator('[data-confirmer] > li')).toHaveCount(2);
  await expect(onglet(page, 'À faire')).toContainText('3');
  await expect(vue(page)).toContainText(/décembre 2026/i);
});

test('onglets : à la souris, au clavier et par l’adresse', async ({ page }) => {
  await ouvrir(page);
  await onglet(page, 'Marges').click();
  await expect(vue(page).getByRole('heading', { level: 2 })).toHaveText('Marges');
  await expect(page).toHaveURL(/#marges$/);
  await page.keyboard.press('ArrowRight');
  await expect(onglet(page, 'Comptabilité')).toBeFocused();
  await expect(vue(page).getByRole('heading', { level: 2 })).toHaveText('Comptabilité');
  await ouvrir(page, `${GESTION}#mois`);
  await expect(vue(page).getByRole('heading', { level: 2 })).toHaveText('Le mois');
});

test('un ménage se note en un geste, s’annule, et reste noté pendant la visite', async ({ page }) => {
  await ouvrir(page);
  const ligne = vue(page).locator('[data-confirmer] > li').first();
  await ligne.getByLabel('Fait par').selectOption('Kevin');
  await ligne.getByLabel('Durée').selectOption('75');
  await ligne.getByRole('button', { name: /^Ménage fait/ }).click();
  await expect(vue(page).locator('[data-confirmer] > li')).toHaveCount(1);
  const annonce = page.locator('[data-annonce]');
  await expect(annonce).toContainText(/Ménage noté.*Kevin.*1.h.15/s);
  await annonce.getByRole('button', { name: 'Annuler' }).click();
  await expect(vue(page).locator('[data-confirmer] > li')).toHaveCount(2);
  await vue(page).locator('[data-confirmer] > li').first().getByRole('button', { name: /^Ménage fait/ }).click();
  await page.reload();
  await expect(vue(page).locator('[data-confirmer] > li')).toHaveCount(1);
});

test('une dépense avec son ticket : refusée si incomplète, notée sinon, et comptée au bon endroit', async ({ page }) => {
  await ouvrir(page);
  const form = vue(page).getByRole('form', { name: 'Noter une dépense' });
  await form.getByRole('button', { name: 'Noter la dépense' }).click();
  await expect(form.getByLabel('Montant payé')).toHaveAttribute('aria-invalid', 'true');
  await form.getByLabel('Quoi').fill('Double des clés');
  await form.getByLabel('Montant payé').fill('12,90');
  await form.getByRole('radio', { name: 'À notre charge' }).check();
  await form.getByLabel(/ticket/i).setInputFiles({ name: 'ticket.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('x') });
  await form.getByRole('button', { name: 'Noter la dépense' }).click();
  await expect(vue(page).locator('[data-notes]')).toContainText(/Double des clés.*12,90/s);
  await expect(vue(page).locator('[data-notes]')).toContainText('ticket.jpg');
  await onglet(page, 'Marges').click();
  await page.getByLabel('Période').selectOption('2027-01');
  await expect(vue(page).locator('[data-tableau-marges]')).toContainText('Achat à notre charge');
});

test('le mois : les montants se corrigent, le mois se valide, puis se verrouille', async ({ page }) => {
  await ouvrir(page, `${GESTION}#mois`);
  await vue(page).getByLabel('Logement').selectOption('studio-atelier');
  const saisies = vue(page).getByRole('textbox', { name: /^Versé pour le séjour/ });
  await expect(saisies).toHaveCount(8);
  const revenus = vue(page).locator('[data-releve="revenus"]');
  expect(centimes(await revenus.innerText())).toBe(103000);
  const avant = centimes(await saisies.first().inputValue());
  await saisies.first().fill('200,05');
  await saisies.first().press('Tab');
  await expect(saisies.nth(1)).toBeFocused();
  await expect.poll(async () => centimes(await revenus.innerText())).toBe(103000 - avant + 20005);
  await saisies.nth(1).fill('abc');
  await saisies.nth(1).press('Tab');
  await expect(saisies.nth(1)).toHaveAttribute('aria-invalid', 'true');
  await saisies.nth(1).fill('100');
  await saisies.nth(1).press('Tab');
  await vue(page).getByRole('button', { name: /^Valider décembre/ }).click();
  await expect(vue(page)).toContainText(/Camille voit ce mois/);
  await expect(saisies.first()).toHaveAttribute('readonly', '');
  await expect(onglet(page, 'À faire')).toContainText('2');
  await vue(page).getByRole('button', { name: /^Rouvrir/ }).click();
  await expect(saisies.first()).not.toHaveAttribute('readonly', '');
});

test('le mois en cours ne se valide pas avant la fin', async ({ page }) => {
  await ouvrir(page, `${GESTION}#mois`);
  await vue(page).getByLabel('Mois', { exact: true }).selectOption('2027-01');
  await expect(vue(page).getByRole('button', { name: /^Valider/ })).toHaveCount(0);
  await expect(vue(page)).toContainText(/n’est pas terminé/);
});

test('marges : exactes au centime, et chaque total se refait à partir du détail affiché', async ({ page }) => {
  await ouvrir(page, `${GESTION}#marges`);
  await page.getByLabel('Période').selectOption('2026-12');
  const ligne = async (nom: RegExp) => (await vue(page).locator('[data-tableau-marges] tr').filter({ has: page.locator('th', { hasText: nom }) }).locator('td').allInnerTexts()).map(centimes);
  expect(await ligne(/^Facturé/)).toEqual([64200, 48600, 112800]);
  const [ca, couts, marge] = [await ligne(/^Facturé/), await ligne(/^Coûts directs/), await ligne(/^Marge$/)];
  expect(marge[0]).toBe(35710);
  ca.forEach((n, i) => expect(marge[i]).toBe(n - Math.abs(couts[i])));
  const resultat = centimes(await vue(page).locator('[data-total="resultat"]').innerText());
  const communs = (await ligne(/^Frais communs/)).at(-1)!;
  expect(resultat).toBe(marge[2] - Math.abs(communs));
  // Séjour par séjour, on retombe sur la marge.
  const detail = (await vue(page).locator('[data-detail-marges] tbody tr td:last-child').allInnerTexts()).map(centimes);
  expect(detail.reduce((a, b) => a + b, 0)).toBe(marge[2]);
  // Six mois d'un coup, et le graphique choisit le mois.
  await page.getByLabel('Période').selectOption('tout');
  expect((await ligne(/^Facturé/))[2]).toBeGreaterThan(500000);
  await vue(page).getByRole('button', { name: /^Octobre/ }).click();
  await expect(page.getByLabel('Période')).toHaveValue('2026-10');
});

test('TVA : un seul réglage, repris partout', async ({ page }) => {
  await ouvrir(page, `${GESTION}#comptabilite`);
  await vue(page).getByLabel('Mois', { exact: true }).selectOption('2026-12');
  await expect(vue(page).locator('[data-controle]')).toContainText(/Pas de TVA/);
  await vue(page).getByRole('radio', { name: 'TVA à 20 %' }).check();
  await expect(vue(page).locator('[data-controle]')).toContainText(/TVA à reverser/);
  const [debit, credit] = await Promise.all(['debit', 'credit'].map(async (c) => centimes(await vue(page).locator(`[data-total="${c}"]`).innerText())));
  expect(debit).toBeGreaterThan(0);
  expect(debit).toBe(credit);
  await onglet(page, 'Marges').click();
  await page.getByLabel('Période').selectOption('2026-12');
  await expect(vue(page).locator('[data-tableau-marges]')).toContainText(/535,00/);
});

test('comptabilité : chaque fichier se télécharge, le dossier du mois aussi', async ({ page }) => {
  await ouvrir(page, `${GESTION}#comptabilite`);
  await vue(page).getByLabel('Mois', { exact: true }).selectOption('2026-12');
  for (const [nom, fichier, contenu] of [
    ['Journal des ventes', 'EXEMPLE-journal-des-ventes-2026-12.csv', /Commission HT/],
    ['Journal des achats', 'EXEMPLE-journal-des-achats-2026-12.csv', /Blanchisserie/],
    ['Écritures comptables', 'EXEMPLE-ecritures-2026-12.csv', /JournalCode;JournalLib/],
    ['Ménages et temps passé', 'EXEMPLE-temps-passe-2026-12.csv', /Kevin/],
    ['Marges', 'EXEMPLE-marges-2026-12.csv', /Taux de marge/],
  ] as [string, string, RegExp][]) {
    const attente = page.waitForEvent('download');
    await vue(page).getByRole('button', { name: `Télécharger ${nom}` }).click();
    const recu = await attente;
    expect(recu.suggestedFilename()).toBe(fichier);
    expect(readFileSync(await recu.path(), 'utf8')).toMatch(contenu);
  }
  const attente = page.waitForEvent('download');
  await vue(page).getByRole('button', { name: /^Tout le dossier/ }).click();
  const zip = await attente;
  expect(zip.suggestedFilename()).toBe('EXEMPLE-dossier-comptable-2026-12.zip');
  expect(readFileSync(await zip.path()).subarray(0, 2).toString()).toBe('PK');
});

test('documents : lisibles à l’écran, une seule feuille à l’impression, marqués fictifs', async ({ page }) => {
  await ouvrir(page, `${GESTION}#comptabilite`);
  await vue(page).getByLabel('Mois', { exact: true }).selectOption('2026-12');
  await page.evaluate(() => { window.print = () => { (window as unknown as { imprime: string }).imprime = document.title; }; });
  for (const [nom, attendus] of [
    ['Facture Appartement Travertin', [/Facture EXEMPLE-202612-01/, /292,00/, /350,00/, /666,00/, /SIREN/]],
    ['Relevé Appartement Travertin', [/1.460,00/, /794,00/, /versés? directement/]],
    ['Synthèse des marges', [/Résultat/, /357,10/]],
    ['Récapitulatif de l’année Appartement Travertin', [/2026/, /Revenus de location/]],
  ] as [string, RegExp[]][]) {
    const bouton = vue(page).getByRole('button', { name: `Ouvrir ${nom}` });
    await bouton.click();
    const doc = page.getByRole('dialog');
    await expect(doc).toBeVisible();
    await expect(doc).toContainText(/Exemple fictif, sans valeur comptable/);
    for (const a of attendus) await expect(doc).toContainText(a);
    await doc.getByRole('button', { name: /PDF/ }).click();
    expect(await page.evaluate(() => (window as unknown as { imprime: string }).imprime)).toMatch(/^EXEMPLE-/);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#impression')).toBeVisible();
    await expect(page.locator('header.site-header')).toBeHidden();
    const pdf = (await page.pdf({ format: 'A4', preferCSSPageSize: true })).toString('latin1');
    expect(pdf.match(/\/Type\s*\/Page\b/g), nom).toHaveLength(1);
    await page.emulateMedia({ media: 'screen' });
    await page.evaluate(() => dispatchEvent(new Event('afterprint')));
    await page.keyboard.press('Escape');
    await expect(doc).toBeHidden();
    await expect(bouton).toBeFocused();
  }
});

test('propriétaires : inviter, retirer l’accès et se raviser, demander un accord, sans rien envoyer', async ({ page }) => {
  const envois: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET') envois.push(r.url()); });
  await ouvrir(page, `${GESTION}#proprietaires`);
  const acces = vue(page).locator('[data-acces] > li');
  await expect(acces).toHaveCount(2);
  const form = vue(page).getByRole('form', { name: 'Inviter un propriétaire' });
  await form.getByLabel('Prénom').fill('<b>Alix</b>');
  await form.getByLabel(/^E.mail/).fill('alix@example.com');
  await form.getByRole('button', { name: 'Préparer l’invitation' }).click();
  await expect(acces).toHaveCount(3);
  await expect(acces.last()).toContainText('<b>Alix</b>');
  await expect(page.locator('[data-annonce]')).toContainText(/rien n’est envoyé/i);
  await acces.first().getByRole('button', { name: /^Retirer l’accès/ }).click();
  await expect(acces).toHaveCount(2);
  await page.locator('[data-annonce]').getByRole('button', { name: 'Annuler' }).click();
  await expect(acces).toHaveCount(3);
  const accord = vue(page).getByRole('form', { name: 'Demander un accord' });
  await accord.getByLabel('Pour quoi').fill('Changer le matelas');
  await accord.getByLabel('Montant').fill('249');
  await accord.getByRole('button', { name: 'Préparer la demande' }).click();
  await expect(vue(page).locator('[data-accords]')).toContainText(/Changer le matelas.*249,00/s);
  expect(envois).toEqual([]);
});

for (const largeur of [320, 390, 820, 1440]) {
  test(`gestion à ${largeur} px : accessible, sans débordement, cibles assez grandes`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ouvrir(page);
    for (const nom of ONGLETS) {
      await onglet(page, nom).click();
      await expect(vue(page)).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), nom).toBeLessThanOrEqual(0);
      const petites = await page.locator('main :is(button, .bouton, select, input:not([type=radio], [type=checkbox])):visible').evaluateAll((els) =>
        els.filter((el) => { const r = el.getBoundingClientRect(); return r.height < 43.5 || r.width < 44; }).map((el) => el.outerHTML.slice(0, 90)));
      expect(petites, nom).toEqual([]);
      const { violations } = await new AxeBuilder({ page }).include('main').analyze();
      expect(violations.map((v) => `${nom} ${v.id} ${v.nodes[0].target}`)).toEqual([]);
    }
  });
}

test('premier du mois : tout reste lisible, même sans aucun départ', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.clock.setFixedTime(new Date('2027-03-01T10:00:00Z'));
  await page.goto(GESTION);
  for (const nom of ONGLETS) await onglet(page, nom).click();
  await onglet(page, 'Marges').click();
  await page.getByLabel('Période').selectOption('2027-03');
  await expect(vue(page)).not.toContainText(/NaN|undefined|Infinity|null/);
  expect(erreurs).toEqual([]);
});

test('l’espace propriétaire d’exemple y mène, le site public ne le contient pas', async ({ page, request }) => {
  await ouvrir(page, '/proprietaires/mon-espace');
  await expect(page.locator('main').getByRole('link', { name: 'Voir l’espace de gestion' })).toHaveAttribute('href', GESTION);
  expect(await (await request.get(GESTION)).text()).toMatch(/<meta name="robots" content="noindex/);
  expect(await (await request.get('/sitemap-0.xml')).text()).not.toContain('equipe');
  expect((await request.get(PUBLIC + GESTION)).status()).toBe(404);
  for (const chemin of PAGES) expect(await (await request.get(PUBLIC + chemin)).text(), chemin).not.toContain('/equipe/');
});
