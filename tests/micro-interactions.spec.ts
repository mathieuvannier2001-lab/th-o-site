import { test, expect } from './fixtures';
import type { Locator, Page } from '@playwright/test';

// Micro-interactions : chaque geste reçoit une réponse visible, jamais en mouvement réduit.

const animations = (cible: Locator, sousArbre = false) =>
  cible.evaluate((el, sousArbre) => el.getAnimations({ subtree: sousArbre }).length, sousArbre);
const nomsAnimations = (cible: Locator) =>
  cible.evaluate((el) => el.getAnimations().map((a) => (a as CSSAnimation).animationName ?? ''));

test.describe('ordinateur', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('fiche : « Voir les photos » posé sur la galerie garde son fond de chaux et l’arche de survol', async ({ page }) => {
    await page.goto('/logements/appartement-travertin');
    const bouton = page.locator('.galerie__tout');
    const fond = () => bouton.evaluate((el) => {
      const style = getComputedStyle(el);
      return { image: style.backgroundImage, couleur: style.backgroundColor };
    });
    const avant = await fond();
    expect(avant.couleur, 'fond de chaux lisible sur la photo').toBe('rgb(248, 244, 238)');
    expect(avant.image).toContain('radial-gradient');
    await bouton.hover();
    await page.waitForTimeout(150);
    expect(parseFloat(await bouton.evaluate((el) => getComputedStyle(el).backgroundPositionY)), 'l’arche monte').toBeGreaterThan(-100);
  });

  test('bouton : au survol, une arche de couleur monte et le remplit ; il s’enfonce à la pression', async ({ page }) => {
    await page.goto('/');
    const bouton = page.locator('.site-header__actions .bouton--clair');
    // L'arche est peinte en arrière-plan (le bouton garde sa boîte d'origine) : elle attend sous le bord bas.
    const etat = () =>
      bouton.evaluate((el) => {
        const style = getComputedStyle(el);
        return { image: style.backgroundImage, hauteur: parseFloat(style.backgroundPositionY), texte: style.color, position: style.position };
      });
    const avant = await etat();
    expect(avant.image, 'une arche de couleur').toContain('radial-gradient');
    expect(avant.hauteur, 'l’arche attend sous le bouton').toBe(-100);
    expect(avant.position, 'le bouton n’est pas positionné').toBe('static');
    // Relevé image par image dans la page : la montée se voit même quand la machine est chargée.
    await bouton.evaluate((el) => {
      const suivi = ((window as unknown as { suivi: number[] }).suivi = [] as number[]);
      const lire = () => {
        suivi.push(parseFloat(getComputedStyle(el).backgroundPositionY));
        requestAnimationFrame(lire);
      };
      lire();
    });
    await bouton.hover();
    await expect.poll(async () => (await etat()).hauteur, { message: 'l’arche remplit le bouton' }).toBe(100);
    const montee = await page.evaluate(() => (window as unknown as { suivi: number[] }).suivi);
    expect(montee.some((h) => h > -100 && h < 100), 'l’arche monte, elle n’apparaît pas d’un coup').toBe(true);
    const apres = await etat();
    expect(apres.hauteur, 'l’arche remplit le bouton').toBe(100);
    expect(apres.texte).toBe('rgb(248, 244, 238)');

    await page.mouse.down();
    await expect.poll(() => bouton.evaluate((el) => getComputedStyle(el).scale)).toBe('0.97');
    await page.mouse.up();
  });

  test('lien souligné : au survol, un trait d’encre se trace sur le filet champagne', async ({ page }) => {
    await page.goto('/');
    const lien = page.locator('main a.lien-fleche').first();
    await lien.scrollIntoViewIfNeeded();
    const taille = () => lien.evaluate((el) => getComputedStyle(el).backgroundSize);
    expect(await taille()).toBe('0% 1px, 100% 1px');
    await lien.hover();
    await page.waitForTimeout(600);
    expect(await taille()).toBe('100% 1px, 100% 1px');
  });

  test('questions fréquentes : la réponse se déplie en douceur', async ({ page }) => {
    // D'abord sans mouvement, pour connaître les deux hauteurs.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/proprietaires');
    const question = page.locator('.faq__item').first();
    const hauteur = () => question.evaluate((el) => el.getBoundingClientRect().height);
    const fermee = await hauteur();
    await question.locator('summary').click();
    const ouverte = await hauteur();
    expect(ouverte).toBeGreaterThan(fermee + 20);
    // Puis avec un mouvement étiré à une minute : on a le temps de le voir à mi-course, même sur une machine chargée.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.reload();
    await page.addStyleTag({ content: '.faq__item::details-content { transition-duration: 60s !important; }' });
    await question.locator('summary').click();
    await expect.poll(hauteur, 'la réponse commence à se déplier').toBeGreaterThan(fermee + 1);
    expect(await hauteur(), 'à mi-course').toBeLessThan(ouverte - 1);
  });

  test('visionneuse : elle s’ouvre en fondu, la photo suit le doigt, la suivante arrive en glissant', async ({ page }) => {
    await page.goto('/logements/appartement-travertin');
    await page.locator('dialog.visionneuse').evaluate((el) => el.addEventListener('transitionrun', () => { el.dataset.fondu = ''; }));
    await page.locator('.galerie__bouton').first().click();
    const visionneuse = page.getByRole('dialog', { name: /Photos/ });
    await expect(visionneuse).toHaveAttribute('data-fondu', '');
    await page.waitForTimeout(500);
    const compteur = visionneuse.locator('.visionneuse__compteur');
    const image = visionneuse.locator('.visionneuse__image');
    // Chaque photo qui arrive lance un mouvement : on les compte, plutôt que de guetter celui en cours.
    await image.evaluate((el) => {
      const lancer = el.animate.bind(el);
      el.dataset.arrivees = '0';
      el.animate = (...reglages) => { el.dataset.arrivees = String(Number(el.dataset.arrivees) + 1); return lancer(...reglages); };
    });
    const centre = (await image.boundingBox())!;
    const [x, y] = [centre.x + centre.width / 2, centre.y + centre.height / 2];

    // Petit glissement : la photo suit puis revient, on reste sur la même.
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 30, y, { steps: 4 });
    expect(await image.evaluate((el) => getComputedStyle(el).translate)).toMatch(/^-30px/);
    await page.mouse.up();
    await expect(compteur).toHaveText(/^1 \//);
    await page.waitForTimeout(450);
    expect(await image.evaluate((el) => getComputedStyle(el).translate)).toMatch(/^(none|0px)/);

    // Vrai glissement : photo suivante, qui arrive en glissant.
    await image.evaluate((el) => { el.dataset.arrivees = '0'; });
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 90, y, { steps: 6 });
    expect(await image.evaluate((el) => getComputedStyle(el).translate)).toMatch(/^-90px/);
    await page.mouse.up();
    await expect(compteur).toHaveText(/^2 \//);
    await expect(image).toHaveAttribute('data-arrivees', '1');

    await visionneuse.getByRole('button', { name: 'Photo suivante' }).click();
    await expect(compteur).toHaveText(/^3 \//);
    await expect(image).toHaveAttribute('data-arrivees', '2');
  });

  test('visionneuse : pincer à deux doigts pour zoomer ne change pas de photo', async ({ page }) => {
    await page.goto('/logements/appartement-travertin');
    await page.locator('.galerie__bouton').first().click();
    const visionneuse = page.getByRole('dialog', { name: /Photos/ });
    // Deux doigts qui s'écartent : seul le premier compte, le second annule le glissement.
    await visionneuse.evaluate((d) => {
      const doigt = (type: string, id: number, x: number, premier: boolean) =>
        d.dispatchEvent(new PointerEvent(type, {
          pointerId: id, clientX: x, clientY: 400, isPrimary: premier, pointerType: 'touch',
          buttons: type === 'pointerup' ? 0 : 1, bubbles: true,
        }));
      doigt('pointerdown', 1, 200, true);
      doigt('pointerdown', 2, 260, false);
      doigt('pointermove', 2, 420, false);
      doigt('pointermove', 1, 100, true);
      doigt('pointerup', 1, 100, true);
      doigt('pointerup', 2, 420, false);
    });
    await expect(visionneuse.locator('.visionneuse__compteur')).toHaveText(/^1 \//);
    expect(await visionneuse.locator('.visionneuse__image').evaluate((el) => (el as HTMLElement).style.translate)).toBe('');
  });

  test('visionneuse : refermée pendant un glissement, elle ne garde pas le geste en mémoire', async ({ page }) => {
    await page.goto('/logements/appartement-travertin');
    await page.locator('.galerie__bouton').first().click();
    const visionneuse = page.getByRole('dialog', { name: /Photos/ });
    const souris = (type: string, x: number, bouton: number) =>
      visionneuse.evaluate((d, [type, x, bouton]) => d.dispatchEvent(new PointerEvent(type as string, {
        pointerId: 1, clientX: x as number, clientY: 400, isPrimary: true, pointerType: 'mouse', buttons: bouton as number, bubbles: true,
      })), [type, x, bouton]);
    await souris('pointerdown', 200, 1);
    await page.keyboard.press('Escape'); // fermée en plein geste ; le relâchement a lieu ailleurs
    await expect(visionneuse).toBeHidden();
    await page.locator('.galerie__bouton').first().click();
    await expect(visionneuse).toBeVisible();
    await souris('pointermove', 400, 0); // la souris passe, sans bouton enfoncé
    expect(await visionneuse.locator('.visionneuse__image').evaluate((el) => (el as HTMLElement).style.translate)).toBe('');
    await expect(visionneuse.locator('.visionneuse__compteur')).toHaveText(/^1 \//);
  });
});

for (const [appareil, taille] of [['téléphone', { width: 390, height: 844 }], ['ordinateur', { width: 1280, height: 800 }]] as const) {
  test(`accueil (${appareil}) : toute la porte reste cliquable, photo et titre compris, malgré l’arche des boutons`, async ({ page }) => {
    await page.setViewportSize(taille);
    const portes = [['.porte-entree:not(.porte-entree--voyageur)', /\/proprietaires$/], ['.porte-entree--voyageur', /\/logements$/]] as const;
    for (const [porte, adresse] of portes) {
      for (const zone of ['img', 'h2']) {
        await page.goto('/');
        await page.waitForTimeout(2600); // fin de l'ouverture des portes
        const boite = (await page.locator(`${porte} ${zone}`).first().boundingBox())!;
        // Clic réel (pression puis relâchement) : il doit mener à la page de la porte.
        await page.mouse.click(boite.x + boite.width / 2, boite.y + boite.height / 2);
        await expect(page, `${porte} ${zone}`).toHaveURL(adresse);
      }
    }
  });
}

test.describe('formulaires', () => {
  const remplirEtape1 = async (page: Page) => {
    const form = page.locator('form[name="etude-proprietaire"]');
    await form.locator('[name="ville"]').fill('Montpellier');
    await form.locator('[name="type_logement"]').selectOption('Appartement');
  };

  test('étapes : la suivante arrive de droite, la précédente de gauche, l’étape faite se coche en se traçant', async ({ page }) => {
    await page.goto('/proprietaires#etude');
    const form = page.locator('form[name="etude-proprietaire"]');
    await remplirEtape1(page);
    await form.getByRole('button', { name: 'Continuer' }).click();
    const etape2 = form.locator('fieldset[data-etape="2"]');
    await expect(etape2).toBeVisible();
    expect(await nomsAnimations(etape2)).toContain('etape-avant');
    expect(await animations(form.locator('[data-repere][data-fait]').first(), true)).toBeGreaterThan(0);

    await form.getByRole('button', { name: 'Retour' }).click();
    const etape1 = form.locator('fieldset[data-etape="1"]');
    await expect(etape1).toBeVisible();
    expect(await nomsAnimations(etape1)).toContain('etape-arriere');
  });

  test('envoi : le bouton annonce « Envoi en cours… » et un second clic ne renvoie rien', async ({ page }) => {
    await page.goto('/contact');
    const form = page.locator('form[name="contact"]');
    await form.getByLabel('Nom et prénom').fill('Claire Martin');
    await form.getByLabel('E-mail').fill('claire.martin@example.com');
    await form.getByLabel('Je suis voyageur ou voyageuse').check();
    await form.getByLabel('Votre message').fill('Le studio est-il disponible en mai ?');
    await form.locator('input[name="consentement"]').check();
    // Écouteur ajouté après celui du site : il compte les envois que le site laisse partir, puis retient
    // la navigation pour qu'on puisse observer l'état d'attente.
    await form.evaluate((f: HTMLFormElement) => {
      (window as any).envois = 0;
      f.addEventListener('submit', (evenement) => {
        if (!evenement.defaultPrevented) (window as any).envois += 1;
        evenement.preventDefault();
      });
    });
    const bouton = form.locator('button[type="submit"]');
    await bouton.click();
    await expect(bouton).toHaveText('Envoi en cours…');
    await expect(form).toHaveAttribute('aria-busy', 'true');
    await bouton.click();
    const envois = await page.evaluate(() => (window as any).envois);
    expect(envois).toBe(1);
  });
});

test('page de remerciement : l’arche se trace, puis la coche', async ({ page }) => {
  await page.goto('/merci');
  expect(await animations(page.locator('.merci__arche'), true)).toBeGreaterThanOrEqual(2);
});

test('mouvement réduit : ni arche montante, ni coche tracée, ni glissement', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/merci');
  expect(await animations(page.locator('.merci__arche'), true)).toBe(0);
  const durees = (await page.locator('.bouton').first().evaluate((el) => getComputedStyle(el).transitionDuration)).split(',').map(parseFloat);
  expect(Math.max(...durees), 'l’arche remplit le bouton sans monter').toBeLessThan(0.001);
  await page.goto('/logements/appartement-travertin');
  await page.locator('.galerie__bouton').first().click();
  await page.getByRole('dialog', { name: /Photos/ }).getByRole('button', { name: 'Photo suivante' }).click();
  expect(await animations(page.locator('.visionneuse__image'))).toBe(0);
});
