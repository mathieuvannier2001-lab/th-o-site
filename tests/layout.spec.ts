import { test, expect, PAGES } from './fixtures';

for (const path of PAGES) {
  for (const width of [320, 1440]) {
    test(`${path} à ${width}px : les deux CTA d'en-tête sont visibles et bien liés`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      const header = page.locator('header.site-header');
      const confier = header.getByRole('link', { name: 'Confier mon logement', exact: true });
      const reserver = header.getByRole('link', { name: 'Réserver', exact: true });
      await expect(confier).toBeVisible();
      await expect(reserver).toBeVisible();
      await expect(confier).toHaveAttribute('href', '/proprietaires#etude');
      await expect(reserver).toHaveAttribute('href', '/logements');
    });

    test(`${path} à ${width}px : aucun débordement horizontal`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test(`${path} : un seul h1, bandeau maquette, pied de page complet`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('h1')).toHaveCount(1);
    const bandeau = page.locator('.bandeau-maquette');
    await expect(bandeau).toBeVisible();
    await expect(bandeau).toContainText('Maquette de la nouvelle version');
    const footer = page.locator('footer.site-footer');
    for (const name of ['Mentions légales', 'Confidentialité', 'Cookies']) {
      await expect(footer.getByRole('link', { name })).toBeVisible();
    }
    await expect(footer).toContainText('47 cours Gabriel Péri');
    await expect(page.getByRole('link', { name: 'Écrire sur WhatsApp' })).toBeVisible();
  });
}

test('le logo ramène à l’accueil', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('header.site-header').getByRole('link', { name: /Sud Signature/ }).first()).toHaveAttribute('href', '/');
});

test('menu mobile : ouverture, aria-expanded et fermeture par Échap', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const bouton = page.getByRole('button', { name: 'Menu' });
  await expect(bouton).toHaveAttribute('aria-expanded', 'false');
  await bouton.click();
  await expect(bouton).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Nos services' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(bouton).toHaveAttribute('aria-expanded', 'false');
});

test('les icônes gardent leurs formes (rectangle de l’icône e-mail)', async ({ page }) => {
  await page.goto('/');
  const rect = page.locator('footer.site-footer a[href^="mailto:"] svg rect');
  await expect(rect).toHaveAttribute('width', '20');
  await expect(rect).toHaveAttribute('height', '16');
});

test('sur mobile, le bouton WhatsApp attend un premier défilement pour ne pas masquer les portes de l’accueil', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const bouton = page.locator('.whatsapp-flottant');
  await expect(bouton).toBeHidden();
  await page.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' }));
  await expect(bouton).toBeVisible();
});

test('sur ordinateur, le bouton WhatsApp est visible dès l’arrivée', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.whatsapp-flottant')).toBeVisible();
});

for (const largeur of [390, 1024, 1200, 1440]) {
  test(`l’arche décorative de l’appel final ne traverse pas le texte (${largeur} px)`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 900 });
    await page.goto('/');
    const chevauche = await page.evaluate(() => {
      const arche = document.querySelector('.appel__arche');
      if (!arche || getComputedStyle(arche).display === 'none') return false;
      const a = arche.getBoundingClientRect();
      return [...document.querySelectorAll('.appel__texte > *')].some((el) => {
        const r = el.getBoundingClientRect();
        return r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top;
      });
    });
    expect(chevauche).toBe(false);
  });
}

