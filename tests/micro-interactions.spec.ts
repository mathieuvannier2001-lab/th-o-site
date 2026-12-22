import { test, expect } from './fixtures';
import type { Locator, Page } from '@playwright/test';

// Micro-interactions : chaque geste reçoit une réponse visible, jamais en mouvement réduit.

const animations = (cible: Locator, sousArbre = false) =>
  cible.evaluate((el, sousArbre) => el.getAnimations({ subtree: sousArbre }).length, sousArbre);
const nomsAnimations = (cible: Locator) =>
  cible.evaluate((el) => el.getAnimations().map((a) => (a as CSSAnimation).animationName ?? ''));

test.describe('ordinateur', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('bouton : au survol, une arche de couleur monte et le remplit ; il s’enfonce à la pression', async ({ page }) => {
    await page.goto('/');
    const bouton = page.locator('.site-header__actions .bouton--clair');
    const etat = () =>
      bouton.evaluate((el) => ({ fond: getComputedStyle(el, '::before').transform, texte: getComputedStyle(el).color }));
    const avant = await etat();
    expect(avant.fond, 'l’arche attend sous le bouton').toMatch(/^matrix\(1, 0, 0, 1, 0, [1-9]/);
    await bouton.hover();
    await page.waitForTimeout(700);
    const apres = await etat();
    expect(apres.fond).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
    expect(apres.texte).toBe('rgb(248, 244, 238)');

    await page.mouse.down();
    await page.waitForTimeout(200);
    expect(await bouton.evaluate((el) => getComputedStyle(el).scale)).toBe('0.97');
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
    await page.goto('/proprietaires');
    const question = page.locator('.faq__item').first();
    await question.scrollIntoViewIfNeeded();
    const fermee = await question.evaluate((el) => el.getBoundingClientRect().height);
    await question.locator('summary').click();
    await page.waitForTimeout(90);
    const pendant = await question.evaluate((el) => el.getBoundingClientRect().height);
    await page.waitForTimeout(700);
    const ouverte = await question.evaluate((el) => el.getBoundingClientRect().height);
    expect(ouverte).toBeGreaterThan(fermee + 20);
    expect(pendant, 'à mi-course').toBeGreaterThan(fermee + 1);
    expect(pendant, 'à mi-course').toBeLessThan(ouverte - 1);
  });

  test('message de démonstration : il glisse à l’écran', async ({ page }) => {
    await page.goto('/');
    await page.locator('footer a[data-demo]').first().click();
    const toast = page.locator('.toast');
    await expect(toast).toBeVisible();
    expect(await animations(toast)).toBeGreaterThan(0);
  });

  test('visionneuse : elle s’ouvre en fondu, la photo suit le doigt, la suivante arrive en glissant', async ({ page }) => {
    await page.goto('/logements/appartement-travertin');
    await page.locator('.galerie__bouton').first().click();
    const visionneuse = page.getByRole('dialog', { name: /Photos/ });
    expect(await animations(visionneuse)).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    const compteur = visionneuse.locator('.visionneuse__compteur');
    const image = visionneuse.locator('.visionneuse__image');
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
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 90, y, { steps: 6 });
    expect(await image.evaluate((el) => getComputedStyle(el).translate)).toMatch(/^-90px/);
    await page.mouse.up();
    await expect(compteur).toHaveText(/^2 \//);
    expect(await animations(image)).toBeGreaterThan(0);

    await visionneuse.getByRole('button', { name: 'Photo suivante' }).click();
    await expect(compteur).toHaveText(/^3 \//);
    expect(await animations(image)).toBeGreaterThan(0);
  });
});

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
  expect(parseFloat(await page.locator('.bouton').first().evaluate((el) => getComputedStyle(el, '::before').transitionDuration))).toBeLessThan(0.001);
  await page.goto('/logements/appartement-travertin');
  await page.locator('.galerie__bouton').first().click();
  await page.getByRole('dialog', { name: /Photos/ }).getByRole('button', { name: 'Photo suivante' }).click();
  expect(await animations(page.locator('.visionneuse__image'))).toBe(0);
});
