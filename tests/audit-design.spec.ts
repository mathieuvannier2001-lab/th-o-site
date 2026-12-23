import { test, expect, PAGES } from './fixtures';
import type { Page } from '@playwright/test';

// Les huit points de l'audit design du 23 décembre 2026.

/** Photos affichées à cette taille d'écran, par nom de fichier source (« sejour-canape.Ab12.avif » → « sejour-canape »). */
const photos = (page: Page) =>
  page.locator('main img').evaluateAll((imgs) =>
    imgs.filter((img) => img.checkVisibility()).map((img) => ({
      nom: (img.getAttribute('src') ?? '').split('/').pop()!.split('.')[0],
      carte: !!img.closest('.carte-logement'),
      galerie: !!img.closest('.galerie, dialog'),
    })),
  );

test('photos : aucune répétition dans une page, et jamais plus de trois pages pour la même', async ({ page }) => {
  const pagesParPhoto = new Map<string, Set<string>>();
  for (const chemin of PAGES) {
    await page.goto(chemin);
    const liste = (await photos(page)).filter((p) => !p.galerie);
    const noms = liste.map((p) => p.nom);
    expect(noms.filter((n, i) => noms.indexOf(n) !== i), `doublons sur ${chemin}`).toEqual([]);
    for (const p of liste.filter((x) => !x.carte)) {
      pagesParPhoto.set(p.nom, (pagesParPhoto.get(p.nom) ?? new Set()).add(chemin));
    }
  }
  for (const [nom, ou] of pagesParPhoto) expect(ou.size, `${nom} : ${[...ou].join(', ')}`).toBeLessThanOrEqual(3);
});

test('accueil sur téléphone : aucune photo en double non plus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  // Toutes les lignes ouvertes : chaque service montre sa photo sur place, celle de la scène reste réservée aux ordinateurs.
  for (const bouton of (await page.locator('[data-section="services"] li button').all()).slice(1)) await bouton.click();
  await expect(page.locator('[data-section="services"] [aria-expanded="true"]')).toHaveCount(6);
  const noms = (await photos(page)).map((p) => p.nom);
  expect(noms.length).toBeGreaterThanOrEqual(8);
  expect(noms.filter((n, i) => noms.indexOf(n) !== i)).toEqual([]);
});

test('services : l’ouverture montre le studio, plus l’évier', async ({ page }) => {
  await page.goto('/services');
  expect((await photos(page))[0].nom).toBe('ambiance');
});

test('propriétaires : les avis et les logements gérés précèdent le formulaire d’étude', async ({ page }) => {
  await page.goto('/proprietaires');
  const avis = page.locator('main [data-section="avis"]');
  await expect(avis.locator('blockquote')).toHaveCount(4);
  await expect(avis.getByRole('link', { name: /logements que nous gérons/ })).toHaveAttribute('href', '/logements');
  const [a, f] = [(await avis.boundingBox())!, (await page.locator('#etude').boundingBox())!];
  expect(a.y).toBeLessThan(f.y);
});

test('textes de vente : plus de formules de contrat', async ({ page }) => {
  for (const chemin of ['/', '/services', '/proprietaires', '/conciergerie-montpellier']) {
    await page.goto(chemin);
    await expect(page.locator('main'), chemin).not.toContainText(/périmètre|lorsque pertinent|c’est pertinent|modalités définies|service est activé/);
  }
});

test('aucun lien collé au mot qui le précède ou qui le suit', async ({ page }) => {
  for (const chemin of PAGES) {
    await page.goto(chemin);
    const colles = await page.locator('main a, footer a').evaluateAll((liens) =>
      liens.flatMap((a) => {
        if (!getComputedStyle(a).display.startsWith('inline')) return [];
        const voisin = (n: Node | null) => (n?.nodeType === Node.TEXT_NODE ? n.textContent ?? '' : ' ');
        const avant = /[\p{L}\d.,;:!?»]$/u.test(voisin(a.previousSibling));
        const apres = /^[\p{L}\d]/u.test(voisin(a.nextSibling));
        return avant || apres ? [a.textContent!.trim()] : [];
      }),
    );
    expect(colles, chemin).toEqual([]);
  }
});

