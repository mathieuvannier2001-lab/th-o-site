import { test, expect, PAGES } from './fixtures';
import type { Locator, Page } from '@playwright/test';
import sharp from 'sharp';

// Version claire et interactivité (docs/superpowers/specs/2026-12-23-sud-signature-version-claire-design.md).

const style = (cible: Locator, propriete: string) =>
  cible.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), propriete);
const ordinateur = { width: 1280, height: 800 };
const telephone = { width: 390, height: 844 };

const LEGALES = ['/mentions-legales', '/confidentialite', '/cookies', '/merci'];

test('chaque page s’ouvre sur le même fond clair', async ({ page }) => {
  for (const chemin of PAGES.filter((p) => !LEGALES.includes(p))) {
    await page.goto(chemin);
    const ouverture = page.locator('main .ouverture-claire');
    await expect(ouverture, chemin).toHaveCount(1);
    expect(await style(ouverture, 'background-image'), chemin).toContain('gradient');
  }
});

test.describe('accueil', () => {
  for (const [nom, taille] of [['ordinateur', ordinateur], ['téléphone', telephone]] as const) {
    test(`l’espace de fondu entre l’ouverture et la mer est sans couture (${nom})`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize(taille);
      await page.goto('/');
      const y = await page.locator('[data-section="presentation"]').evaluate((el) => {
        const haut = el.getBoundingClientRect().top + scrollY;
        scrollTo({ top: haut - 300, behavior: 'instant' });
        return Math.round(haut - scrollY);
      });
      await page.locator('.mer img').evaluate((img: HTMLImageElement) => img.decode().catch(() => undefined));
      await page.waitForTimeout(300);
      const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const pixel = (x: number, ligne: number) => [0, 1, 2].map((c) => data[(ligne * info.width + x) * 3 + c]);
      for (const part of [0.04, 0.3, 0.5, 0.7]) {
        const x = Math.round(taille.width * part);
        const [avant, apres] = [pixel(x, y - 3), pixel(x, y + 3)];
        avant.forEach((v, c) => expect(Math.abs(v - apres[c]), `x=${x}, ${avant} puis ${apres}`).toBeLessThanOrEqual(5));
      }
    });
  }

  test('deux portes : celle qu’on désigne s’éclaire, l’autre s’efface ; le clavier fait pareil', async ({ page }) => {
    await page.setViewportSize(ordinateur);
    await page.goto('/');
    await page.waitForTimeout(2600);
    const portes = page.locator('.porte-entree');
    const lumiere = (i: number) => portes.nth(i).locator('img').evaluate((el) => Number(getComputedStyle(el).opacity));
    expect(await lumiere(0)).toBeCloseTo(1, 1);
    await portes.nth(1).hover();
    await expect.poll(() => lumiere(0)).toBeLessThan(0.75);
    expect(await lumiere(1)).toBeCloseTo(1, 1);
    await page.mouse.move(5, 5);
    await expect.poll(() => lumiere(0)).toBeGreaterThan(0.95);
    await page.keyboard.press('Tab'); // focus visible au clavier
    await portes.nth(0).getByRole('link').focus();
    await expect.poll(() => lumiere(1)).toBeLessThan(0.75);
  });

  test('le soleil suit la souris', async ({ page }) => {
    await page.setViewportSize(ordinateur);
    await page.goto('/');
    const soleil = async (x: number) => {
      await page.mouse.move(x, 400);
      await page.waitForTimeout(700);
      return Number(await style(page.locator('[data-section="ouverture"]'), '--soleil'));
    };
    const gauche = await soleil(60);
    const droite = await soleil(1200);
    expect(gauche).toBeLessThan(-0.5);
    expect(droite).toBeGreaterThan(0.5);
  });

  test('la photo d’une porte est celle qui ouvre la page où elle mène', async ({ page }) => {
    await page.goto('/');
    const noms = await page.locator('.porte-entree .cadre').evaluateAll((els) => els.map((el) => getComputedStyle(el).viewTransitionName));
    expect(noms).toEqual(['porte-proprietaire', 'porte-voyageur']);
    for (const [chemin, nom] of [['/proprietaires', noms[0]], ['/logements', noms[1]]]) {
      await page.goto(chemin);
      expect(await style(page.locator('.entete-page__image .cadre'), 'view-transition-name'), chemin).toBe(nom);
    }
  });

  test('services : la photo suit le service survolé ou choisi, un seul détail ouvert', async ({ page }) => {
    await page.setViewportSize(ordinateur);
    await page.goto('/');
    const section = page.locator('[data-section="services"]');
    await section.scrollIntoViewIfNeeded();
    const boutons = section.getByRole('button');
    await expect(boutons).toHaveCount(6);
    await expect(section.locator('[aria-expanded="true"]')).toHaveCount(1);
    const visible = () => section.locator('[data-photo][data-actif]').getAttribute('data-photo');
    expect(await visible()).toBe('commercialisation');

    await boutons.filter({ hasText: 'Accueil voyageurs' }).hover();
    await expect.poll(visible).toBe('accueil');
    await expect(boutons.first(), 'le survol montre sans ouvrir').toHaveAttribute('aria-expanded', 'true');
    await page.mouse.move(5, 5);
    await expect.poll(visible).toBe('commercialisation');

    await boutons.filter({ hasText: 'Entretien' }).click();
    await expect.poll(visible).toBe('entretien');
    await expect(section.locator('[aria-expanded="true"]')).toHaveText('Entretien');
    await expect(section.getByText('Coordination du ménage, du linge')).toBeVisible();
    await expect(section.getByText('Création et optimisation des annonces')).toBeHidden();
    await expect(section.getByRole('link', { name: /Entretien/ })).toHaveAttribute('href', '/services#entretien');
  });

  test('services sur téléphone : la photo reste à l’écran pendant qu’on parcourt la liste', async ({ page }) => {
    await page.setViewportSize(telephone);
    await page.goto('/');
    const section = page.locator('[data-section="services"]');
    const dernier = section.getByRole('button').last();
    await dernier.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await dernier.click();
    await expect(dernier).toHaveAttribute('aria-expanded', 'true');
    await expect(section.locator('.services-vifs__scene')).toBeInViewport({ ratio: 0.6 });
  });

  test('services sur téléphone : la ligne touchée reste sous le doigt, jamais cachée par la photo', async ({ page }) => {
    await page.setViewportSize(telephone);
    await page.goto('/');
    const section = page.locator('[data-section="services"]');
    const ligne = section.getByRole('button', { name: 'Accueil voyageurs' });
    // La ligne juste sous la photo, le premier service encore déplié au-dessus.
    await ligne.evaluate((el) => {
      el.scrollIntoView({ block: 'start', behavior: 'instant' });
      for (let i = 0; i < 2; i++) scrollBy({ top: -(document.querySelector('.services-vifs__scene')!.getBoundingClientRect().bottom - el.getBoundingClientRect().top + 24), behavior: 'instant' });
    });
    const haut = () => ligne.evaluate((el) => el.getBoundingClientRect().top);
    const avant = await haut();
    await ligne.click();
    await page.waitForTimeout(900);
    expect(Math.abs((await haut()) - avant)).toBeLessThan(4);
    const photo = (await section.locator('.services-vifs__scene').boundingBox())!;
    expect(await haut()).toBeGreaterThanOrEqual(photo.y + photo.height);
  });

  test('ordinateur : un logement par rangée, en grand, côtés alternés', async ({ page }) => {
    await page.setViewportSize(ordinateur);
    await page.goto('/');
    const cartes = page.locator('.selection .carte-logement');
    const mesures = await cartes.evaluateAll((els) =>
      els.map((el) => {
        const photo = el.querySelector('.cadre')!.getBoundingClientRect();
        const texte = el.querySelector('.carte-logement__texte')!.getBoundingClientRect();
        return { photo: photo.x, texte: texte.x, haut: photo.y, largeur: photo.width };
      }),
    );
    expect(mesures[0].photo).toBeLessThan(mesures[0].texte);
    expect(mesures[1].photo).toBeGreaterThan(mesures[1].texte);
    expect(mesures[1].haut).toBeGreaterThan(mesures[0].haut + 300);
    for (const m of mesures) expect(m.largeur).toBeGreaterThan(560);
  });

  test('avis : un à la fois en grand, avec flèches et compteur, aussi sur ordinateur', async ({ page }) => {
    await page.setViewportSize(ordinateur);
    await page.goto('/');
    const avis = page.locator('[data-section="avis"]');
    await avis.scrollIntoViewIfNeeded();
    const suivant = avis.getByRole('button', { name: 'Avis suivant' });
    await expect(suivant).toBeVisible();
    const largeur = (await avis.locator('.avis__carte').first().boundingBox())!.width;
    expect(largeur).toBeGreaterThan(560);
    await suivant.click();
    await expect(avis.locator('[aria-live="polite"]')).toHaveText(/Avis 2 sur 4/);
  });

  test('avis : la frise se fait glisser à la souris', async ({ page }) => {
    await page.setViewportSize(ordinateur);
    await page.goto('/');
    const frise = page.locator('#avis-voyageurs');
    await frise.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const boite = (await frise.boundingBox())!;
    const y = boite.y + boite.height / 2;
    await page.mouse.move(900, y);
    await page.mouse.down();
    await page.mouse.move(300, y, { steps: 8 });
    await page.mouse.up();
    await expect(page.locator('[data-section="avis"] [aria-live="polite"]')).toHaveText(/Avis 2 sur 4/);
  });

  test('sans JavaScript : tout le contenu des services est lisible', async ({ browser }) => {
    const contexte = await browser.newContext({ javaScriptEnabled: false });
    const page = await contexte.newPage();
    await page.goto('http://localhost:4322/');
    for (const texte of ['Création et optimisation des annonces', 'Vos démarches de propriétaire']) {
      await expect(page.locator('[data-section="services"]').getByText(texte)).toBeVisible();
    }
    await contexte.close();
  });
});

