import { test, expect } from './fixtures';
import type { Locator, Page } from '@playwright/test';

// Photos d'un logement dans son arche : on voit qu'il y en a plusieurs, et comment passer de l'une à l'autre.

const ordinateur = { width: 1280, height: 800 };
const telephone = { width: 390, height: 844 };
const visite = (page: Page, nom = 'Appartement Travertin') => page.getByRole('group', { name: `Photos : ${nom}` });
const centrer = (el: Locator) => el.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));

/** Texte alternatif de la photo qui remplit l'arche, une fois chargée. */
const affichee = (photos: Locator) =>
  photos.locator('.cadre').evaluate((cadre) => {
    const c = cadre.getBoundingClientRect();
    const image = [...cadre.querySelectorAll('img')].find((img) => {
      const r = img.parentElement!.getBoundingClientRect();
      return Math.abs(r.left - c.left) < 2 && r.width > 0;
    });
    return image?.complete && image.naturalWidth > 0 ? image.alt : '';
  });

/** Textes visibles posés sur les photos (hors textes réservés aux lecteurs d'écran). */
const textesVus = (photos: Locator) =>
  photos.locator('p, span').evaluateAll((els) => els.filter((el) => el.checkVisibility() && el.getBoundingClientRect().width > 2 && el.textContent!.trim()).map((el) => el.textContent!.trim()));

for (const [taille, ecran] of Object.entries({ ordinateur, telephone })) {
  test(`${taille} : flèches visibles d’emblée dans l’arche, sans étiquette sur la photo`, async ({ page }) => {
    await page.setViewportSize(ecran);
    for (const chemin of ['/', '/logements', '/conciergerie-lunel']) {
      await page.goto(chemin);
      for (const nom of ['Appartement Travertin', 'Studio Atelier']) {
        const photos = visite(page, nom);
        await centrer(photos);
        const arche = (await photos.locator('.cadre').boundingBox())!;
        for (const sens of ['précédente', 'suivante']) {
          const fleche = photos.getByRole('button', { name: `Photo ${sens}` });
          await expect(fleche, `${chemin} ${nom}`).toBeVisible();
          const b = (await fleche.boundingBox())!;
          expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
          expect(b.x).toBeGreaterThanOrEqual(arche.x);
          expect(b.x + b.width).toBeLessThanOrEqual(arche.x + arche.width);
          expect(await fleche.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
        }
        expect(await textesVus(photos), `${chemin} ${nom} : rien d’écrit sur la photo`).toEqual([]);
      }
    }
  });
}

test('les flèches changent la photo sans quitter la page, et font le tour', async ({ page }) => {
  await page.setViewportSize(ordinateur);
  await page.goto('/logements');
  const photos = visite(page);
  await centrer(photos);
  await photos.getByRole('button', { name: 'Photo suivante' }).click();
  await expect.poll(() => affichee(photos)).toMatch(/^Séjour avec canapé/);
  await expect(photos.getByRole('status')).toHaveText(/^Photo 2 sur 12 : Séjour avec canapé/);
  await photos.getByRole('button', { name: 'Photo précédente' }).click();
  await expect.poll(() => affichee(photos)).toMatch(/^Vue du coin repas/);
  await photos.getByRole('button', { name: 'Photo précédente' }).click();
  await expect.poll(() => affichee(photos)).toMatch(/^Douche carrelée/);
  await expect(photos.getByRole('status')).toHaveText(/^Photo 12 sur 12/);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => affichee(photos)).toMatch(/^Vue du coin repas/);
  expect(new URL(page.url()).pathname).toBe('/logements');
});

test('la photo mène à la fiche, au clic comme avant', async ({ page }) => {
  await page.setViewportSize(ordinateur);
  await page.goto('/logements');
  const photos = visite(page);
  await centrer(photos);
  const b = (await photos.locator('.cadre').boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.4);
  await page.waitForURL('**/logements/appartement-travertin');
});

test('au doigt : glisser sur la photo passe à la suivante', async ({ browser }) => {
  const contexte = await browser.newContext({ viewport: telephone, isMobile: true, hasTouch: true });
  const page = await contexte.newPage();
  await page.addInitScript(() => localStorage.setItem('ss-acces', 'ok'));
  await page.goto('http://localhost:4321/');
  const photos = visite(page);
  await centrer(photos);
  await page.waitForTimeout(300);
  const b = (await photos.locator('.cadre').boundingBox())!;
  const cdp = await contexte.newCDPSession(page);
  const [x, y] = [b.x + b.width * 0.75, b.y + b.height * 0.35];
  const doigt = (type: 'touchStart' | 'touchMove' | 'touchEnd', dx = 0) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x - dx, y }] });
  await doigt('touchStart');
  for (let i = 1; i <= 12; i++) {
    await doigt('touchMove', i * 18);
    await page.waitForTimeout(16);
  }
  await doigt('touchEnd');
  await expect.poll(() => affichee(photos)).toMatch(/^Séjour avec canapé/);
  await expect(photos.getByRole('status')).toHaveText(/^Photo 2 sur 12/);
  expect(new URL(page.url()).pathname).toBe('/');
  await contexte.close();
});

