import { test, expect } from './fixtures';
import type { Locator, Page } from '@playwright/test';

// En-tête compact au défilement (téléphone) et menu plein écran « de nuit ».
// Cahier §3 : « Confier mon logement » et « Réserver » restent visibles dans l'en-tête.

const entierementVisible = async (page: Page, element: Locator) => {
  const boite = await element.boundingBox();
  const hauteur = page.viewportSize()!.height;
  return !!boite && boite.y >= 0 && boite.y + boite.height <= hauteur;
};

const defiler = (page: Page, y: number) => page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y);

test.describe('téléphone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('au défilement, l’en-tête se compacte : les deux appels et le menu restent visibles, le logo s’efface', async ({ page }) => {
    await page.goto('/');
    const entete = page.locator('header.site-header');
    await defiler(page, 700);
    await expect(entete).toHaveClass(/est-compact/);
    await page.waitForTimeout(450); // fin du glissement
    for (const nom of ['Confier mon logement', 'Réserver']) {
      expect(await entierementVisible(page, entete.getByRole('link', { name: nom, exact: true })), nom).toBe(true);
    }
    const menu = entete.getByRole('button', { name: 'Menu' });
    expect(await entierementVisible(page, menu)).toBe(true);
    const boiteMenu = (await menu.boundingBox())!;
    expect(boiteMenu.width, 'cible tactile du menu').toBeGreaterThanOrEqual(44);
    const boiteLogo = (await entete.locator('.site-header__logo').boundingBox())!;
    expect(boiteLogo.y + boiteLogo.height).toBeLessThanOrEqual(1);
    const hauteur = await entete.evaluate((el) => el.getBoundingClientRect().bottom);
    expect(hauteur, 'en-tête compact sous 72 px').toBeLessThan(72);

    await defiler(page, 0);
    await expect(entete).not.toHaveClass(/est-compact/);
  });

  test('à 360 px (Android courant), l’en-tête compact garde ses deux appels sur une ligne', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/');
    await defiler(page, 700);
    const entete = page.locator('header.site-header');
    await expect(entete).toHaveClass(/est-compact/);
    await page.waitForTimeout(450);
    for (const nom of ['Confier mon logement', 'Réserver']) {
      const hauteur = await entete.getByRole('link', { name: nom, exact: true }).evaluate((el) => el.getBoundingClientRect().height);
      expect(hauteur, nom).toBeLessThanOrEqual(45);
    }
    expect(await entete.evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThan(72);
  });

  test('en-tête compact : le focus clavier ne fait pas sauter la page, le logo caché sort de la tabulation', async ({ page }) => {
    await page.goto('/');
    await defiler(page, 700);
    const entete = page.locator('header.site-header');
    await expect(entete).toHaveClass(/est-compact/);
    await page.waitForTimeout(450);
    await expect(entete.locator('.site-header__logo')).toBeHidden();
    await entete.getByRole('button', { name: 'Menu' }).focus();
    await entete.getByRole('link', { name: 'Confier mon logement', exact: true }).focus();
    expect(await page.evaluate(() => window.scrollY)).toBe(700);

    await defiler(page, 0);
    await expect(entete.locator('.site-header__logo')).toBeVisible();
  });

  test('menu : Échap en en-tête compact rend le focus au bouton sans faire défiler la page', async ({ page }) => {
    await page.goto('/');
    await defiler(page, 700);
    await page.waitForTimeout(450);
    const bouton = page.getByRole('button', { name: 'Menu' });
    await bouton.click();
    await page.keyboard.press('Escape');
    await expect(bouton).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(700);
  });

  test('focus sur l’en-tête collé : la page ne bouge pas, compact ou non', async ({ page }) => {
    await page.goto('/');
    for (const y of [120, 700]) {
      await defiler(page, y);
      await page.waitForTimeout(450);
      await page.getByRole('button', { name: 'Menu' }).focus();
      await page.waitForTimeout(250);
      expect(await page.evaluate(() => window.scrollY), `départ ${y}`).toBe(y);
    }
  });

  test('un lien du contenu qui reçoit le focus ne reste pas caché sous l’en-tête', async ({ page }) => {
    await page.goto('/');
    const lien = page.locator('main a.lien-fleche').first();
    // Place le lien à 20 px du haut de l'écran, sous l'en-tête collé, puis lui donne le focus.
    await lien.evaluate((el) => window.scrollBy({ top: el.getBoundingClientRect().top - 20, behavior: 'instant' }));
    await page.waitForTimeout(450);
    await lien.focus();
    await page.waitForTimeout(250);
    const basEntete = await page.locator('header.site-header').evaluate((el) => el.getBoundingClientRect().bottom);
    const haut = await lien.evaluate((el) => el.getBoundingClientRect().top);
    expect(haut).toBeGreaterThanOrEqual(basEntete);
  });

  test('menu ouvert : panneau de nuit sous l’en-tête, reste de la page inerte et immobile', async ({ page }) => {
    await page.goto('/');
    await defiler(page, 700);
    // Ouverture pendant le glissement de l'en-tête : le panneau s'ouvre d'emblée à sa place, sans saut ensuite.
    await expect(page.locator('header.site-header')).toHaveClass(/est-compact/);
    await page.locator('.site-header__menu').dispatchEvent('click');
    const nav = page.getByRole('navigation', { name: 'Navigation principale' });
    const hautDuPanneau = () => nav.evaluate((el) => el.getBoundingClientRect().top);
    const aLOuverture = await hautDuPanneau();
    await expect(nav.getByRole('link', { name: 'Contact', exact: true })).toBeVisible();
    await page.waitForTimeout(700);
    expect(Math.abs((await hautDuPanneau()) - aLOuverture), 'le panneau ne saute pas').toBeLessThanOrEqual(1);

    const basEntete = await page.locator('header.site-header').evaluate((el) => el.getBoundingClientRect().bottom);
    const panneau = await nav.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, fond: getComputedStyle(el).backgroundColor };
    });
    expect(Math.abs(panneau.top - basEntete)).toBeLessThanOrEqual(1);
    expect(panneau.bottom).toBeGreaterThanOrEqual(843);
    expect(panneau.fond).toBe('rgb(18, 16, 13)'); // --nuit-douce

    expect(await page.locator('main').evaluate((el) => (el as HTMLElement).inert)).toBe(true);
    expect(await page.locator('footer.site-footer').evaluate((el) => (el as HTMLElement).inert)).toBe(true);
    expect(await page.locator('header.site-header').evaluate((el) => (el as HTMLElement).inert)).toBe(false);

    const avant = await page.evaluate(() => window.scrollY);
    await page.mouse.move(195, 600);
    await page.mouse.wheel(0, 900);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => window.scrollY)).toBe(avant);

    // Raccourcis de contact et signature dans le panneau.
    await expect(nav.getByRole('link', { name: /Appeler/ })).toBeVisible();
    await expect(nav.getByRole('link', { name: /WhatsApp/ })).toBeVisible();
    await expect(nav.getByRole('link', { name: /Instagram/ })).toBeVisible();
  });

  test('changer de page depuis le menu : la nuit redescend en arche, au-dessus de la nouvelle page', async ({ page }) => {
    await page.addInitScript(() => {
      addEventListener('pagereveal', (event) => {
        const vt = (event as Event & { viewTransition?: ViewTransition }).viewTransition;
        if (!vt) return;
        vt.ready.then(() =>
          setTimeout(() => {
            const html = document.documentElement;
            (window as any).echantillon = {
              clip: getComputedStyle(html, '::view-transition-old(menu)').clipPath,
              zMenu: getComputedStyle(html, '::view-transition-group(menu)').zIndex,
              zEntete: getComputedStyle(html, '::view-transition-group(entete)').zIndex,
            };
          }, 240),
        );
      });
    });
    await page.goto('/a-propos');
    await page.locator('.site-header__menu').dispatchEvent('click');
    await page.waitForTimeout(700);
    await page.locator('#navigation-principale').getByRole('link', { name: 'Nos logements', exact: true }).click();
    await page.waitForURL('**/logements');
    await page.waitForFunction(() => (window as any).echantillon);
    const { clip, zMenu, zEntete } = await page.evaluate(() => (window as any).echantillon);
    // À mi-course, l'arche descend : ni l'état ouvert (inset négatif), ni la fin (100 %), ni aucune découpe
    // (une animation discrète resterait sur « none » puis sauterait d'un coup à la fin).
    expect(clip).toMatch(/^inset\(calc\(/);
    expect(Number(zMenu)).toBeGreaterThan(0);
    expect(Number(zEntete)).toBeGreaterThan(Number(zMenu));
  });

  test('menu : Échap ferme, rend le focus au bouton et libère la page', async ({ page }) => {
    await page.goto('/');
    const bouton = page.getByRole('button', { name: 'Menu' });
    await bouton.click();
    await expect(bouton).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(bouton).toHaveAttribute('aria-expanded', 'false');
    await expect(bouton).toBeFocused();
    await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeHidden();
    expect(await page.locator('main').evaluate((el) => (el as HTMLElement).inert)).toBe(false);
  });

  test('texte agrandi à 200 % : les deux appels et le menu restent entiers, lisibles et dans l’écran', async ({ page }) => {
    // Agrandissement du texte seul (réglage du navigateur, zoom texte) : la taille de base double.
    await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.style.fontSize = '200%';
    }));
    await page.goto('/');
    const entete = page.locator('header.site-header');
    for (const [position, compact] of [[0, false], [1400, true]] as const) {
      await defiler(page, position);
      if (compact) await expect(entete).toHaveClass(/est-compact/);
      else await expect(entete).not.toHaveClass(/est-compact/);
      await page.waitForTimeout(500); // fin du glissement
      const boites = await entete.locator('.site-header__actions .bouton, .site-header__menu').evaluateAll((elements) =>
        elements.map((el) => {
          const boite = el.getBoundingClientRect();
          let texteCoupe = false;
          const marcheur = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
            if (!n.textContent!.trim() || getComputedStyle(n.parentElement!).position === 'absolute') continue;
            const plage = document.createRange();
            plage.selectNodeContents(n);
            for (const r of plage.getClientRects()) {
              if (r.left < boite.left - 1 || r.right > boite.right + 1) texteCoupe = true;
            }
          }
          return {
            nom: el.textContent!.trim().replace(/\s+/g, ' '),
            g: boite.left, d: boite.right, h: boite.top, b: boite.bottom,
            texteCoupe, taille: parseFloat(getComputedStyle(el).fontSize),
          };
        }),
      );
      const largeur = page.viewportSize()!.width;
      for (const boite of boites) {
        const ou = `${boite.nom} (${compact ? 'compact' : 'haut de page'})`;
        expect(boite.texteCoupe, `${ou} : texte coupé`).toBe(false);
        expect(boite.g, `${ou} : sort à gauche`).toBeGreaterThanOrEqual(0);
        expect(boite.d, `${ou} : sort à droite`).toBeLessThanOrEqual(largeur);
      }
      // Les appels gardent un texte agrandi (au moins 1,6 fois 16 px).
      for (const boite of boites.slice(0, 2)) expect(boite.taille, `${boite.nom} : taille du texte`).toBeGreaterThanOrEqual(25.6);
      // Aucun bouton n'en chevauche un autre.
      for (const [i, a] of boites.entries()) {
        for (const b of boites.slice(i + 1)) {
          const chevauche = a.g < b.d - 1 && b.g < a.d - 1 && a.h < b.b - 1 && b.h < a.b - 1;
          expect(chevauche, `${a.nom} chevauche ${b.nom} (${compact ? 'compact' : 'haut de page'})`).toBe(false);
        }
      }
    }
  });

  test('retour arrière depuis le cache du navigateur, menu ouvert : le menu est refermé, la page libre', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(page.locator('#navigation-principale')).toHaveAttribute('data-ouvert');
    // Chromium automatisé n'utilise pas ce cache : on envoie l'événement que le navigateur émet en restaurant la page.
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    await expect(page.locator('#navigation-principale')).not.toHaveAttribute('data-ouvert');
    await expect(page.getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-expanded', 'false');
    expect(await page.locator('main').evaluate((el) => (el as HTMLElement).inert)).toBe(false);
  });

  test('menu : passer en format ordinateur le referme et libère la page', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.locator('#navigation-principale')).not.toHaveAttribute('data-ouvert');
    expect(await page.locator('main').evaluate((el) => (el as HTMLElement).inert)).toBe(false);
    await expect(page.locator('.site-nav__contact')).toBeHidden();
  });
});

test('ordinateur : l’en-tête ne se compacte pas', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await defiler(page, 900);
  await page.waitForTimeout(300);
  await expect(page.locator('header.site-header')).not.toHaveClass(/est-compact/);
  expect(await entierementVisible(page, page.locator('.site-header__logo'))).toBe(true);
});