test('arcade : la lumière se pose là où l’on pointe', async ({ page }) => {
  await page.setViewportSize(ordinateur);
  await page.goto('/');
  const arches = page.locator('[data-section="pourquoi"] .arcade__arche');
  await expect(arches).toHaveCount(4);
  await arches.nth(1).scrollIntoViewIfNeeded();
  await arches.nth(1).hover({ position: { x: 40, y: 60 } });
  await expect.poll(() => style(arches.nth(1), '--x')).toMatch(/^(3|4)\d(\.\d+)?px$/);
});

test('carte : choisir un secteur l’agrandit, le choisir encore rend toute la zone', async ({ page }) => {
  await page.setViewportSize(ordinateur);
  await page.goto('/contact');
  const section = page.locator('section[aria-labelledby="secteur-titre"]');
  await section.scrollIntoViewIfNeeded();
  await page.waitForTimeout(2600);
  const largeur = () => section.locator('.carte [data-commune="Nîmes"] .carte__point').evaluate((el) => el.getBoundingClientRect().width);
  const avant = await largeur();
  const nimes = section.getByRole('button', { name: 'Autour de Nîmes' });
  await expect(nimes).toHaveAttribute('aria-pressed', 'false');
  await nimes.click();
  await expect(nimes).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(1300);
  expect(await largeur()).toBeGreaterThan(avant * 1.3);
  // La ville choisie est bien dans la fenêtre de la carte.
  const [ville, fenetre] = [
    (await section.locator('.carte [data-commune="Nîmes"] .carte__point').boundingBox())!,
    (await section.locator('.carte__fenetre').boundingBox())!,
  ];
  expect(ville.x).toBeGreaterThan(fenetre.x);
  expect(ville.x + ville.width).toBeLessThan(fenetre.x + fenetre.width);
  expect(ville.y).toBeGreaterThan(fenetre.y);
  await nimes.click();
  await expect(nimes).toHaveAttribute('aria-pressed', 'false');
  await page.waitForTimeout(1300);
  expect(Math.abs((await largeur()) - avant)).toBeLessThan(1);
});