test('accueil sur téléphone : un logement sous l’autre, en pleine largeur', async ({ page }) => {
  await page.setViewportSize(telephone);
  await page.goto('/');
  const cartes = page.locator('.selection .carte-logement');
  const [a, b] = [(await cartes.nth(0).boundingBox())!, (await cartes.nth(1).boundingBox())!];
  expect(b.y).toBeGreaterThan(a.y + a.height);
  expect(a.width).toBeGreaterThan(330);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('une seule fois par visite, la photo glisse un peu pour montrer la suivante', async ({ page }) => {
  await page.addInitScript(() => {
    const d = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      if ((args[1] as KeyframeAnimationOptions)?.id === 'invitation') (window as unknown as { invitations: number }).invitations = ((window as unknown as { invitations?: number }).invitations ?? 0) + 1;
      return d.apply(this, args);
    };
  });
  const invitations = () => page.evaluate(() => (window as unknown as { invitations?: number }).invitations ?? 0);
  await page.setViewportSize(telephone);
  await page.goto('/');
  await centrer(visite(page));
  await expect.poll(invitations, { timeout: 6000 }).toBeGreaterThan(0);
  await page.goto('/logements');
  await centrer(visite(page));
  await page.waitForTimeout(3000);
  expect(await invitations()).toBe(0);
});

test('mouvement réduit : pas d’invitation, la photo change d’un coup', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/logements');
  const photos = visite(page);
  await centrer(photos);
  await page.waitForTimeout(2500);
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.id === 'invitation').length)).toBe(0);
  await photos.getByRole('button', { name: 'Photo suivante' }).click();
  await expect.poll(() => affichee(photos)).toMatch(/^Séjour avec canapé/);
});

test('les autres photos ne se chargent pas toutes d’avance', async ({ page }) => {
  await page.setViewportSize(telephone);
  await page.goto('/logements');
  const photos = visite(page);
  await centrer(photos);
  await page.waitForTimeout(800);
  expect(await photos.locator('.cadre img').count()).toBeLessThanOrEqual(3);
});

test('sans JavaScript : la photo et son lien restent, sans flèches inertes', async ({ browser }) => {
  const contexte = await browser.newContext({ javaScriptEnabled: false, viewport: telephone });
  const page = await contexte.newPage();
  await page.goto('http://localhost:4322/logements');
  await expect(page.locator('.carte-logement .cadre img').first()).toBeVisible();
  await expect(page.locator('.visite__fleche:visible')).toHaveCount(0);
  await contexte.close();
});

test('fiche sur téléphone : la galerie a les mêmes flèches, sans étiquette', async ({ page }) => {
  await page.setViewportSize(telephone);
  await page.goto('/logements/appartement-travertin');
  const galerie = page.getByRole('group', { name: 'Photos : Appartement Travertin' });
  expect(await textesVus(galerie)).toEqual([]);
  await galerie.getByRole('button', { name: 'Photo suivante' }).click();
  await expect(galerie.getByRole('status')).toHaveText(/^Photo 2 sur 12/);
  await expect(page.locator('.visionneuse')).toBeHidden();
  await galerie.locator('.galerie__liste').evaluate((el) => el.scrollTo({ left: el.scrollWidth, behavior: 'instant' }));
  await expect(galerie.getByRole('status')).toHaveText(/^Photo 12 sur 12/);

  // Sur ordinateur, la mosaïque montre déjà cinq photos et le bouton « Voir les 12 photos ».
  await page.setViewportSize(ordinateur);
  await expect(galerie.locator('.visite__fleche').first()).toBeHidden();
  await expect(page.locator('.galerie__tout')).toBeVisible();
});

test('le disque « Voir » s’efface sur les flèches', async ({ page }) => {
  await page.setViewportSize(ordinateur);
  await page.goto('/logements');
  const photos = visite(page);
  await centrer(photos);
  const b = (await photos.locator('.cadre').boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await expect(page.locator('.disque-voir')).toHaveAttribute('data-visible', '');
  await photos.getByRole('button', { name: 'Photo suivante' }).hover();
  await expect(page.locator('.disque-voir')).not.toHaveAttribute('data-visible');
});

test('chaque photo remplit l’arche, une seule fois, sans laisser voir la suivante', async ({ page }) => {
  for (const largeur of [390, 393, 412, 1100, 1366]) {
    await page.setViewportSize({ width: largeur, height: 844 });
    await page.goto('/');
    const photos = visite(page);
    await centrer(photos);
    for (let i = 2; i <= 4; i++) {
      await photos.getByRole('button', { name: 'Photo suivante' }).click();
      await expect(photos.getByRole('status')).toHaveText(new RegExp(`^Photo ${i} sur 12`));
    }
    await expect.poll(() => affichee(photos)).toMatch(/^Cuisine/);
    const releve = await photos.locator('.cadre').evaluate((cadre) => ({
      parPlace: Math.max(...[...cadre.children].map((place) => place.querySelectorAll('img').length)),
      largeur: cadre.clientWidth,
      reste: cadre.getBoundingClientRect().width % 1,
      gauche: cadre.scrollLeft,
    }));
    expect(releve.parPlace, `${largeur} px : une image par place`).toBe(1);
    expect(releve.reste, `${largeur} px : arche en pixels entiers`).toBeCloseTo(0, 3);
    expect(releve.gauche).toBeCloseTo(releve.largeur * 3, 0);
  }
});

test('à la souris : tirer la photo passe à la suivante sans ouvrir la fiche', async ({ page }) => {
  await page.setViewportSize(ordinateur);
  await page.goto('/logements');
  const photos = visite(page);
  await centrer(photos);
  const b = (await photos.locator('.cadre').boundingBox())!;
  await page.mouse.move(b.x + b.width * 0.7, b.y + b.height * 0.35);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.2, b.y + b.height * 0.36, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => affichee(photos)).toMatch(/^Séjour avec canapé/);
  await page.waitForTimeout(700);
  expect(new URL(page.url()).pathname).toBe('/logements');
});