test('sur mobile, la carte reste lisible, entière dans son arche, avec une légende homogène', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/contact');
  const mesures = await page.evaluate(() => {
    const fenetre = document.querySelector('.carte__fenetre')!.getBoundingClientRect();
    const svg = document.querySelector<SVGSVGElement>('.carte__fenetre svg')!;
    const echelle = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
    const textes = [...svg.querySelectorAll('text')].map((t) => ({
      commune: t.classList.contains('carte__nom'),
      taille: parseFloat(getComputedStyle(t).fontSize) * echelle,
    }));
    // Chaque halo de commune doit tenir dans la fenêtre : rectangle surmonté d'un demi-cercle.
    const rayon = fenetre.width / 2;
    const centre = { x: fenetre.left + rayon, y: fenetre.top + rayon };
    const halos = [...svg.querySelectorAll('.carte__halo')].map((c) => {
      const r = c.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2, demi = r.width / 2;
      if (y >= centre.y) return x - demi >= fenetre.left && x + demi <= fenetre.right && y + demi <= fenetre.bottom;
      return Math.hypot(x - centre.x, y - centre.y) + demi <= rayon;
    });
    return { textes, halos };
  });
  for (const { commune, taille } of mesures.textes) expect(taille).toBeGreaterThanOrEqual(commune ? 12 : 10);
  expect(mesures.halos.every(Boolean)).toBe(true);
  // Aucune étiquette n'en recouvre une autre, ni ne sort de la fenêtre.
  const conflits = await page.locator('.carte__fenetre').evaluate((fenetre) => {
    const f = fenetre.getBoundingClientRect();
    const noms = [...fenetre.querySelectorAll('.carte__nom')].map((t) => ({ nom: t.textContent, r: t.getBoundingClientRect() }));
    const halos = [...fenetre.querySelectorAll('.carte__commune')].map((g) => ({ nom: g.getAttribute('data-commune'), r: g.querySelector('.carte__halo')!.getBoundingClientRect() }));
    const croise = (a: DOMRect, b: DOMRect) => a.left < b.right && a.right > b.left && a.top + 3 < b.bottom - 3 && a.bottom - 3 > b.top + 3;
    const liste: string[] = [];
    noms.forEach((a, i) => {
      if (a.r.left < f.left || a.r.right > f.right || a.r.bottom > f.bottom) liste.push(`${a.nom} sort de la carte`);
      noms.slice(i + 1).forEach((b) => croise(a.r, b.r) && liste.push(`${a.nom} / ${b.nom}`));
      halos.forEach((h) => h.nom !== a.nom && croise(a.r, h.r) && liste.push(`${a.nom} / point ${h.nom}`));
    });
    return liste;
  });
  expect(conflits).toEqual([]);
  const largeurs = await page.locator('.carte__legende svg').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().width)));
  expect(new Set(largeurs).size).toBe(1);
});

test('sur mobile, les repères d’étapes du formulaire tiennent chacun dans leur colonne', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/proprietaires');
  const reperes = page.locator('.etude__reperes li');
  await expect(reperes.first()).toBeVisible();
  const debords = await reperes.evaluateAll((lis) =>
    lis.map((li) => li.querySelector('.etude__libelle')!.getBoundingClientRect().right - li.getBoundingClientRect().right),
  );
  for (const debord of debords) expect(debord).toBeLessThanOrEqual(0.5);
});

test('sur ordinateur, l’encadré de réservation est une carte fermée, à la hauteur de son contenu', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/logements/appartement-travertin');
  const mesure = await page.locator('#reserver').evaluate((el) => {
    const boite = el.getBoundingClientRect();
    return {
      hauteur: boite.height,
      contenu: el.lastElementChild!.getBoundingClientRect().bottom - boite.top,
      bordureBas: getComputedStyle(el).borderBottomWidth,
    };
  });
  expect(mesure.hauteur).toBeLessThan(mesure.contenu + 80);
  expect(mesure.bordureBas).toBe('1px');
});

test('l’en-tête collant masque entièrement le contenu qui défile dessous', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const fond = await page.locator('header.site-header').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(fond).toMatch(/^rgb\(\d+, \d+, \d+\)$/);
});

for (const largeur of [1100, 1280, 1440]) {
  test(`arcade des services à ${largeur} px : chaque texte tient dans son arche`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 900 });
    await page.goto('/');
    const debords = await page.locator('.arcade__arche').evaluateAll((arches) =>
      arches.flatMap((arche) => {
        const cadre = arche.getBoundingClientRect();
        return [...arche.querySelectorAll('h3, p')].filter((el) => {
          const plage = document.createRange();
          plage.selectNodeContents(el);
          const texte = plage.getBoundingClientRect();
          return texte.left < cadre.left + 4 || texte.right > cadre.right - 4;
        }).map((el) => el.textContent);
      }),
    );
    expect(debords).toEqual([]);
  });
}

test('à propos : la devise est écrite à la main', async ({ page }) => {
  await page.goto('/a-propos');
  await expect(page.getByText('Votre bien, notre signature.')).toHaveCSS('font-family', /Allura/);
});
