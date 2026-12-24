import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';

// Socle du mouvement : arches qui s'ouvrent, signature, transitions entre pages, garde-fous.

// L'arche cachée est un masque posé sur <picture> (voir src/styles/mouvement.css).
const masquesDesArches = (page: Page) =>
  page.locator('.cadre[data-revele] picture').evaluateAll((els) => els.map((el) => getComputedStyle(el).maskImage));

test('une arche hors de l’écran attend d’y entrer pour s’ouvrir', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const cadre = page.locator('.selection .carte-logement .cadre').first();
  await expect(cadre).toHaveAttribute('data-revele', 'arche');
  await page.waitForTimeout(300);
  await expect(cadre).not.toHaveClass(/est-revele/);
  await cadre.scrollIntoViewIfNeeded();
  await expect(cadre).toHaveClass(/est-revele/);
});

test('les portes de l’accueil gardent leur propre ouverture, avec une arche champagne tracée autour', async ({ page }) => {
  await page.goto('/');
  const traits = page.locator('.porte-entree__trait');
  await expect(traits).toHaveCount(2);
  for (const trait of await traits.all()) await expect(trait).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('.porte-entree .cadre[data-revele]')).toHaveCount(0);
});

test.describe('iPhone (390 px, défilement en surimpression)', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('les deux portes de l’accueil gardent leur lien sur une ligne, arches champagne bien séparées', async ({ page }) => {
    await page.goto('/');
    const mesures = await page.evaluate(() => {
      const liens = [...document.querySelectorAll<HTMLElement>('.porte-entree__lien')];
      const traits = [...document.querySelectorAll('.porte-entree__trait')].map((t) => t.getBoundingClientRect());
      return {
        lignes: liens.map((l) => Math.round(l.getBoundingClientRect().height / parseFloat(getComputedStyle(l).lineHeight))),
        ecart: traits[1].left - traits[0].right,
      };
    });
    expect(mesures.lignes).toEqual([1, 1]);
    expect(mesures.ecart, 'les deux arches ne se touchent pas').toBeGreaterThanOrEqual(6);
  });
});

test('la signature manuscrite s’écrit quand on l’atteint', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const signature = page.locator('.signature-manuscrite');
  await expect(signature).toHaveAttribute('data-revele', 'signature');
  await signature.scrollIntoViewIfNeeded();
  await expect(signature).toHaveClass(/est-revele/);
});

test('mouvement réduit : aucune arche n’est masquée, même hors de l’écran', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const masques = await masquesDesArches(page);
  expect(masques.length).toBeGreaterThan(1);
  for (const masque of masques) expect(masque).toBe('none');
});

test('si les scripts du site ne se chargent pas, les arches s’affichent au bout de 3 s', async ({ page }) => {
  await page.route((url) => url.pathname === '/', async (route) => {
    const reponse = await route.fetch();
    const html = (await reponse.text()).replace(/<script type="module"[\s\S]*?<\/script>/g, '');
    await route.fulfill({ response: reponse, body: html });
  });
  await page.route(/\/_astro\/.*\.js$/, (route) => route.abort());
  await page.goto('/');
  await page.waitForTimeout(3400);
  const masques = await masquesDesArches(page);
  expect(masques.length).toBeGreaterThan(1);
  for (const masque of masques) expect(masque).toBe('none');
});

test('transitions entre pages : la photo d’une carte et la première photo de sa fiche portent le même nom', async ({ page }) => {
  await page.goto('/logements');
  const noms = await page
    .locator('.carte-logement .cadre')
    .evaluateAll((els) => els.map((el) => getComputedStyle(el).viewTransitionName));
  expect(noms).toEqual(['photo-appartement-travertin', 'photo-studio-atelier']);

  await page.goto('/logements/appartement-travertin');
  const premiere = page.locator('.galerie__item').first().locator('.cadre');
  expect(await premiere.evaluate((el) => getComputedStyle(el).viewTransitionName)).toBe('photo-appartement-travertin');
  const tous = await page.evaluate(() =>
    [...document.querySelectorAll('*')].map((el) => getComputedStyle(el).viewTransitionName).filter((n) => n && n !== 'none'),
  );
  expect(new Set(tous).size, 'noms uniques sur la page').toBe(tous.length);
  expect(tous).toContain('entete');
});

test('transitions entre pages : l’autorisation est écrite dans la page, avant toute feuille de style externe', async ({ request }) => {
  // Lue trop tard, dans une feuille externe, le navigateur saute la transition environ une fois sur cinq.
  const html = await (await request.get('/a-propos')).text();
  const place = html.search(/<style>\s*@view-transition\s*\{\s*navigation:\s*auto/);
  expect(place).toBeGreaterThan(0);
  expect(place).toBeLessThan(html.indexOf('rel="stylesheet"'));
  expect(html).toMatch(/prefers-reduced-motion:\s*reduce\)\s*\{\s*@view-transition\s*\{\s*navigation:\s*none/);
});

test('arrivée par transition : les photos déjà à l’écran sont ouvertes d’emblée, sans rideau', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1600 });
  // Note chaque ouverture animée d'une photo de carte, dès la création de chaque page.
  await page.addInitScript(() => {
    (window as unknown as { rideaux: string[] }).rideaux = [];
    addEventListener('transitionrun', (e) => {
      const cible = e.target as Element;
      if (e.propertyName.includes('mask-position') && cible.closest('.carte-logement')) {
        (window as unknown as { rideaux: string[] }).rideaux.push(location.pathname);
      }
    });
  });
  await page.goto('/logements/appartement-travertin');
  await page.locator('.site-header a[href="/logements"]').first().click();
  await page.waitForURL('**/logements');
  // La première carte est à l'écran ; la seconde, plus bas, s'ouvrira en y arrivant.
  await expect(page.locator('.carte-logement .cadre').first()).toHaveClass(/est-revele/);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => (window as unknown as { rideaux: string[] }).rideaux)).toEqual([]);
});