test.describe('composer son étude', () => {
  test('les services choisis arrivent cochés dans le formulaire', async ({ page }) => {
    await page.setViewportSize(ordinateur);
    await page.goto('/services');
    const barre = page.locator('.choix-barre');
    await expect(barre).toBeHidden();
    const ajouter = (slug: string) => page.locator(`button[data-service="${slug}"]`);
    await ajouter('accueil').click();
    await expect(ajouter('accueil')).toHaveAttribute('aria-pressed', 'true');
    await expect(barre).toBeVisible();
    await expect(barre).toContainText('1 service choisi');
    await ajouter('entretien').click();
    await expect(barre).toContainText('2 services choisis');
    await barre.getByRole('link', { name: 'Demander mon étude' }).click();
    await page.waitForURL('**/proprietaires#etude');
    const coches = page.locator('form[name="etude-proprietaire"] input[name="services"]:checked');
    await expect(coches).toHaveCount(2);
    expect(await coches.evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value))).toEqual(['Accueil voyageurs', 'Entretien']);
  });

  test('retirer le dernier service referme la barre', async ({ page }) => {
    await page.goto('/services');
    const bouton = page.locator('button[data-service="conseil"]');
    await bouton.click();
    await expect(page.locator('.choix-barre')).toBeVisible();
    await bouton.click();
    await expect(page.locator('.choix-barre')).toBeHidden();
  });

  test('sans choix, le formulaire reste vide et la question est facultative', async ({ page }) => {
    await page.goto('/proprietaires');
    const cases = page.locator('form[name="etude-proprietaire"] input[name="services"]');
    await expect(cases).toHaveCount(6);
    await expect(page.locator('input[name="services"]:checked')).toHaveCount(0);
    for (const c of await cases.all()) await expect(c).not.toHaveAttribute('required');
  });
});

