import { test, expect, PAGES, VILLES } from './fixtures';

test('accueil : accroche, sous-texte et deux portes d’entrée', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('L’excellence de la location courte et moyenne durée dans le Sud.');
  const ouverture = page.locator('[data-section="ouverture"]');
  await expect(ouverture).toContainText(
    'Sud Signature accompagne propriétaires et voyageurs avec une gestion personnalisée de locations saisonnières à Montpellier et ses alentours.',
  );
  await expect(ouverture.getByRole('heading', { name: 'Je suis propriétaire' })).toBeVisible();
  await expect(ouverture.getByRole('heading', { name: 'Je cherche un logement' })).toBeVisible();
  await expect(ouverture.getByRole('link', { name: 'Confier mon logement' })).toHaveAttribute('href', '/proprietaires');
  await expect(ouverture.getByRole('link', { name: 'Découvrir nos logements' })).toHaveAttribute('href', '/logements');
});

test('accueil : sections dans l’ordre du cahier des charges (§4.1)', async ({ page }) => {
  await page.goto('/');
  const ordre = await page.locator('main > [data-section]').evaluateAll((els) =>
    els.map((el) => (el as HTMLElement).dataset.section),
  );
  expect(ordre).toEqual(['ouverture', 'presentation', 'services', 'logements', 'pourquoi', 'zone', 'avis', 'contact']);
});

test('accueil : quatre avis réels, sourcés Airbnb, sans la remarque privée', async ({ page }) => {
  await page.goto('/');
  const avis = page.locator('[data-section="avis"]');
  await expect(avis.locator('blockquote')).toHaveCount(4);
  for (const prenom of ['Robin', 'Cyril', 'Mathilde', 'Agnes']) await expect(avis.getByText(prenom, { exact: true })).toBeVisible();
  await expect(avis).toContainText('Airbnb');
  await expect(avis.getByRole('link', { name: /Airbnb/ })).toHaveAttribute('href', 'https://www.airbnb.fr/rooms/1596893330031603386');
  await expect(avis.locator('.provisoire')).toHaveCount(0);
  await expect(avis).not.toContainText('plus tot');
});

// Zone confirmée le 2026-12-22 : autour de Montpellier, de Nîmes et d'Alès.
const COMMUNES = [
  'Montpellier', 'Palavas-les-Flots', 'La Grande-Motte', 'Mauguio', 'Lunel',
  'Nîmes', 'Sommières', 'Uzès', 'Aigues-Mortes', 'Alès', 'Anduze',
];

test('zone d’intervention : Montpellier, Nîmes et Alès partout, plus rien « à confirmer »', async ({ page }) => {
  await page.goto('/contact');
  const secteur = page.locator('section[aria-labelledby="secteur-titre"]');
  await expect(secteur.locator('.secteurs h3')).toHaveText([/Autour de Montpellier/, /Autour de Nîmes/, /Autour d’Alès/]);
  await expect(secteur.locator('.provisoire')).toHaveCount(0);
  await expect(secteur).toContainText('dans l’Hérault et le Gard');
  await expect(secteur.locator('.carte')).not.toContainText('À confirmer');
  const pied = page.locator('footer.site-footer');
  for (const ville of ['Montpellier', 'Nîmes', 'Alès']) await expect(pied.getByText(ville, { exact: true })).toBeVisible();
  await expect(pied.locator('.provisoire')).toHaveCount(0);
});

test('accueil : la carte de la zone relie Montpellier à sa page locale', async ({ page }) => {
  await page.goto('/');
  const zone = page.locator('[data-section="zone"]');
  for (const commune of COMMUNES) {
    await expect(zone.locator('.secteurs').getByText(commune, { exact: true })).toBeVisible();
    await expect(zone.locator(`.carte [data-commune="${commune}"]`)).toHaveCount(1);
  }
  await expect(zone.locator('.provisoire'), 'communes confirmées').toHaveCount(0);
  await expect(zone.getByRole('link', { name: /Montpellier/ }).first()).toHaveAttribute('href', '/conciergerie-montpellier');
});

test('propriétaires : accroche du cahier et ancre du formulaire d’étude', async ({ page }) => {
  await page.goto('/proprietaires');
  await expect(page.locator('h1')).toHaveText('Votre bien immobilier mérite une gestion à la hauteur de son potentiel.');
  await expect(page.locator('#etude')).toHaveCount(1);
  await expect(page.locator('main')).not.toContainText(/garanti|€ par mois|revenus de \d/i);
});

test('logements : une carte par logement, situé à Lunel', async ({ page }) => {
  await page.goto('/logements');
  const cartes = page.locator('main article.carte-logement');
  await expect(cartes).toHaveCount(2);
  for (const carte of await cartes.all()) {
    await expect(carte.locator('.carte-logement__lieu')).toContainText('Lunel');
    await expect(carte.getByRole('link').first()).toHaveAttribute('href', /^\/logements\/[a-z-]+$/);
  }
  await expect(page.locator('main .provisoire')).toHaveCount(0);
});

