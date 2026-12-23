import sharp from 'sharp';
import { test, expect, GUIDE_CLASSEMENT, GUIDE_COUT, PAGES, SLUGS, VILLES } from './fixtures';

const TOUTES = [...PAGES, '/404'];

/** Données structurées de la page, chaque bloc devant être un JSON valide. */
async function donneesStructurees(page: import('@playwright/test').Page) {
  const blocs = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocs.map((bloc) => JSON.parse(bloc) as Record<string, any>);
}

/** Dimensions d'une image servie, à partir de son URL publique ou de son chemin. */
async function dimensions(request: import('@playwright/test').APIRequestContext, adresse: string) {
  const reponse = await request.get(new URL(adresse, 'http://x').pathname);
  expect(reponse.status(), adresse).toBe(200);
  const { width, height } = await sharp(await reponse.body()).metadata();
  return { width, height };
}

test('titres et méta-descriptions : uniques, dans les longueurs recommandées', async ({ page }) => {
  const titres = new Map<string, string>();
  const descriptions = new Map<string, string>();
  for (const chemin of TOUTES) {
    await page.goto(chemin);
    const titre = await page.title();
    const description = (await page.locator('meta[name="description"]').getAttribute('content')) ?? '';
    expect(titre.length, `${chemin} : titre « ${titre} »`).toBeLessThanOrEqual(60);
    expect(description.length, `${chemin} : description`).toBeGreaterThanOrEqual(70);
    expect(description.length, `${chemin} : description`).toBeLessThanOrEqual(155);
    expect(titres.get(titre), `${chemin} : titre déjà pris`).toBeUndefined();
    expect(descriptions.get(description), `${chemin} : description déjà prise`).toBeUndefined();
    titres.set(titre, chemin);
    descriptions.set(description, chemin);
  }
});

test('les titres reprennent les expressions locales du cahier des charges', async ({ page }) => {
  const attendus: Record<string, RegExp> = {
    '/': /^Conciergerie à Montpellier/,
    '/conciergerie-montpellier': /^Conciergerie Airbnb à Montpellier/,
    '/conciergerie-lunel': /^Conciergerie à Lunel/,
    '/conciergerie-la-grande-motte': /^Conciergerie à La Grande-Motte/,
    '/conciergerie-nimes': /^Conciergerie Airbnb à Nîmes/,
    '/conciergerie-palavas-les-flots': /^Conciergerie à Palavas-les-Flots/,
    '/conciergerie-uzes': /^Conciergerie à Uzès/,
    '/proprietaires': /^Gestion de location saisonnière Montpellier/,
    '/logements': /^Location courte durée près de Montpellier/,
  };
  for (const [chemin, motif] of Object.entries(attendus)) {
    await page.goto(chemin);
    expect(await page.title()).toMatch(motif);
  }
});

test('accueil et contact : fiche LocalBusiness avec le siège à Lunel et la zone desservie', async ({ page }) => {
  for (const chemin of ['/', '/contact']) {
    await page.goto(chemin);
    const entreprise = (await donneesStructurees(page)).find((d) => d['@type'] === 'LocalBusiness');
    expect(entreprise, chemin).toBeTruthy();
    expect(entreprise!['@context']).toBe('https://schema.org');
    expect(entreprise!.name).toBe('Conciergerie Sud Signature');
    expect(entreprise!.alternateName).toBe('Sud Signature');
    expect(entreprise!.telephone).toBe('+33 7 69 47 38 01');
    expect(entreprise!.email).toBe('conciergeriesudsignature@gmail.com');
    const villes = (entreprise!.areaServed as { name: string }[]).map((v) => v.name);
    expect(villes).toEqual(expect.arrayContaining(['Montpellier', 'Nîmes', 'Alès']));
    expect(entreprise!.address.addressLocality).toBe('Lunel');
    expect(entreprise!.address.streetAddress).toBe('47 cours Gabriel Péri');
    expect(entreprise!.address.postalCode).toBe('34400');
    expect(entreprise!.hasOfferCatalog.itemListElement).toHaveLength(6);
  }
});