test('services : les photos restent en scène et s’empilent au défilement', async ({ page }) => {
  await page.setViewportSize(ordinateur);
  await page.goto('/services');
  const haut = async (i: number) => (await page.locator('.service__image').nth(i).boundingBox())!.y;
  await page.locator('#entretien').evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForTimeout(300);
  expect(Math.abs((await haut(0)) - (await haut(2))), 'les premières arches sont restées en place').toBeLessThan(30);
  await expect(page.locator('.service__image').nth(3)).toBeInViewport({ ratio: 0.4 });
});

test('propriétaires : la méthode s’allume étape par étape au défilement', async ({ page }) => {
  await page.setViewportSize(ordinateur);
  await page.goto('/proprietaires');
  const numeros = page.locator('.etapes__numero');
  await numeros.nth(1).evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForTimeout(500);
  await expect(page.locator('.etapes__item').nth(1)).toHaveAttribute('data-atteinte', '');
  await expect(page.locator('.etapes__item').nth(4)).not.toHaveAttribute('data-atteinte');
});

test('logements : « Combien êtes-vous ? » éclaire ceux qui conviennent', async ({ page }) => {
  await page.goto('/logements');
  const groupe = page.getByRole('group', { name: 'Combien êtes-vous ?' });
  const carte = (slug: string) => page.locator(`[data-logement="${slug}"]`);
  await groupe.getByText('3', { exact: true }).click();
  await expect(carte('studio-atelier')).toHaveAttribute('data-trop-petit', '');
  await expect(carte('appartement-travertin')).not.toHaveAttribute('data-trop-petit');
  await expect(page.locator('.voyageurs__reponse')).toHaveText('1 logement pour 3 voyageurs');
  await groupe.getByText('2', { exact: true }).click();
  await expect(carte('studio-atelier')).not.toHaveAttribute('data-trop-petit');
  await expect(page.locator('.voyageurs__reponse')).toHaveText('2 logements pour 2 voyageurs');
});

test('fiche : visite pièce par pièce, dans la page et dans la visionneuse', async ({ page }) => {
  await page.setViewportSize(ordinateur);
  await page.goto('/logements/appartement-travertin');
  const visite = page.getByRole('navigation', { name: 'Visiter pièce par pièce' });
  await visite.getByRole('button', { name: 'Cuisine' }).click();
  const visionneuse = page.getByRole('dialog', { name: /Photos/ });
  await expect(visionneuse).toBeVisible();
  await expect(visionneuse.locator('.visionneuse__image')).toHaveAttribute('alt', /Cuisine équipée/);
  const pieces = visionneuse.getByRole('group', { name: 'Pièces' });
  await expect(pieces.getByRole('button', { name: 'Cuisine' })).toHaveAttribute('aria-pressed', 'true');
  await pieces.getByRole('button', { name: 'Chambre' }).click();
  await expect(visionneuse.locator('.visionneuse__image')).toHaveAttribute('alt', /^Chambre/);
  await expect(pieces.getByRole('button', { name: 'Chambre' })).toHaveAttribute('aria-pressed', 'true');
});