test('services : les cinq prestations du cahier dans l’ordre, puis le conseil demandé par Théo', async ({ page }) => {
  await page.goto('/services');
  const titres = await page.locator('main h2').allTextContents();
  const attendus = ['Commercialisation', 'Gestion des réservations', 'Accueil voyageurs', 'Entretien', 'Optimisation tarifaire', 'Conseil et accompagnement'];
  const trouves = titres.map((t) => t.trim()).filter((t) => attendus.includes(t));
  expect(trouves).toEqual(attendus);
});

test('à propos : Théo et Kevin, co-gérants, avec leur présentation', async ({ page }) => {
  await page.goto('/a-propos');
  const associes = page.locator('.associe');
  await expect(associes).toHaveCount(2);
  await expect(associes.nth(0)).toContainText('Théo Garidel');
  await expect(associes.nth(1)).toContainText('Kevin Boyer');
  for (const associe of await associes.all()) await expect(associe).toContainText('Co-gérant');
  await expect(page.locator('main')).toContainText('deux co-gérants passionnés par l’immobilier, l’accueil et le sens du service');
  await expect(page.locator('main')).not.toContainText(/à fournir|à valider/);
});

test('propriétaires : loyers versés directement, réponse sous 24 à 48 h, démarches de classement', async ({ page }) => {
  await page.goto('/proprietaires');
  const main = page.locator('main');
  await expect(main).toContainText('Qui encaisse les loyers ?');
  await expect(main).toContainText('nous ne les encaissons jamais à votre place');
  await expect(main.locator('#etude')).toContainText('24 à 48 h');
  await expect(main).toContainText('classement');
  await expect(main.locator('.provisoire')).toHaveCount(0);
  await page.goto('/merci');
  await expect(page.locator('main')).toContainText('24 à 48 h');
});

test('Instagram n’existe pas encore : aucun lien ni mention', async ({ page }) => {
  for (const chemin of PAGES) {
    await page.goto(chemin);
    expect((await page.content()).toLowerCase(), chemin).not.toContain('instagram');
  }
});

test('contact : coordonnées, adresse du siège et communes desservies', async ({ page }) => {
  await page.goto('/contact');
  const main = page.locator('main');
  const coordonnees = main.locator('.coordonnees');
  await expect(coordonnees.getByText('Téléphone de Théo')).toBeVisible();
  await expect(coordonnees.getByRole('link', { name: '07 69 47 38 01' })).toHaveAttribute('href', 'tel:+33769473801');
  await expect(coordonnees.getByText('Téléphone de Kevin')).toBeVisible();
  await expect(coordonnees.getByRole('link', { name: '06 35 37 01 85' })).toHaveAttribute('href', 'tel:+33635370185');
  await expect(coordonnees.getByRole('link', { name: 'conciergeriesudsignature@gmail.com' })).toHaveAttribute('href', 'mailto:conciergeriesudsignature@gmail.com');
  await expect(coordonnees.locator('.provisoire'), 'coordonnées définitives').toHaveCount(0);
  await expect(main.getByRole('link', { name: /WhatsApp/ })).toBeVisible();
  await expect(coordonnees.getByRole('link', { name: '47 cours Gabriel Péri, 34400 Lunel' })).toHaveAttribute('href', /google\.com\/maps/);
  await expect(main.getByText('Palavas-les-Flots').first()).toBeVisible();
});

test('pages locales : titre, étude et commune mise en avant sur la carte', async ({ page }) => {
  for (const [chemin, ville] of Object.entries(VILLES)) {
    await page.goto(chemin);
    await expect(page.locator('h1')).toHaveText(new RegExp(`^Conciergerie .*${ville}$`));
    await expect(page.locator('main').getByRole('link', { name: /Demander une étude/ }).first()).toHaveAttribute('href', '/proprietaires#etude');
    await expect(page.locator('main .carte .carte__commune--accent')).toHaveAttribute('data-commune', ville);
    await expect(page.locator('main')).not.toContainText(/garanti|€ par mois|revenus de \d/i);
  }
});

test('pages locales : chacune a son propre contenu', async ({ page }) => {
  const vus = new Map<string, string>();
  for (const chemin of Object.keys(VILLES)) {
    await page.goto(chemin);
    const textes = await page.locator('main .reperes dd, main .faq p, main .entete-page .lead').allTextContents();
    expect(textes.length, chemin).toBeGreaterThanOrEqual(7);
    for (const texte of textes) {
      expect(vus.get(texte), `${chemin} : « ${texte} »`).toBeUndefined();
      vus.set(texte, chemin);
    }
  }
});

