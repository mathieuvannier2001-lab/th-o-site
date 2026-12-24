// Les vraies pages de l'espace, dans un navigateur, avec le vrai serveur et un rangement jetable.
import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Browser, type Page } from '@playwright/test';
import { ouvrirServeur, A, T, calendrier, ferme, reserve, type ServeurEspace } from './serveur-espace';

const test = base.extend<{ s: ServeurEspace }, { serveur: ServeurEspace }>({
  serveur: [async ({}, use) => { const s = await ouvrirServeur(); await use(s); await s.fermer(); }, { scope: 'worker' }],
  s: async ({ serveur }, use) => {
    serveur.vider('2027-01-13T10:00:00Z');
    serveur.flux['https://airbnb.test/secret-t'] = calendrier(reserve('hmt1', '2027-01-10', '2027-01-13'), reserve('hmt2', '2027-01-20', '2027-01-24'));
    serveur.flux['https://booking.test/secret-t'] = calendrier(ferme('bt1', '2027-01-27', '2027-01-29'));
    serveur.flux['https://airbnb.test/secret-a'] = calendrier(reserve('hma1', '2027-01-08', '2027-01-12'));
    serveur.flux['https://booking.test/secret-a'] = calendrier();
    await use(serveur);
  },
});

const tarif = { depuis: '2027-01', commission: 2000, menage: 5000, prestataire: 2800, linge: 700, accueil: 300, route: 500 };
/** Un espace déjà en route : tarifs, une personne au ménage, deux propriétaires. */
async function remplir(s: ServeurEspace) {
  const theo = await s.connecter(s.jetons.theo);
  await s.appeler('POST', 'synchroniser', { cookie: theo });
  const agir = async (...actions: object[]) => { const r = await s.appeler('POST', 'agir', { cookie: theo, corps: { actions } }); expect(r.statut, r.corps.erreur).toBe(200); return r.corps; };
  await agir(
    { ou: 'equipe', cle: 'nadia', valeur: { nom: 'Nadia', role: 'menage', taux: [{ depuis: '2027-01', heure: 1700 }] } },
    { ou: 'proprietaires', cle: 'alix', valeur: { nom: 'Alix', email: '', telephone: '', logements: [T] } },
    { ou: 'proprietaires', cle: 'dany', valeur: { nom: 'Dany', email: '', telephone: '', logements: [T, A] } },
    { ou: 'logements', cle: T, valeur: { dureeMenage: 90, dureeAccueil: 0, consignes: 'Relever les stores.', tarifs: [tarif] } },
    { ou: 'logements', cle: A, valeur: { dureeMenage: 60, dureeAccueil: 0, consignes: '', tarifs: [tarif] } },
  );
  const lien = async (role: string, qui: string) => (await s.appeler('POST', 'acces', { cookie: theo, corps: { quoi: 'creer', role, qui } })).corps.jeton as string;
  return { theo, agir, lien };
}
/** Une personne, son téléphone : un navigateur à part, entré par son lien. */
async function entrer(browser: Browser, s: ServeurEspace, jeton: string, options: { largeur?: number; heure?: string } = {}) {
  const contexte = await browser.newContext({ viewport: { width: options.largeur ?? 390, height: 850 }, reducedMotion: 'reduce' });
  const page = await contexte.newPage();
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.clock.setFixedTime(new Date(options.heure ?? '2027-01-13T10:00:00Z'));
  await page.goto(`${s.adresse}/espace#${jeton}`);
  await page.waitForURL(/\/espace\/\w+/);
  await expect(page.locator('[data-espace][data-pret]')).toBeAttached();
  return { page, contexte, erreurs };
}
const vue = (page: Page) => page.getByRole('tabpanel');
const annonce = (page: Page) => page.locator('[data-annonce]');

