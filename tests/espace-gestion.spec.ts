// Espace de gestion de Théo et Kevin : exemple sur la maquette seulement, chiffres fictifs.
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { test, expect, PAGES } from './fixtures';

const PUBLIC = 'http://localhost:4322';
const GESTION = '/equipe/gestion';
const ONGLETS = ['À faire', 'Ménages', 'Le mois', 'Marges', 'Comptabilité', 'Propriétaires', 'Réglages'];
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

test('un ménage se note en touchant le temps passé, s’annule, et reste noté pendant la visite', async ({ page }) => {
  await ouvrir(page);
  const cartes = vue(page).locator('[data-confirmer] > li');
  // Un seul geste : la personne habituelle est déjà choisie, la durée habituelle est mise en avant.
  await expect(cartes.first().getByRole('checkbox', { checked: true })).toHaveCount(1);
  await cartes.first().locator('.duree[data-usuelle]').click();
  await expect(cartes).toHaveCount(1);
  const annonce = page.locator('[data-annonce]');
  await expect(annonce).toContainText(/Ménage noté/);
  await annonce.getByRole('button', { name: 'Annuler' }).click();
  await expect(cartes).toHaveCount(2);
  // À deux : le temps est celui de chacun, et l'écran le dit.
  for (const c of await cartes.first().getByRole('checkbox', { checked: true }).all()) await c.uncheck({ force: true });
  await cartes.first().getByRole('checkbox', { name: 'Théo' }).check({ force: true });
  await expect(cartes.first().locator('[data-chacun]')).toBeHidden();
  await cartes.first().getByRole('checkbox', { name: 'Kevin' }).check({ force: true });
  await expect(cartes.first().locator('[data-chacun]')).toBeVisible();
  await cartes.first().getByRole('button', { name: /^1.h.15/ }).click();
  await expect(annonce).toContainText(/Théo et Kevin.*1.h.15 chacun/s);
  await page.reload();
  await expect(cartes).toHaveCount(1);
});

test('sans personne de choisi, le ménage n’est pas noté et l’écran dit pourquoi', async ({ page }) => {
  await ouvrir(page);
  const carte = vue(page).locator('[data-confirmer] > li').first();
  for (const c of await carte.getByRole('checkbox', { checked: true }).all()) await c.uncheck({ force: true });
  await carte.locator('.duree').first().click();
  await expect(page.locator('[data-annonce]')).toContainText(/qui a fait le ménage/);
  await expect(vue(page).locator('[data-confirmer] > li')).toHaveCount(2);
});

test('heures précises, chrono, pas de ménage, et ce qui n’était pas un séjour', async ({ page }) => {
  await ouvrir(page);
  const cartes = vue(page).locator('[data-confirmer] > li');
  const carte = cartes.first();
  await carte.getByText('Noter les heures précises').click();
  await carte.getByLabel('De', { exact: true }).fill('11:20');
  await carte.getByLabel('À', { exact: true }).fill('11:20');
  await carte.getByRole('button', { name: 'Noter ces heures' }).click();
  await expect(carte).toContainText(/fin doit venir après/);
  await carte.getByLabel('À', { exact: true }).fill('13:05');
  await carte.getByRole('button', { name: 'Noter ces heures' }).click();
  await expect(page.locator('[data-annonce]')).toContainText(/1.h.45/);
  await page.locator('[data-annonce]').getByRole('button', { name: 'Annuler' }).click();
  // Le chrono continue page fermée.
  await cartes.first().getByRole('button', { name: /^Je commence/ }).click();
  await expect(cartes.first()).toContainText(/a commencé à 11.h.00/);
  await page.clock.setFixedTime(new Date('2027-01-13T11:22:00Z'));
  await page.reload();
  await cartes.first().getByRole('button', { name: /^C’est fini/ }).click();
  await expect(page.locator('[data-annonce]')).toContainText(/1.h.20/);
  await expect(cartes).toHaveCount(1);
  await cartes.first().getByRole('button', { name: /^Ce n’était pas/ }).click();
  await expect(cartes).toHaveCount(0);
  await expect(vue(page)).toContainText(/Tout est noté/);
  await onglet(page, 'Ménages').click();
  await vue(page).getByRole('button', { name: 'C’était bien un séjour' }).click();
  await onglet(page, 'À faire').click();
  await cartes.first().getByRole('button', { name: /^Pas de ménage/ }).click();
  await expect(cartes).toHaveCount(0);
});