test.describe('téléphone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('les avis défilent à l’horizontale, avec flèches et compteur', async ({ page }) => {
    for (const chemin of ['/', '/proprietaires']) {
      await page.goto(chemin);
      const avis = page.locator('[data-section="avis"]');
      const cartes = avis.locator('.avis__carte');
      const [a, b] = [(await cartes.nth(0).boundingBox())!, (await cartes.nth(1).boundingBox())!];
      expect(Math.abs(a.y - b.y)).toBeLessThan(2);
      expect(a.x, 'la première carte garde la marge de la page').toBeGreaterThan(12);
      expect(b.x).toBeLessThan(390);
      expect((await avis.boundingBox())!.height).toBeLessThan(1150);
      await avis.getByRole('button', { name: 'Avis suivant' }).click();
      await expect(avis.locator('[aria-live="polite"]')).toHaveText(/Avis 2 sur 4/);
      await expect(avis.getByRole('button', { name: 'Avis précédent' })).toBeEnabled();
      await expect(avis.getByRole('list', { name: 'Avis des voyageurs' }), 'atteignable au clavier').toHaveAttribute('tabindex', '0');
    }
  });

  test('liens faciles à toucher : pied de page, communes, coordonnées', async ({ page }) => {
    await page.goto('/contact');
    for (const lien of await page.locator('.site-footer__contact a').all()) expect((await lien.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    for (const lien of await page.locator('.site-footer__liste a').all()) expect((await lien.boundingBox())!.height).toBeGreaterThanOrEqual(38);

    // Un appui au bord de la zone (icône, espace autour du nom) atteint bien le lien.
    const atteint = (selecteur: string, x: (r: DOMRect) => number, y: (r: DOMRect) => number) =>
      page.locator(selecteur).evaluateAll((els, [fx, fy]) => {
        const [px, py] = [new Function('r', `return (${fx})(r)`), new Function('r', `return (${fy})(r)`)];
        return els.map((el) => {
          el.scrollIntoView({ block: 'center', behavior: 'instant' });
          const r = el.getBoundingClientRect();
          return !!document.elementFromPoint(px(r), py(r))?.closest('a');
        });
      }, [x.toString(), y.toString()] as const);
    const lignes = await atteint('.coordonnees li', (r) => r.left + 12, (r) => r.top + 6);
    expect(lignes.length).toBeGreaterThan(3);
    expect(lignes.every(Boolean)).toBe(true);
    const communes = await atteint('.secteurs__nom a', (r) => r.left + 6, (r) => r.top - 6);
    expect(communes.length).toBeGreaterThan(3);
    expect(communes.every(Boolean)).toBe(true);
  });
});

test('« Découvrir aussi » avec un seul logement : la photo à gauche, le texte à droite', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/logements/appartement-travertin');
  const carte = page.locator('.fiche__autres .carte-logement');
  const photo = (await carte.locator('.cadre').boundingBox())!;
  const texte = (await carte.locator('.carte-logement__titre').boundingBox())!;
  expect(texte.x).toBeGreaterThan(photo.x + photo.width);
  expect(texte.y).toBeLessThan(photo.y + photo.height);
  expect((await carte.boundingBox())!.width).toBeGreaterThan(1000);
});

test('formulaires : la confidentialité s’ouvre dans un nouvel onglet, la saisie reste', async ({ page }) => {
  for (const chemin of ['/proprietaires', '/contact']) {
    await page.goto(chemin);
    const lien = page.locator('form a[href="/confidentialite"]');
    await expect(lien).toHaveAttribute('target', '_blank');
    await expect(lien).toContainText('nouvel onglet');
  }
});