test.describe('disque « Voir »', () => {
  test('il suit la souris sur une grande photo et s’efface ailleurs', async ({ page }) => {
    await page.setViewportSize(ordinateur);
    await page.goto('/logements');
    const photo = page.locator('.carte-logement .cadre').first();
    await photo.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    // Le lien étendu de la carte couvre la photo : on déplace la souris, comme un visiteur.
    const boite = (await photo.boundingBox())!;
    await page.mouse.move(boite.x + boite.width / 2, boite.y + boite.height / 2);
    const disque = page.locator('.disque-voir');
    await expect(disque).toHaveAttribute('aria-hidden', 'true');
    await expect(disque).toHaveAttribute('data-visible', '');
    await page.mouse.move(5, 300);
    await expect(disque).not.toHaveAttribute('data-visible');
  });

  test('il n’existe pas au doigt', async ({ browser }) => {
    const contexte = await browser.newContext({ viewport: telephone, isMobile: true, hasTouch: true });
    const page = await contexte.newPage();
    await page.addInitScript(() => localStorage.setItem('ss-acces', 'ok'));
    await page.goto('http://localhost:4321/logements');
    await page.locator('.carte-logement .cadre').first().scrollIntoViewIfNeeded();
    await expect(page.locator('.disque-voir')).toHaveCount(0);
    await contexte.close();
  });
});

test('fil de lecture : le filet de l’en-tête avance avec la page', async ({ page }) => {
  await page.setViewportSize(ordinateur);
  await page.goto('/a-propos');
  const avancee = () =>
    page.locator('.site-header').evaluate((el) => new DOMMatrix(getComputedStyle(el, '::after').transform).a);
  expect(await avancee()).toBeLessThan(0.02);
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await expect.poll(avancee).toBeGreaterThan(0.98);
});

const texteLisible = (page: Page) =>
  page.locator('.encre-au-fil').evaluateAll((els) => els.map((el) => getComputedStyle(el).color));

test('mouvement réduit : les grandes phrases sont à l’encre d’emblée', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const chemin of ['/', '/a-propos']) {
    await page.goto(chemin);
    const couleurs = await texteLisible(page);
    expect(couleurs.length, chemin).toBeGreaterThan(0);
    for (const couleur of couleurs) expect(couleur).toBe('rgb(34, 29, 24)');
  }
});

test('contact : l’adresse e-mail se copie d’un geste', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:4321' });
  await page.goto('/contact');
  const copier = page.getByRole('button', { name: /Copier.*l’adresse e-mail/ });
  await copier.click();
  await expect(page.locator('[data-copier]')).toContainText('Copié');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('conciergeriesudsignature@gmail.com');
});

test('étude : les services cochés partent en une seule ligne lisible', async ({ page }) => {
  await page.goto('/proprietaires');
  const valeur = await page.locator('form[name="etude-proprietaire"]').evaluate((form: HTMLFormElement) => {
    for (const c of form.querySelectorAll<HTMLInputElement>('input[name="services"]')) c.checked = ['Entretien', 'Commercialisation'].includes(c.value);
    return new FormData(form).getAll('services');
  });
  expect(valeur).toEqual(['Commercialisation, Entretien']);
});

test('animations au défilement : la compression des styles les laisse intactes', async () => {
  const dossier = 'dist-lancement';
  const { globSync, readFileSync } = await import('node:fs');
  const fichiers = globSync(`${dossier}/**/*.{css,html}`);
  expect(fichiers.length).toBeGreaterThan(10);
  for (const fichier of fichiers) {
    const fautes = readFileSync(fichier, 'utf8').match(/[{;]animation:[^;}]*(?:view\(|scroll\(|\s--[\w-]+)[^;}]*/g) ?? [];
    expect(fautes, fichier).toEqual([]);
  }
});

test('la phrase d’accueil passe à l’encre pendant qu’on la lit', async ({ page }) => {
  await page.setViewportSize(ordinateur);
  await page.goto('/');
  const phrase = page.locator('.encre-au-fil').first();
  const encre = () => phrase.evaluate((el) => parseFloat(getComputedStyle(el).backgroundPositionY));
  await phrase.evaluate((el) => el.scrollIntoView({ block: 'end', behavior: 'instant' }));
  expect(await encre()).toBeGreaterThan(50);
  await phrase.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await expect.poll(encre).toBeLessThan(5);
});