test('ménages : les heures de chacun, une correction, un grand ménage, le planning à envoyer', async ({ page }) => {
  await ouvrir(page, `${GESTION}#menages`);
  await expect(vue(page).getByLabel('Mois', { exact: true })).toHaveValue('2027-01');
  const heures = vue(page).locator('[data-heures-mois] tbody tr');
  const avant = await heures.allInnerTexts();
  expect(avant.length).toBeGreaterThan(0);
  const liste = vue(page).locator('[data-menages-mois] > li');
  const combien = await liste.count();
  await liste.first().getByRole('button', { name: /^Corriger/ }).click();
  await liste.first().locator('.duree').last().click();
  await expect(page.locator('[data-annonce]')).toContainText(/Ménage noté/);
  expect(await heures.allInnerTexts()).not.toEqual(avant);
  const form = vue(page).getByRole('form', { name: 'Ajouter un ménage hors séjour' });
  await form.getByLabel('Temps de chacun').selectOption('180');
  await form.getByRole('checkbox', { name: 'Kevin' }).check({ force: true });
  await form.getByRole('button', { name: 'Noter ce ménage' }).click();
  await expect(liste).toHaveCount(combien + 1);
  await expect(vue(page).locator('[data-heures-mois]')).toContainText(/Kevin.*3.h/s);
  await vue(page).locator('[data-menages-mois] > li').filter({ hasText: 'grand ménage' }).first().getByRole('button', { name: /^Supprimer/ }).click();
  await expect(liste).toHaveCount(combien);
  await expect(vue(page).locator('[data-planning]')).toContainText(/départ à 11.h/);
  expect(decodeURIComponent((await vue(page).getByRole('link', { name: 'Envoyer sur WhatsApp' }).getAttribute('href'))!)).toMatch(/Ménages du 13 janvier/);
});

test('réglages : un nouveau tarif ne touche pas les mois d’avant', async ({ page }) => {
  await ouvrir(page, `${GESTION}#reglages`);
  const form = vue(page).getByRole('form', { name: /^Tarifs/ });
  await expect(form.getByLabel(/^Commission/)).toHaveValue('20');
  await form.getByLabel(/^Commission/).fill('abc');
  await form.getByRole('button', { name: 'Enregistrer ces tarifs' }).click();
  await expect(form.getByLabel(/^Commission/)).toHaveAttribute('aria-invalid', 'true');
  await form.getByLabel(/^Commission/).fill('22,5');
  await form.getByLabel('À partir de').selectOption('2027-01');
  await form.getByRole('button', { name: 'Enregistrer ces tarifs' }).click();
  await expect(vue(page).locator('[data-tarifs]')).toContainText(/22,5.%/);
  await onglet(page, 'Le mois').click();
  await vue(page).locator('#mois-logement').selectOption('appartement-travertin');
  await vue(page).getByLabel('Mois', { exact: true }).selectOption('2026-12');
  await expect(vue(page).locator('[data-zone="releve"]')).toContainText(/Commission, 20.%/);
  await vue(page).getByLabel('Mois', { exact: true }).selectOption('2027-01');
  await expect(vue(page).locator('[data-zone="releve"]')).toContainText(/Commission, 22,5.%/);
});