// L'arche « Je cherche un logement », tout en haut de l'accueil.
test.describe('accueil : l’arche des logements a les mêmes flèches', () => {
  const porte = (page: Page) => page.getByRole('group', { name: 'Photos de nos logements' });
  /** Texte alternatif de la photo que l'on voit (la dernière posée dans l'arche). */
  const vue = (page: Page) => porte(page).locator('.cadre').evaluate((cadre) => {
    const visibles = [...cadre.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth && i.closest('[data-vue]') !== null);
    return visibles.length === 1 ? visibles[0].alt : `${visibles.length} photos`;
  });

  for (const [taille, ecran] of Object.entries({ ordinateur, telephone, petit: { width: 320, height: 640 } })) {
    test(`${taille} : visibles, dans l’arche, à la bonne taille`, async ({ page }) => {
      await page.setViewportSize(ecran);
      await page.goto('/');
      const arche = (await porte(page).locator('.cadre').boundingBox())!;
      const boites = [];
      for (const sens of ['précédente', 'suivante']) {
        const fleche = porte(page).getByRole('button', { name: `Photo ${sens}` });
        await expect(fleche).toBeVisible();
        const b = (await fleche.boundingBox())!;
        expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
        expect(b.x).toBeGreaterThanOrEqual(arche.x);
        expect(b.x + b.width).toBeLessThanOrEqual(arche.x + arche.width);
        boites.push(b);
      }
      expect(boites[1].x - (boites[0].x + boites[0].width), 'les deux flèches restent séparées').toBeGreaterThanOrEqual(8);
    });
  }

  test('elles changent la photo sans ouvrir la page, et font le tour ; le reste de la porte y mène', async ({ page }) => {
    await page.setViewportSize(ordinateur);
    await page.goto('/');
    await page.waitForTimeout(2600);
    const suivante = porte(page).getByRole('button', { name: 'Photo suivante' });
    const vues = [await vue(page)];
    for (let i = 0; i < 4; i++) {
      await suivante.click();
      await expect.poll(() => vue(page)).not.toBe(vues.at(-1));
      vues.push(await vue(page));
    }
    expect(new Set(vues).size).toBe(5);
    await expect(porte(page).getByRole('status')).toHaveText(/^Photo 5 sur 5 : /);
    await suivante.click();
    await expect.poll(() => vue(page)).toBe(vues[0]);
    await porte(page).getByRole('button', { name: 'Photo précédente' }).click();
    await expect.poll(() => vue(page)).toBe(vues[4]);
    expect(new URL(page.url()).pathname).toBe('/');
    const titre = (await page.locator('.porte-entree--voyageur h2').boundingBox())!;
    await page.mouse.click(titre.x + titre.width / 2, titre.y + titre.height / 2);
    await expect(page).toHaveURL(/\/logements$/);
  });

  test('au doigt : glisser change la photo, toucher ouvre la page', async ({ browser }) => {
    const contexte = await browser.newContext({ viewport: telephone, isMobile: true, hasTouch: true });
    const page = await contexte.newPage();
    await page.addInitScript(() => localStorage.setItem('ss-acces', 'ok'));
    await page.goto('http://localhost:4321/');
    await page.waitForTimeout(2600);
    const avant = await vue(page);
    const b = (await porte(page).locator('.cadre').boundingBox())!;
    const cdp = await contexte.newCDPSession(page);
    const [x, y] = [b.x + b.width * 0.75, b.y + b.height * 0.25];
    const doigt = (type: 'touchStart' | 'touchMove' | 'touchEnd', dx = 0) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x - dx, y }] });
    await doigt('touchStart');
    for (let i = 1; i <= 8; i++) { await doigt('touchMove', i * 11); await page.waitForTimeout(16); }
    await doigt('touchEnd');
    await expect.poll(() => vue(page)).not.toBe(avant);
    expect(new URL(page.url()).pathname).toBe('/');
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height * 0.2);
    await expect(page).toHaveURL(/\/logements$/);
    await contexte.close();
  });

  test('les autres photos ne pèsent rien au chargement', async ({ page }) => {
    await page.setViewportSize(telephone);
    await page.goto('/');
    await page.waitForTimeout(800);
    expect(await porte(page).locator('img').count()).toBe(1);
  });
});