test('page Lunel : les deux logements, les avis et le siège', async ({ page }) => {
  await page.goto('/conciergerie-lunel');
  await expect(page.locator('main article.carte-logement')).toHaveCount(2);
  await expect(page.locator('main .avis__carte')).toHaveCount(4);
  await expect(page.locator('main')).toContainText('47 cours Gabriel Péri');
});

test('chaque commune qui a sa page y mène depuis la zone et le pied de page', async ({ page }) => {
  await page.goto('/');
  for (const [chemin, ville] of Object.entries(VILLES)) {
    await expect(page.locator('[data-section="zone"] .secteurs').getByRole('link', { name: ville, exact: true })).toHaveAttribute('href', chemin);
    await expect(page.locator('footer.site-footer').getByRole('link', { name: ville, exact: true })).toHaveAttribute('href', chemin);
  }
});

test('le numéro d’enregistrement n’est pas annoncé comme déjà obligatoire partout', async ({ page }) => {
  await page.goto('/proprietaires');
  await expect(page.locator('main .faq')).not.toContainText('toutes les communes depuis mai 2026');
});

test('une adresse inconnue renvoie la page 404', async ({ page }) => {
  const reponse = await page.goto('/page-inconnue');
  expect(reponse?.status()).toBe(404);
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('main').getByRole('link', { name: /accueil/i })).toHaveAttribute('href', '/');
});

test('tous les liens internes mènent à une page existante', async ({ page, request }) => {
  const cibles = new Set<string>();
  for (const chemin of PAGES) {
    await page.goto(chemin);
    const liens = await page.locator('a[href^="/"]').evaluateAll((els) => els.map((a) => a.getAttribute('href') ?? ''));
    for (const href of liens) if (!href.startsWith('//')) cibles.add(href.split('#')[0].split('?')[0] || '/');
  }
  expect(cibles.size).toBeGreaterThan(10);
  for (const cible of cibles) {
    const reponse = await request.get(cible);
    expect(reponse.status(), `lien ${cible}`).toBe(200);
  }
});

test('nom officiel « Conciergerie Sud Signature » : pied de page et mentions légales, avec les coordonnées', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.site-footer__bas')).toContainText('© 2026 Conciergerie Sud Signature');
  await page.goto('/mentions-legales');
  const editeur = page.locator('main');
  // Avant l'immatriculation, la société n'existe pas encore : les deux associés éditent le site pour elle.
  await expect(editeur).toContainText(/Site édité par Théo Garidel et Kevin Boyer pour le compte de Conciergerie Sud Signature, SARL au capital de 7\s500\s€ en cours d’immatriculation/);
  await expect(editeur).toContainText('47 cours Gabriel Péri, 34400 Lunel');
  await expect(editeur).toContainText('Théo Garidel et Kevin Boyer, co-gérants');
  await expect(editeur).toContainText('Netlify, Inc., 101 2nd Street, San Francisco, CA 94105, États-Unis');
  await expect(editeur.getByRole('link', { name: '+1 415 323 3482' })).toHaveAttribute('href', 'tel:+14153233482');
  await expect(editeur.getByRole('link', { name: '07 69 47 38 01' })).toHaveAttribute('href', 'tel:+33769473801');
  await expect(editeur.getByRole('link', { name: 'conciergeriesudsignature@gmail.com' })).toHaveAttribute('href', 'mailto:conciergeriesudsignature@gmail.com');
});

test('confidentialité : tous ceux qui reçoivent les demandes sont cités', async ({ page }) => {
  await page.goto('/confidentialite');
  await expect(page.locator('main')).toContainText('Les associés de Sud Signature, la personne qui gère le site pour eux et le prestataire technique qui reçoit les formulaires (Netlify)');
});

test('numéros : chaque appel ou WhatsApp joint Théo, la ligne de Kevin ne figure que sur la page Contact', async ({ page }) => {
  const theo = '33769473801';
  const kevin = '33635370185';
  const hebergeur = '14153233482'; // Netlify, obligatoire dans les mentions légales
  let verifies = 0;
  for (const chemin of PAGES) {
    await page.goto(chemin);
    const liens = await page.locator('a[href^="tel:"], a[href*="wa.me/"]').evaluateAll((els) =>
      els.map((el) => ({ href: (el as HTMLAnchorElement).href, demo: el.hasAttribute('data-demo') })),
    );
    const permis = chemin === '/contact' ? [theo, kevin] : chemin === '/mentions-legales' ? [theo, hebergeur] : [theo];
    for (const { href, demo } of liens) {
      const numero = href.startsWith('tel:') ? href.slice(4).replace(/^\+/, '') : new URL(href).pathname.slice(1);
      expect(permis, `${chemin} : ${href}`).toContain(numero);
      expect(demo, `${chemin} : ${href} doit appeler pour de vrai`).toBe(false);
      verifies++;
    }
  }
  expect(verifies).toBeGreaterThan(PAGES.length);
});