test('réglages : équipe, frais communs, et rien qui parte tout seul', async ({ page }) => {
  const envois: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET') envois.push(r.url()); });
  await ouvrir(page, `${GESTION}#reglages`);
  const personne = vue(page).getByRole('form', { name: 'Ajouter une personne' });
  await personne.getByLabel('Prénom').fill('Nadia');
  await personne.getByLabel(/^Payée à l’heure/).fill('14,50');
  await personne.getByRole('button', { name: 'Ajouter à l’équipe' }).click();
  await expect(vue(page).locator('[data-equipe-liste]')).toContainText(/Nadia.*14,50/s);
  await vue(page).getByRole('button', { name: 'Créer son lien pour Nadia' }).click();
  await expect(vue(page).locator('[data-lien-cree]')).toContainText(/Lien de Nadia/);
  const frais = vue(page).getByRole('form', { name: 'Ajouter des frais' });
  await frais.getByLabel('Quoi').fill('Site internet');
  await frais.getByLabel('Montant par mois').fill('9');
  await frais.getByLabel('Catégorie').selectOption({ label: 'Publicité, site internet' });
  await expect(frais.getByLabel('À partir de')).toHaveValue('2027-01');
  await frais.getByRole('button', { name: 'Ajouter ces frais' }).click();
  await expect(vue(page).locator('[data-communs]')).toContainText(/Site internet, 9,00/);
  await vue(page).getByText('Historique : qui a noté quoi').click();
  await expect(vue(page).locator('[data-historique] > li').first()).toContainText(/Site internet/);
  expect(envois).toEqual([]);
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
  await expect(form.getByLabel('Quoi')).toHaveValue('');
  await onglet(page, 'Marges').click();
  await page.getByLabel('Période').selectOption('2027-01');
  await expect(vue(page).locator('[data-tableau-marges]')).toContainText('Achat à notre charge');
});

test('le mois : les montants se corrigent, le mois se valide, puis se verrouille', async ({ page }) => {
  await ouvrir(page, `${GESTION}#mois`);
  await vue(page).locator('#mois-logement').selectOption('studio-atelier');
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

test('propriétaires : ajouter, créer son lien, couper l’accès, demander un accord, sans rien envoyer', async ({ page }) => {
  const envois: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET') envois.push(r.url()); });
  await ouvrir(page, `${GESTION}#proprietaires`);
  const liste = vue(page).locator('[data-acces] > li');
  await expect(liste).toHaveCount(1);
  const form = vue(page).getByRole('form', { name: 'Ajouter un propriétaire' });
  await form.getByLabel('Nom', { exact: true }).fill('<b>Alix</b>');
  await form.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(form).toContainText(/Choisissez au moins un logement/);
  await form.getByLabel('Studio Atelier').check();
  await form.getByLabel(/^E.mail/).fill('alix@');
  await form.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(form.getByLabel(/^E.mail/)).toHaveAttribute('aria-invalid', 'true');
  await form.getByLabel(/^E.mail/).fill('alix@example.com');
  await form.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(liste).toHaveCount(2);
  await expect(liste.last()).toContainText('<b>Alix</b>');
  await expect(liste.last()).toContainText('Pas encore de lien');
  await liste.last().getByRole('button', { name: /^Créer son lien/ }).click();
  await expect(liste.last().locator('[data-lien-cree]')).toBeVisible();
  await expect(page.locator('[data-annonce]')).toContainText(/rien n’est envoyé/i);
  // Couper un accès ne s'annule pas : le bouton demande une seconde fois.
  await liste.last().getByRole('button', { name: /^Couper l’accès/ }).click();
  await expect(liste.last()).toContainText('Lien prêt');
  await liste.last().getByRole('button', { name: 'Toucher encore pour confirmer' }).click();
  await expect(liste.last()).toContainText('Pas encore de lien');
  const accord = vue(page).getByRole('form', { name: 'Demander un accord' });
  await accord.getByLabel('Pour quoi').fill('Changer le matelas');
  await accord.getByLabel('Montant').fill('249');
  await accord.getByRole('button', { name: 'Demander' }).click();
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