test('pages locales : un service de conciergerie rattaché à l’entreprise et à sa commune', async ({ page }) => {
  for (const [chemin, ville] of Object.entries(VILLES)) {
    await page.goto(chemin);
    const service = (await donneesStructurees(page)).find((d) => d['@type'] === 'Service');
    expect(service, chemin).toBeTruthy();
    expect(service!.areaServed.name).toBe(ville);
    expect(service!.provider['@id']).toMatch(/\/#entreprise$/);
    expect(service!.provider.name).toBe('Conciergerie Sud Signature');
  }
});

test('pages intérieures : un BreadcrumbList fidèle au fil d’Ariane affiché', async ({ page }) => {
  for (const chemin of PAGES.filter((p) => !['/', '/merci'].includes(p))) {
    await page.goto(chemin);
    const visibles = await page.locator('nav.fil li').allTextContents();
    expect(visibles.length, chemin).toBeGreaterThanOrEqual(2);
    const fil = (await donneesStructurees(page)).find((d) => d['@type'] === 'BreadcrumbList');
    expect(fil, chemin).toBeTruthy();
    const elements = fil!.itemListElement as { position: number; name: string; item: string }[];
    expect(elements.map((e) => e.name)).toEqual(visibles.map((t) => t.trim()));
    expect(elements.map((e) => e.position)).toEqual(visibles.map((_, i) => i + 1));
    const canonique = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(elements.at(-1)!.item).toBe(canonique);
    for (const e of elements) expect(e.item).toMatch(/^https:\/\//);
  }
});

for (const slug of SLUGS) {
  test(`fiche ${slug} : Accommodation fidèle à la page, images servies`, async ({ page, request }) => {
    await page.goto(`/logements/${slug}`);
    const hebergement = (await donneesStructurees(page)).find((d) => d['@type'] === 'Accommodation');
    expect(hebergement).toBeTruthy();
    expect(hebergement!.address.addressLocality).toBe('Lunel');
    expect(hebergement!.name).toBe((await page.locator('h1').textContent())!.trim());
    const voyageurs = await page.locator('.fiche__caracteristiques li').first().textContent();
    expect(voyageurs).toContain(String(hebergement!.occupancy.maxValue));
    expect(hebergement!.amenityFeature.length).toBeGreaterThan(3);
    expect(hebergement!.image.length).toBeGreaterThanOrEqual(3);
    for (const image of hebergement!.image) await dimensions(request, image);
  });

  test(`fiche ${slug} : image de partage propre au logement, en 1200 × 630`, async ({ page, request }) => {
    await page.goto(`/logements/${slug}`);
    const image = (await page.locator('meta[property="og:image"]').getAttribute('content'))!;
    expect(new URL(image).pathname).not.toBe('/og-image.jpg');
    expect(await dimensions(request, image)).toEqual({ width: 1200, height: 630 });
  });
}

test('chaque page à partager a sa propre image, décrite, légère et en 1200 × 630', async ({ page, request }) => {
  const discretes = ['/mentions-legales', '/confidentialite', '/cookies', '/merci'];
  const vues = new Map<string, string>();
  for (const chemin of PAGES.filter((p) => !discretes.includes(p))) {
    await page.goto(chemin);
    const image = new URL((await page.locator('meta[property="og:image"]').getAttribute('content'))!).pathname;
    expect(vues.get(image), `${chemin} : image déjà prise`).toBeUndefined();
    vues.set(image, chemin);
    expect(await dimensions(request, image), chemin).toEqual({ width: 1200, height: 630 });
    // WhatsApp ignore les aperçus trop lourds.
    expect((await (await request.get(image)).body()).length, chemin).toBeLessThan(300_000);
    const alt = await page.locator('meta[property="og:image:alt"]').getAttribute('content');
    expect(alt!.length, chemin).toBeGreaterThan(15);
  }
});

test('guides : l’image des données structurées est celle du partage', async ({ page }) => {
  for (const chemin of [GUIDE_CLASSEMENT, GUIDE_COUT]) {
    await page.goto(chemin);
    const guide = (await donneesStructurees(page)).find((d) => d['@type'] === 'Article');
    expect(guide!.image).toBe(await page.locator('meta[property="og:image"]').getAttribute('content'));
  }
});

test('image de partage par défaut en 1200 × 630', async ({ request }) => {
  expect(await dimensions(request, '/og-image.jpg')).toEqual({ width: 1200, height: 630 });
});

test('sitemap : toutes les pages publiques, sans merci ni 404', async ({ request }) => {
  const index = await (await request.get('/sitemap-index.xml')).text();
  const sitemaps = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(sitemaps.length).toBeGreaterThan(0);
  const chemins: string[] = [];
  for (const sitemap of sitemaps) {
    const xml = await (await request.get(sitemap)).text();
    chemins.push(...[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname));
  }
  expect(new Set(chemins)).toEqual(new Set(PAGES.filter((p) => p !== '/merci')));
});

test('robots.txt de maquette : rien n’est exploré', async ({ request }) => {
  const reponse = await request.get('/robots.txt');
  expect(reponse.status()).toBe(200);
  expect(await reponse.text()).toMatch(/^User-agent: \*\s*$[\s\S]*^Disallow: \/\s*$/m);
});

test('aucun crédit photo sous les images ni en pied de page : ils sont dans les mentions légales', async ({ page }) => {
  for (const chemin of TOUTES.filter((p) => p !== '/mentions-legales')) {
    await page.goto(chemin);
    expect(await page.locator('body').textContent(), chemin).not.toMatch(/Unsplash|Photos? d.ambiance/);
  }
});
