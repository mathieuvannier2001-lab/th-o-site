import { test, expect, PAGES } from './fixtures';
import type { Page } from '@playwright/test';

// Corrections de l'étape 3 et de l'audit UI/UX (voir docs/superpowers/specs/…-finitions-premium-design.md).

for (const largeur of [768, 1024]) {
  test(`à ${largeur} px, l’en-tête tient sur une rangée avec des boutons à leur taille`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 900 });
    await page.goto('/');
    const entete = page.locator('header.site-header');
    expect((await entete.boundingBox())!.height).toBeLessThan(80);
    for (const nom of ['Confier mon logement', 'Réserver']) {
      const bouton = entete.getByRole('link', { name: nom, exact: true });
      await expect(bouton).toBeVisible();
      expect((await bouton.boundingBox())!.width, nom).toBeLessThan(260);
    }
    await expect(entete.getByRole('button', { name: 'Menu' })).toBeVisible();
  });
}

test('visionneuse ouverte : la page derrière ne défile pas, puis défile de nouveau à la fermeture', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/logements/appartement-travertin');
  await page.locator('.galerie__bouton').first().click();
  await expect(page.getByRole('dialog', { name: /Photos/ })).toBeVisible();
  const avant = await page.evaluate(() => window.scrollY);
  await page.mouse.move(195, 420);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.scrollY)).toBe(avant);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: /Photos/ })).toBeHidden();
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(avant);
});

test('e-mail : chaque lien écrit à conciergeriesudsignature@gmail.com, le formulaire reste joignable à #ecrire', async ({ page }) => {
  for (const chemin of ['/', '/contact', '/proprietaires']) {
    await page.goto(chemin);
    const liens = page.getByRole('link', { name: /conciergeriesudsignature@gmail\.com/ });
    expect(await liens.count(), chemin).toBeGreaterThan(0);
    for (const lien of await liens.all()) {
      await expect(lien).toHaveAttribute('href', 'mailto:conciergeriesudsignature@gmail.com');
      await expect(lien).not.toHaveAttribute('data-demo');
    }
  }
  await page.goto('/contact#ecrire');
  await expect(page.locator('#ecrire')).toBeInViewport();
});

/** Le bouton WhatsApp est-il affiché et posé sur un bouton, un champ ou une case du site ? */
async function chevauchements(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const fab = document.querySelector<HTMLElement>('.whatsapp-flottant');
    if (!fab) return [];
    const style = getComputedStyle(fab);
    if (style.visibility === 'hidden' || Number(style.opacity) < 0.5) return [];
    const f = fab.getBoundingClientRect();
    const controles = document.querySelectorAll<HTMLElement>('.bouton, button, input:not([type="hidden"]), select, textarea, .choix');
    return [...controles]
      .filter((el) => !fab.contains(el) && el.offsetParent !== null && !el.closest('[hidden], dialog:not([open])'))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        // Une grande surface cliquable (photo de galerie) reste utilisable si un coin est couvert.
        if (r.width > 240 && r.height > 160) return false;
        return r.width > 0 && r.left < f.right && r.right > f.left && r.top < f.bottom && r.bottom > f.top;
      })
      .map((el) => (el.textContent ?? el.getAttribute('name') ?? el.tagName).trim().slice(0, 40));
  });
}

for (const { chemin, largeur, hauteur } of [
  { chemin: '/', largeur: 1024, hauteur: 768 },
  { chemin: '/proprietaires', largeur: 390, hauteur: 844 },
  { chemin: '/logements/appartement-travertin', largeur: 390, hauteur: 844 },
  { chemin: '/contact', largeur: 1024, hauteur: 768 },
]) {
  test(`${chemin} à ${largeur} px : le bouton WhatsApp ne recouvre jamais un bouton ni un champ`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: largeur, height: hauteur });
    await page.goto(chemin);
    const hauteurPage = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < hauteurPage; y += 380) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
      await page.waitForTimeout(320);
      expect(await chevauchements(page), `défilement ${y}`).toEqual([]);
    }
  });
}

test('bouton WhatsApp : visible au fil d’une page, effacé quand le formulaire d’étude est à l’écran', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/proprietaires');
  const bouton = page.locator('.whatsapp-flottant');
  await page.evaluate(() => window.scrollTo({ top: 1200, behavior: 'instant' }));
  await expect(bouton).toBeVisible();
  await page.locator('form[name="etude-proprietaire"]').evaluate((form) => form.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect(bouton).toBeHidden();
});

test('typographie française : espaces insécables avant ? ! ; : et à l’intérieur des guillemets', async ({ page }) => {
  for (const chemin of [...PAGES, '/404']) {
    await page.goto(chemin);
    const fautes = await page.evaluate(() => {
      const motif = / [?!;:»]|« /;
      const trouvees: string[] = [];
      const parcours = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (parcours.nextNode()) {
        const noeud = parcours.currentNode;
        if (noeud.parentElement?.closest('script, style, noscript')) continue;
        const texte = noeud.textContent ?? '';
        if (motif.test(texte)) trouvees.push(texte.trim().slice(0, 70));
      }
      for (const el of document.querySelectorAll<HTMLElement>('[data-demo]')) {
        if (motif.test(el.dataset.demo ?? '')) trouvees.push(`data-demo : ${el.dataset.demo?.slice(0, 60)}`);
      }
      return trouvees;
    });
    expect(fautes, chemin).toEqual([]);
  }
});

test('à 768 px, « Pourquoi choisir » range ses quatre raisons deux par deux, sans vide', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('/');
  const x = await page.locator('[data-section="pourquoi"] .arcade__arche').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().x)));
  expect(x).toHaveLength(4);
  expect(x[1]).toBeGreaterThan(x[0] + 200);
  expect([x[2], x[3]]).toEqual([x[0], x[1]]);
});