test('entrée : sans lien on explique, un lien faux est refusé, un bon lien collé ouvre', async ({ page, s }) => {
  await page.goto(`${s.adresse}/espace/gestion`);
  await page.waitForURL(/\/espace$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
  await page.getByLabel(/lien/i).fill('bonjour');
  await page.getByRole('button', { name: 'Entrer' }).click();
  await expect(page.locator('main [role=alert]')).toContainText(/ne marche (pas|plus)/);
  await page.goto(`${s.adresse}/espace#${'x'.repeat(43)}`);
  await expect(page.locator('main [role=alert]')).toContainText(/ne marche plus/);
  expect(page.url()).not.toContain('#');
  await page.getByLabel(/lien/i).fill(`Bonjour, voici votre accès : https://sudsignature.fr/espace#${s.jetons.theo}`);
  await page.getByRole('button', { name: 'Entrer' }).click();
  await page.waitForURL(/\/espace\/gestion/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Bonjour Théo');
  // Déjà entré : l'adresse courte ramène chez soi.
  await page.goto(`${s.adresse}/espace`);
  await page.waitForURL(/\/espace\/gestion/);
});

test('premier jour : l’espace est vide de chiffres, dit par quoi commencer, et les calendriers y sont déjà', async ({ browser, s }) => {
  const { page, erreurs } = await entrer(browser, s, s.jetons.theo);
  await expect(vue(page)).toContainText(/Pour commencer/);
  await expect(vue(page).locator('[data-confirmer] > li')).toHaveCount(2);
  expect((await page.locator('.espace-corps').textContent())!.match(/.{0,30}(fictif|l’exemple|NaN|undefined|null).{0,20}/g)).toBeNull();
  await vue(page).getByRole('button', { name: 'Régler les tarifs' }).click();
  await expect(vue(page).locator('[data-calendriers]')).toContainText(/Airbnb et Booking\.com.: relevés/);
  expect(erreurs).toEqual([]);
});

test('un ménage touché sur le téléphone est enregistré, et l’autre associé le voit', async ({ browser, s }) => {
  const { theo } = await remplir(s);
  const { page } = await entrer(browser, s, s.jetons.theo);
  await vue(page).locator('[data-confirmer] > li').filter({ hasText: 'Appartement Travertin' }).locator('.duree[data-usuelle]').click();
  await expect(annonce(page)).toContainText(/Appartement Travertin, Théo, 1.h.30/);
  await expect.poll(async () => Object.values((await s.appeler('GET', 'etat', { cookie: theo })).corps.etat.menages)).toMatchObject([{ qui: ['theo'], minutes: 90 }]);
  const kevin = await entrer(browser, s, s.jetons.kevin);
  await expect(vue(kevin.page).locator('[data-confirmer] > li')).toHaveCount(1);
  await annonce(page).getByRole('button', { name: 'Annuler' }).click();
  await expect.poll(async () => Object.keys((await s.appeler('GET', 'etat', { cookie: theo })).corps.etat.menages)).toEqual([]);
});

test('sans réseau, la saisie reste sur le téléphone, même page fermée, et part au retour', async ({ browser, s }) => {
  const { theo } = await remplir(s);
  const { page, contexte } = await entrer(browser, s, s.jetons.theo);
  await page.waitForLoadState('networkidle');
  await page.route('**/api/espace/agir*', (r) => r.abort());
  await vue(page).locator('.duree[data-usuelle]').first().click();
  await expect(page.locator('[data-attente]')).toContainText(/gardée sur cet appareil/);
  await page.unroute('**/api/espace/agir*');
  const suite = await contexte.newPage();
  await suite.clock.setFixedTime(new Date('2027-01-13T10:05:00Z'));
  await page.close();
  await suite.goto(`${s.adresse}/espace/gestion`);
  await expect(suite.locator('[data-espace][data-pret]')).toBeAttached();
  await expect.poll(async () => Object.keys((await s.appeler('GET', 'etat', { cookie: theo })).corps.etat.menages).length).toBe(1);
  await expect(suite.locator('[data-attente]')).toBeHidden();
});

test('une saisie refusée par le serveur se dit, et l’écran revient à ce qui est enregistré', async ({ browser, s }) => {
  const { agir } = await remplir(s);
  const { page } = await entrer(browser, s, s.jetons.kevin);
  await page.waitForLoadState('networkidle');
  // Pendant ce temps, Théo marque Nadia comme partie : l'écran de Kevin ne le sait pas encore.
  const carte = vue(page).locator('[data-confirmer] > li').first();
  for (const c of await carte.getByRole('checkbox', { checked: true }).all()) await c.uncheck({ force: true });
  await carte.getByRole('checkbox', { name: 'Nadia' }).check({ force: true });
  await agir({ ou: 'reglages', cle: 'debut', valeur: '2027-01' });
  await page.route('**/api/espace/agir*', (r) => r.fulfill({ status: 422, json: { erreur: 'Ce mois est validé : rouvrez-le pour corriger.' } }));
  await carte.locator('.duree').first().click();
  await expect(annonce(page)).toContainText(/Ce mois est validé/);
  await expect(vue(page).locator('[data-confirmer] > li')).toHaveCount(2);
});

test('la boucle entière : tarifs, propriétaire, lien, mois validé, et il voit ses chiffres, pas ceux du voisin', async ({ browser, s }) => {
  const { agir } = await remplir(s);
  const { page: chezTheo } = await entrer(browser, s, s.jetons.theo, { largeur: 1280 });
  await chezTheo.getByRole('tab', { name: 'Propriétaires' }).click();
  await chezTheo.getByRole('button', { name: 'Créer son lien pour Alix' }).click();
  const adresse = await chezTheo.getByLabel('Lien de Alix').inputValue();
  expect(adresse).toMatch(new RegExp(`^${s.adresse}/espace#[\\w-]{43}$`));
  const jeton = adresse.split('#')[1];
  expect(decodeURIComponent((await chezTheo.locator('[data-lien-cree]').getByRole('link', { name: 'Envoyer sur WhatsApp' }).getAttribute('href'))!)).toContain(jeton);

  const { page, erreurs } = await entrer(browser, s, jeton);
  expect(page.url()).toMatch(/\/espace\/proprietaire$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Bonjour Alix');
  const panneau = page.locator('[data-panneau]:visible');
  await expect(panneau).toHaveCount(1);
  await expect(page.locator('main')).not.toContainText(/Studio Atelier|fictif|exemple|NaN|undefined|Infinity/i);
  await expect(page.locator('[data-situation]:visible')).toContainText(/libre ce soir.*20 janvier/s);
  await expect(panneau.locator('[data-a-venir] li').first()).toContainText(/13 janvier.*Départ/s);
  // Rien de validé : pas de chiffres, une explication à la place, et déjà les nuits du mois.
  await expect(panneau.locator('.tableau')).toBeHidden();
  await expect(panneau.locator('[data-sans-chiffres]')).toContainText(/premier mois/i);
  await expect(panneau.locator('[data-ce-mois]')).toContainText(/9.nuits/);

  // Janvier se termine, Théo le complète et le valide.
  const etat = (await agir({ ou: 'taches', cle: 'x1', valeur: { logement: T, texte: 'Ampoules' } })).etat;
  s.regler('2027-02-02T10:00:00Z');
  const cles = Object.keys(etat.sejours).filter((k) => etat.sejours[k].logement === T);
  await agir(...cles.flatMap((cle) => [{ ou: 'menages', cle, valeur: { qui: ['nadia'], minutes: 90 } }, { ou: 'montants', cle, valeur: 30000 }]),
    { ou: 'temps', cle: 't1', valeur: { logement: T, date: '2027-01-21', quoi: 'entretien', detail: 'Joint de douche refait', minutes: 45, qui: 'kevin' } },
    { ou: 'depenses', cle: 'd1', valeur: { logement: T, date: '2027-01-21', libelle: 'Joint', ttc: 1200, tva: true, refacturee: true } },
    { ou: 'valides', cle: `${T}|2027-01`, valeur: true });
  await page.clock.setFixedTime(new Date('2027-02-02T10:00:00Z'));
  await page.reload();
  const tableau = panneau.locator('.tableau');
  await expect(tableau).toBeVisible();
  await expect(tableau).not.toContainText(/fictif|exemple|promesse/i);
  // 3 séjours à 300 € ; 20 % de commission, 3 ménages à 50 €, 12 € de joint : il reste 558 €.
  await expect(tableau.locator('[data-reste]')).toHaveText(/^558.€$/);
  await expect(tableau).toContainText(/9.nuits réservées sur 31, en 3.séjours/);
  await expect(tableau.locator('.tableau__arches button:disabled')).toHaveCount(5);
  await expect(panneau.locator('.carnet')).toContainText(/Joint de douche refait/);
  await expect(panneau.locator('.carnet')).not.toContainText(/Nadia|Kevin/);
  await panneau.getByRole('button', { name: /Relevé de janvier 2027/ }).click();
  await expect(page.getByRole('dialog')).toContainText(/558,00/);
  await expect(page.getByRole('dialog')).not.toContainText(/fictif/i);
  expect(erreurs).toEqual([]);
});

test('le propriétaire demande ses dates, Théo les ferme et le lui dit', async ({ browser, s }) => {
  const { lien } = await remplir(s);
  const { page } = await entrer(browser, s, await lien('proprietaire', 'dany'), { largeur: 1280 });
  await page.getByRole('radio', { name: 'Studio Atelier' }).check({ force: true });
  const panneau = page.locator('[data-panneau]:visible');
  await expect(panneau).toHaveAttribute('data-panneau', A);
  await panneau.locator('[data-jour="2027-01-18"]').click();
  await panneau.locator('[data-jour="2027-01-21"]').click();
  await panneau.getByRole('button', { name: 'Demander ces dates' }).click();
  await expect(panneau.locator('[data-mes-dates]')).toContainText(/18 janvier.*21 janvier.*Demande envoyée/s);
  await expect(panneau.getByRole('link', { name: /Prévenir Théo/ })).toHaveAttribute('href', /wa\.me\/33769473801\?text=.*18%20janvier/);
  await expect(panneau.locator('[data-jour="2027-01-19"]')).toHaveAttribute('aria-label', /vos dates/);

  const { page: chezTheo } = await entrer(browser, s, s.jetons.theo);
  await expect(vue(chezTheo).locator('[data-demandes]')).toContainText(/Studio Atelier, du 18 janvier au 21 janvier/);
  await vue(chezTheo).getByRole('button', { name: /^C’est fermé/ }).click();
  await expect(vue(chezTheo).locator('[data-demandes]')).toHaveCount(0);
  // Fermées sur Booking.com, ces dates y ressemblent à une réservation : elles ne deviennent pas un séjour à préparer.
  s.flux['https://booking.test/secret-a'] = calendrier(ferme('mienne', '2027-01-18', '2027-01-21'));
  s.regler('2027-01-13T11:00:00Z');
  const { corps } = await s.appeler('POST', 'synchroniser', { cookie: await s.connecter(s.jetons.theo) });
  expect(Object.values(corps.etat.sejours as Record<string, { logement: string; arrivee: string }>).filter((x) => x.logement === A).map((x) => x.arrivee)).toEqual(['2027-01-08']);
  await expect.poll(async () => { await page.reload(); await page.getByRole('radio', { name: 'Studio Atelier' }).check({ force: true }); return page.locator('[data-panneau]:visible [data-mes-dates]').innerText(); }).toMatch(/fermées aux voyageurs/i);
});

test('un accord : demandé par Théo, donné par le propriétaire, vu par Théo', async ({ browser, s }) => {
  const { agir, lien } = await remplir(s);
  await agir({ ou: 'accords', cle: 'a1', valeur: { logement: T, objet: 'Remplacer le matelas', montant: 24900 } });
  const { page } = await entrer(browser, s, await lien('proprietaire', 'alix'));
  await expect(page.getByRole('link', { name: 'Un accord vous attend' })).toBeVisible();
  const accord = page.locator('[data-panneau]:visible .accord');
  await expect(accord).toContainText(/Remplacer le matelas.*249,00/s);
  await accord.getByRole('button', { name: /^Donner mon accord/ }).click();
  await expect(accord).toContainText(/Accord donné/);
  await expect(page.getByRole('link', { name: 'Un accord vous attend' })).toBeHidden();
  const { page: chezTheo } = await entrer(browser, s, s.jetons.theo);
  await chezTheo.getByRole('tab', { name: 'Propriétaires' }).click();
  await expect(vue(chezTheo).locator('[data-accords]')).toContainText(/accepté par Alix/);
});

test('la personne au ménage : ses cartes, ses consignes, ses heures, et aucun montant', async ({ browser, s }) => {
  const { theo, agir, lien } = await remplir(s);
  await agir({ ou: 'taches', cle: 't1', valeur: { logement: T, texte: 'Racheter des ampoules' } });
  const { page, erreurs } = await entrer(browser, s, await lien('menage', 'nadia'));
  expect(page.url()).toMatch(/\/espace\/menage$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Bonjour Nadia');
  const main = page.locator('main');
  await expect(main.locator('[data-confirmer] > li')).toHaveCount(2);
  await expect(main).toContainText('Relever les stores.');
  await expect(main).toContainText('Racheter des ampoules');
  await expect(main).not.toContainText(/€|Airbnb|Booking|commission|marge|prix|prestataire|je commence/i);
  await main.locator('[data-confirmer] > li').filter({ hasText: 'Appartement Travertin' }).getByRole('button', { name: /^1.h.45/ }).click();
  await expect(annonce(page)).toContainText(/1.h.45/);
  await expect(main.locator('[data-mes-menages]')).toContainText(/Appartement Travertin.*1.h.45/s);
  await expect(main.locator('[data-mes-heures]')).toContainText(/1.ménage.*1.h.45/s);
  await expect.poll(async () => Object.values((await s.appeler('GET', 'etat', { cookie: theo })).corps.etat.menages)).toMatchObject([{ qui: ['nadia'], minutes: 105 }]);
  await main.getByRole('button', { name: /^Signaler/ }).click();
  await page.getByLabel('Chose à prévoir').fill('Verre cassé');
  await main.getByRole('button', { name: 'Envoyer à Théo et Kevin' }).click();
  await expect(main.locator('[data-taches]')).toContainText('Verre cassé');
  expect(erreurs).toEqual([]);
});

test('un prestataire, et son prix pour ce ménage-là : ajouté sur la carte, fixé, corrigé, compté', async ({ browser, s }) => {
  const { theo } = await remplir(s);
  const etat = async () => (await s.appeler('GET', 'etat', { cookie: theo })).corps.etat;
  const { page, contexte, erreurs } = await entrer(browser, s, s.jetons.theo);
  const cartes = vue(page).locator('[data-confirmer] > li');
  const carte = cartes.filter({ hasText: 'Appartement Travertin' });
  await expect(carte.getByRole('group', { name: /^Prix/ }), 'Théo ne coûte rien').toHaveCount(0);

  // Ajouté sans quitter la carte, et choisi tout seul à la place de Théo.
  await carte.getByRole('button', { name: /^Ajouter un prestataire/ }).click();
  await carte.getByLabel('Nom du prestataire').press('Enter');
  await expect(carte).toContainText('Écrivez un prénom, un nom ou une société.');
  // Ajouté par erreur : annulé, la carte repropose Théo et se note encore.
  await carte.getByLabel('Nom du prestataire').fill('Erreur');
  await carte.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await annonce(page).getByRole('button', { name: 'Annuler' }).click();
  await expect(carte.getByRole('checkbox', { name: 'Erreur' })).toHaveCount(0);
  await expect(carte.getByRole('checkbox', { name: 'Théo' })).toBeChecked();
  await carte.getByRole('button', { name: /^Ajouter un prestataire/ }).click();
  await carte.getByLabel('Nom du prestataire').fill('Azur Propreté');
  await carte.getByLabel('Nom du prestataire').press('Enter');
  await expect(carte.getByRole('checkbox', { name: 'Azur Propreté' })).toBeChecked();
  await expect(carte.getByRole('checkbox', { name: 'Théo' })).not.toBeChecked();

  // Le prix habituel d'abord ; un autre pour cette fois, à l'heure ou au ménage.
  const prix = carte.getByRole('group', { name: 'Prix d’Azur Propreté pour ce ménage' });
  await expect(prix.getByRole('radio', { name: /^Habituel.*28,00.€/ })).toBeChecked();
  await prix.getByRole('radio', { name: 'Prix fixe' }).check();
  await prix.getByLabel('Prix de ce ménage').fill('quarante');
  await carte.getByRole('button', { name: /^1.h.30/ }).click();
  await expect(prix).toContainText(/par exemple 45/);
  await expect(cartes, 'pas noté avec un prix illisible').toHaveCount(2);
  await prix.getByLabel('Prix de ce ménage').fill('62,50');
  const boite = new AxeBuilder({ page }).include('[data-confirmer]');
  expect((await boite.analyze()).violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target).join()}`)).toEqual([]);
  await carte.getByRole('button', { name: /^1.h.30/ }).click();
  await expect(annonce(page)).toContainText(/Azur Propreté, 1.h.30, 62,50.€/);
  const seul = async () => Object.values((await etat()).menages as Record<string, { qui: string[]; prix?: object }>)[0];
  await expect.poll(async () => (await seul())?.prix && Object.values((await seul()).prix!)).toEqual([{ mode: 'forfait', montant: 6250 }]);

  // Corrigé après coup, sans retoucher le temps passé.
  await page.getByRole('tab', { name: 'Ménages' }).click();
  const ligne = vue(page).locator('[data-menages-mois] > li').first();
  await expect(ligne).toContainText(/Azur Propreté.*62,50.€/s);
  await ligne.getByRole('button', { name: /^Corriger/ }).click();
  await expect(ligne.getByLabel('Prix de ce ménage')).toHaveValue('62,50');
  await ligne.getByRole('radio', { name: 'À l’heure' }).check();
  await ligne.getByLabel('Prix de l’heure').fill('20');
  await ligne.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(ligne).toContainText(/30,00.€.*20,00.€ de l’heure/s);
  await expect(vue(page).locator('[data-heures-mois]')).toContainText(/Azur Propreté.*1.h.30.*30,00.€/s);

  // Un ménage hors séjour a son prix lui aussi.
  const hors = vue(page).getByRole('form', { name: 'Ajouter un ménage hors séjour' });
  await hors.getByRole('checkbox', { name: 'Théo' }).uncheck();
  await hors.getByRole('checkbox', { name: 'Nadia' }).check();
  await expect(hors.getByRole('radio', { name: /^Habituel.*17,00.€ de l’heure/ })).toBeChecked();
  await hors.getByRole('radio', { name: 'Prix fixe' }).check();
  await hors.getByRole('button', { name: 'Noter ce ménage' }).click();
  await expect(hors).toContainText(/par exemple 45/);
  await hors.getByLabel('Prix de ce ménage').fill('90');
  await hors.getByRole('button', { name: 'Noter ce ménage' }).click();
  await expect(annonce(page)).toContainText(/Nadia, 2.h, 90,00.€/);
  await expect(vue(page).locator('[data-heures-mois]')).toContainText(/Nadia.*2.h.*90,00.€/s);
  await expect(hors.getByLabel('Prix de ce ménage'), 'le prix ne sert qu’une fois').toHaveCount(0);
  expect(Object.values((await etat()).hors as Record<string, { prix: object }>)[0].prix).toEqual({ nadia: { mode: 'forfait', montant: 9000 } });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(erreurs).toEqual([]);
  await contexte.close();
});

test('chacun son écran : une page qui n’est pas la sienne ramène chez soi, et un accès coupé ferme tout', async ({ browser, s }) => {
  const { theo, lien } = await remplir(s);
  const { page } = await entrer(browser, s, await lien('proprietaire', 'alix'));
  await page.goto(`${s.adresse}/espace/gestion`);
  await page.waitForURL(/\/espace\/proprietaire/);
  await page.goto(`${s.adresse}/espace/menage`);
  await page.waitForURL(/\/espace\/proprietaire/);
  await s.appeler('POST', 'acces', { cookie: theo, corps: { quoi: 'couper', cle: 'proprietaire-alix' } });
  await page.reload();
  await page.waitForURL(/\/espace$/);
});

test('un document déposé par Théo s’ouvre chez son propriétaire', async ({ browser, s }) => {
  const { lien } = await remplir(s);
  const { page: chezTheo } = await entrer(browser, s, s.jetons.theo, { largeur: 1280 });
  await chezTheo.getByRole('tab', { name: 'Propriétaires' }).click();
  const form = vue(chezTheo).getByRole('form', { name: 'Déposer un document' });
  await form.getByLabel(/^Fichier/).setInputFiles({ name: 'contrat.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 essai') });
  await form.getByRole('button', { name: 'Ajouter le document' }).click();
  await expect(vue(chezTheo).locator('[data-documents]')).toContainText('contrat.pdf');
  const { page } = await entrer(browser, s, await lien('proprietaire', 'alix'));
  const doc = page.locator('[data-panneau]:visible .documents').getByRole('link', { name: /contrat\.pdf/ });
  const recu = await page.request.get(s.adresse + (await doc.getAttribute('href')));
  expect(recu.status()).toBe(200);
  expect((await recu.body()).toString()).toContain('%PDF');
  const voisin = await entrer(browser, s, await lien('menage', 'nadia'));
  expect((await voisin.page.request.get(s.adresse + (await doc.getAttribute('href')))).status()).toBe(404);
});

test('se déconnecter efface la session de l’appareil', async ({ browser, s }) => {
  const { page } = await entrer(browser, s, s.jetons.theo);
  await page.getByRole('tab', { name: 'Réglages' }).click();
  await page.getByRole('button', { name: 'Se déconnecter de cet appareil' }).click();
  await page.waitForURL(/\/espace$/);
  await page.goto(`${s.adresse}/espace/gestion`);
  await page.waitForURL(/\/espace$/);
});

for (const largeur of [320, 390, 820, 1440]) {
  test(`espaces à ${largeur} px : accessibles, sans débordement, cibles assez grandes`, async ({ browser, page, s }) => {
    const { agir, lien } = await remplir(s);
    await agir({ ou: 'accords', cle: 'a1', valeur: { logement: T, objet: 'Remplacer le matelas', montant: 24900 } });
    const juger = async (p: Page, nom: string) => {
      await expect(p.locator('main')).toBeVisible();
      expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), nom).toBeLessThanOrEqual(0);
      const petites = await p.locator('main :is(button, .bouton, select, input:not([type=radio], [type=checkbox])):visible').evaluateAll((els) =>
        els.filter((el) => { const r = el.getBoundingClientRect(); return r.height < 43.5 || r.width < 34; }).map((el) => el.outerHTML.slice(0, 90)));
      expect(petites, nom).toEqual([]);
      const { violations } = await new AxeBuilder({ page: p }).include('main').analyze();
      expect(violations.map((v) => `${nom} ${v.id} ${v.nodes[0].target}`)).toEqual([]);
    };
    await page.setViewportSize({ width: largeur, height: 850 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`${s.adresse}/espace`);
    await expect(page.getByLabel(/lien/i)).toBeVisible();
    await juger(page, 'entrée');
    for (const [nom, jeton] of [['gestion', s.jetons.theo], ['propriétaire', await lien('proprietaire', 'dany')], ['ménage', await lien('menage', 'nadia')]]) {
      await juger((await entrer(browser, s, jeton, { largeur })).page, nom);
    }
  });
}

test('le pied de page du site public mène à l’espace, sans l’ouvrir aux moteurs', async ({ request, s }) => {
  const accueil = await (await request.get(`${s.adresse}/`)).text();
  expect(accueil).toMatch(/<a href="\/espace"[^>]*>Espace propriétaire<\/a>/);
  expect(await (await request.get(`${s.adresse}/sitemap-0.xml`)).text()).not.toContain('/espace');
  for (const vue of ['', '/gestion', '/menage', '/proprietaire']) {
    const page = await (await request.get(`${s.adresse}/espace${vue}`)).text();
    expect(page, vue).toMatch(/<meta name="robots" content="noindex/);
    expect(page, vue).not.toMatch(/rel="manifest"|secret-|airbnb\.com\/calendar|ical\.booking/);
  }
});

test('sur téléphone, l’en-tête des espaces laisse la place à l’outil', async ({ browser, s }) => {
  const { page, contexte } = await entrer(browser, s, s.jetons.theo);
  await expect(page.locator('.site-header__actions')).toBeHidden();
  await expect(page.locator('.site-header__menu')).toBeVisible();
  await page.evaluate(() => scrollTo(0, 900));
  await expect(page.locator('.site-header')).not.toBeInViewport();
  await contexte.close();
});

test('confidentialité et cookies : les espaces privés y sont expliqués', async ({ request, s }) => {
  const donnees = await (await request.get(`${s.adresse}/confidentialite`)).text();
  for (const mot of [/Espaces privés/, /Union européenne/, /Netlify/, /Airbnb et de Booking\.com/, /jamais le nom des voyageurs/]) expect(donnees).toMatch(mot);
  const cookies = await (await request.get(`${s.adresse}/cookies`)).text();
  for (const mot of [/90.jours/, /indispensable/, /se déconnecter/i]) expect(cookies).toMatch(mot);
});

test('gestion : tout se supprime d’un geste, et l’historique revient en arrière', async ({ browser, s }) => {
  const { theo, agir, lien } = await remplir(s);
  await agir({ ou: 'menages', cle: `${A}|2027-01-08`, valeur: { qui: ['nadia'], minutes: 60 } },
    { ou: 'depenses', cle: 'd1', valeur: { logement: T, date: '2027-01-11', libelle: 'Ampoules', ttc: 1290, tva: true, refacturee: true } },
    { ou: 'taches', cle: 'k1', valeur: { logement: T, texte: 'Racheter du café' } }, { ou: 'taches', cle: 'k2', valeur: { logement: T, texte: 'Changer le joint', fait: true } });
  const alix = await s.connecter(await lien('proprietaire', 'alix'));
  await s.appeler('POST', 'agir', { cookie: alix, corps: { actions: [{ ou: 'demandes', cle: 'q1', valeur: { logement: T, du: '2027-03-02', au: '2027-03-05', note: '' } }] } });
  await agir({ ou: 'demandes', cle: 'q1', valeur: { etat: 'faite' } });
  const etat = async () => (await s.appeler('GET', 'etat', { cookie: theo })).corps.etat;
  const { page, contexte, erreurs } = await entrer(browser, s, s.jetons.theo, { largeur: 1100 });

  // Sur l'écran d'accueil : le ménage noté cette semaine, la dépense, les choses à prévoir, faites ou non.
  const semaine = vue(page).locator('[data-notes]');
  await expect(semaine).toContainText('Studio Atelier');
  await semaine.getByRole('button', { name: /^Supprimer le ménage/ }).click();
  await expect(annonce(page)).toContainText('Ménage supprimé');
  await expect.poll(async () => Object.keys((await etat()).menages)).toEqual([]);
  await semaine.getByRole('button', { name: /^Supprimer Ampoules/ }).click();
  await vue(page).getByRole('button', { name: /^Supprimer Racheter du café/ }).click();
  await vue(page).getByText(/^Déjà fait/).click();
  await vue(page).getByRole('button', { name: /^Supprimer Changer le joint/ }).click();
  await expect.poll(async () => { const e = await etat(); return [...Object.keys(e.depenses), ...Object.keys(e.taches)]; }).toEqual([]);

  // Dates d'un propriétaire déjà fermées : supprimées, avec le rappel de les rouvrir.
  await page.getByRole('tab', { name: 'Propriétaires' }).click();
  const dates = vue(page).locator('[data-dates]');
  await expect(dates).toContainText(/2 mars.*5 mars/);
  await dates.getByRole('button', { name: /^Supprimer/ }).click();
  await expect(annonce(page)).toContainText(/rouvrez-les sur Airbnb et Booking/i);

  // Une personne ajoutée par erreur.
  await page.getByRole('tab', { name: 'Réglages' }).click();
  await vue(page).locator('[data-equipe-liste]').getByRole('button', { name: 'Supprimer Nadia' }).click();
  await vue(page).locator('[data-equipe-liste]').getByRole('button', { name: /confirmer/ }).click();
  await expect(vue(page).locator('[data-equipe-liste]')).not.toContainText('Nadia');

  // L'historique : la dernière ligne se défait, et le ménage supprimé revient tel quel.
  await vue(page).getByText(/^Historique/).click();
  const ligne = (texte: RegExp) => vue(page).locator('[data-historique] > li').filter({ hasText: texte });
  await ligne(/Personne supprimée.: Nadia/).getByRole('button', { name: /^Rétablir/ }).click();
  await expect(vue(page).locator('[data-equipe-liste]')).toContainText('Nadia');
  await ligne(/Ménage supprimé/).getByRole('button', { name: /^Rétablir/ }).click();
  await expect.poll(async () => (await etat()).menages[`${A}|2027-01-08`]?.minutes).toBe(60);
  // Une ligne dépassée par une plus récente n'a plus de bouton.
  await expect(ligne(/Ménage noté/).last().getByRole('button')).toHaveCount(0);
  expect(erreurs).toEqual([]);
  await contexte.close();
});

test('Théo gère et possède : il passe d’un espace à l’autre sans se reconnecter', async ({ browser, s }) => {
  const { agir, lien } = await remplir(s);
  await agir({ ou: 'proprietaires', cle: 'theo', valeur: { nom: 'Théo', email: '', telephone: '', logements: [T, A] } });
  const { page, contexte } = await entrer(browser, s, s.jetons.theo);
  await expect(page.getByRole('link', { name: 'Votre espace propriétaire' })).toHaveCount(0);
  await page.goto(`${s.adresse}/espace#${await lien('proprietaire', 'theo')}`);
  await page.waitForURL(/\/espace\/proprietaire/);
  await expect(page.locator('.espace__logements label')).toHaveCount(2);
  await expect(page.locator('[data-panneau]:visible .cal table').first()).toBeVisible();
  await page.getByRole('link', { name: 'Espace de gestion' }).click();
  await page.waitForURL(/\/espace\/gestion/);
  await expect(page.locator('[data-confirmer] > li')).toHaveCount(2);
  await page.getByRole('link', { name: 'Votre espace propriétaire' }).click();
  await page.waitForURL(/\/espace\/proprietaire/);
  await page.getByRole('button', { name: /Se déconnecter/ }).click();
  await page.waitForURL(/\/espace$/);
  await page.goto(`${s.adresse}/espace/gestion`);
  await page.waitForURL(/\/espace$/);
  await contexte.close();
});