test('arrivée sur une page reçue en deux fois : les cartes lues ensuite s’ouvrent aussi sans rideau', async ({ page }) => {
  // Petit serveur local : /logements arrive jusqu'à la fin de l'ouverture, puis le reste 0,6 s plus tard.
  const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg' };
  const serveur = createServer((requete, reponse) => {
    const chemin = decodeURIComponent(new URL(requete.url!, 'http://local').pathname);
    const fichier = ['', '.html'].map((fin) => join('dist', chemin + fin)).find((f) => existsSync(f) && statSync(f).isFile());
    if (!fichier) return void reponse.writeHead(404).end();
    reponse.writeHead(200, { 'content-type': types[extname(fichier)] ?? 'application/octet-stream' });
    const contenu = readFileSync(fichier);
    if (chemin !== '/logements') return void reponse.end(contenu);
    const coupe = contenu.indexOf('</section>', contenu.indexOf('id="ouverture"')) + '</section>'.length;
    reponse.write(contenu.subarray(0, coupe));
    setTimeout(() => reponse.end(contenu.subarray(coupe)), 600);
  });
  await new Promise<void>((pret) => serveur.listen(0, '127.0.0.1', pret));
  const adresse = `http://127.0.0.1:${(serveur.address() as AddressInfo).port}`;
  try {
    await page.setViewportSize({ width: 1280, height: 1600 });
    await page.addInitScript(() => {
      localStorage.setItem('ss-acces', 'ok');
      const w = window as unknown as { rideaux: number; lues: number };
      w.rideaux = 0;
      addEventListener('pagereveal', (e) => (w.lues = (e as any).viewTransition ? document.querySelectorAll('.carte-logement').length : -1));
      addEventListener('transitionrun', (e) => {
        if (e.propertyName.includes('mask-position') && (e.target as Element).closest('.carte-logement')) w.rideaux += 1;
      });
    });
    // Une photo lente : sans préparation, elle ouvrirait son rideau une fois la transition finie.
    await page.route(/\.(avif|webp|jpg)$/, async (route) => { await new Promise((f) => setTimeout(f, 500)); await route.continue(); });
    await page.goto(`${adresse}/a-propos`);
    await page.locator('.site-header a[href="/logements"]').first().click();
    await page.waitForURL('**/logements');
    await expect(page.locator('.carte-logement .cadre').first()).toHaveClass(/est-revele/);
    await page.waitForTimeout(400);
    const { lues, rideaux } = await page.evaluate(() => ({ lues: (window as any).lues, rideaux: (window as any).rideaux }));
    expect(lues, 'les cartes arrivent après le début de la transition').toBe(0);
    expect(rideaux).toBe(0);
  } finally {
    serveur.closeAllConnections();
    serveur.close();
  }
});

test('arrivée directe : les photos à l’écran s’ouvrent en rideau', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1600 });
  await page.addInitScript(() => {
    (window as unknown as { rideaux: number }).rideaux = 0;
    addEventListener('transitionrun', (e) => {
      if (e.propertyName.includes('mask-position') && (e.target as Element).closest('.carte-logement')) {
        (window as unknown as { rideaux: number }).rideaux += 1;
      }
    });
  });
  await page.goto('/logements');
  await expect(page.locator('.carte-logement .cadre').first()).toHaveClass(/est-revele/);
  await expect.poll(() => page.evaluate(() => (window as unknown as { rideaux: number }).rideaux)).toBeGreaterThan(0);
});

test('une arche attend que sa photo soit arrivée avant de s’ouvrir', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(/\.(avif|webp|jpe?g)$/, async (route) => {
    await new Promise((r) => setTimeout(r, 500));
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const cadre = page.locator('.selection .carte-logement .cadre').first();
  await cadre.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await expect(cadre).toHaveClass(/est-revele/);
  expect(await cadre.locator('img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
});

test('les photos encore cachées sous leur arche se préchargent comme les autres', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const cadre = page.locator('.selection .carte-logement .cadre').first();
  const image = cadre.locator('img');
  // La carte arrive bientôt : elle est encore un écran plus bas.
  await cadre.evaluate((el) => scrollTo({ top: el.getBoundingClientRect().top + scrollY - innerHeight - 500, behavior: 'instant' }));
  await expect(cadre).not.toHaveClass(/est-revele/);
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), { timeout: 4000 }).toBe(true);
});
