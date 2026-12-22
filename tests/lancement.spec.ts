// Version de lancement (LANCEMENT=1), construite à part dans dist-lancement/ : voir docs/mise-en-ligne.md.
// Navigateur neuf, sans code d'accès mémorisé : ce que verra une première visite.
import { test, expect } from '@playwright/test';
import { PAGES } from './fixtures';

const DOMAINE = 'https://sudsignature.fr';
test.use({ baseURL: 'http://localhost:4322' });

for (const path of PAGES) {
  test(`lancement ${path} : ouverte, sans trace de maquette`, async ({ page }) => {
    const reponse = await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.porte, .bandeau-maquette, .provisoire, .a-completer')).toHaveCount(0);
    const html = await reponse!.text();
    const texte = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '').replace(/class="[^"]*"/g, '');
    expect(texte).not.toMatch(/maquette|provisoire|à compléter|en attente|code d’accès|netlify\.app/i);

    const indexable = path !== '/merci';
    await expect(page.locator('meta[name="robots"]')).toHaveCount(indexable ? 0 : 1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new URL(path, DOMAINE).href);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', new RegExp(`^${DOMAINE}/`));
  });
}

test('lancement : une page introuvable reste hors des moteurs', async ({ page }) => {
  await page.goto('/nulle-part');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

test('lancement : robots.txt et en-têtes ouvrent le site aux moteurs', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toMatch(/^Allow: \/$/m);
  expect(robots).not.toMatch(/Disallow/);
  expect(robots).toContain(`Sitemap: ${DOMAINE}/sitemap-index.xml`);
  expect(await (await request.get('/_headers')).text()).not.toMatch(/noindex/);
  expect(await (await request.get('/sitemap-0.xml')).text()).toContain(`<loc>${DOMAINE}/contact</loc>`);
});

test('maquette : l’en-tête HTTP interdit toujours l’indexation', async ({ request }) => {
  expect(await (await request.get('http://localhost:4321/_headers')).text()).toMatch(/^\/\*\n\s+X-Robots-Tag: noindex, nofollow$/m);
});
