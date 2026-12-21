import { test, expect } from './fixtures';

const CHAMPS_ETUDE = ['nom', 'prenom', 'email', 'telephone', 'ville', 'type_logement', 'surface', 'chambres', 'capacite', 'message'];

async function remplirEtude(page: import('@playwright/test').Page) {
  await page.locator('[name="ville"]').fill('Montpellier');
  await page.locator('[name="type_logement"]').selectOption({ label: 'Appartement' });
  await page.locator('[name="surface"]').fill('42');
  await page.locator('[name="chambres"]').fill('1');
  await page.locator('[name="capacite"]').fill('2');
}

async function remplirCoordonnees(page: import('@playwright/test').Page) {
  await page.locator('[name="nom"]').fill('Martin');
  await page.locator('[name="prenom"]').fill('Claire');
  await page.locator('[name="email"]').fill('claire.martin@example.com');
  await page.locator('[name="telephone"]').fill('06 12 34 56 78');
}

test('formulaire d’étude : champs du cahier, consentement et réglages Netlify', async ({ page }) => {
  await page.goto('/proprietaires');
  const form = page.locator('form[name="etude-proprietaire"]');
  await expect(form).toHaveAttribute('method', /post/i);
  await expect(form).toHaveAttribute('action', '/merci');
  await expect(form).toHaveAttribute('data-netlify', 'true');
  await expect(form).toHaveAttribute('netlify-honeypot', 'bot-field');
  await expect(form.locator('input[name="form-name"]')).toHaveValue('etude-proprietaire');
  await expect(form.locator('[name="bot-field"]')).toBeHidden();
  for (const nom of CHAMPS_ETUDE) {
    const champ = form.locator(`[name="${nom}"]`);
    await expect(champ, nom).toHaveCount(1);
    expect(await champ.evaluate((el) => (el as HTMLInputElement).labels?.length ?? 0), `libellé de ${nom}`).toBeGreaterThan(0);
  }
  const consentement = form.locator('input[name="consentement"]');
  await expect(consentement).toHaveAttribute('type', 'checkbox');
  await expect(consentement).toHaveAttribute('required', '');
  // L'étape 3 est masquée tant qu'on n'y est pas : on vérifie le lien dans le code de la page.
  await expect(form.locator('a[href="/confidentialite"]')).toHaveText(/politique de confidentialité/i);
});

test('formulaire d’étude avec JS : chaque étape bloque tant qu’un champ requis est vide', async ({ page }) => {
  await page.goto('/proprietaires#etude');
  const form = page.locator('form[name="etude-proprietaire"]');
  const etape1 = form.locator('fieldset[data-etape="1"]');
  const etape2 = form.locator('fieldset[data-etape="2"]');
  const etape3 = form.locator('fieldset[data-etape="3"]');
  await expect(etape1).toBeVisible();
  await expect(etape2).toBeHidden();

  await form.getByRole('button', { name: 'Continuer' }).click();
  await expect(etape1).toBeVisible();
  await expect(etape1.getByText('Indiquez la ville du logement.')).toBeVisible();
  await expect(form.locator('[name="ville"]')).toBeFocused();
  await expect(form.locator('[name="ville"]')).toHaveAttribute('aria-invalid', 'true');

  await remplirEtude(page);
  await form.getByRole('button', { name: 'Continuer' }).click();
  await expect(etape2).toBeVisible();
  await expect(etape1).toBeHidden();

  await form.getByRole('button', { name: 'Continuer' }).click();
  await expect(etape2.getByText('Indiquez votre nom.')).toBeVisible();
  await form.locator('[name="email"]').fill('pas-un-email');
  await form.getByRole('button', { name: 'Continuer' }).click();
  await expect(etape2.getByText('Indiquez une adresse e-mail valide, par exemple nom@domaine.fr.')).toBeVisible();

  await form.getByRole('button', { name: 'Retour' }).click();
  await expect(etape1).toBeVisible();
  await expect(form.locator('[name="ville"]')).toHaveValue('Montpellier');
  await form.getByRole('button', { name: 'Continuer' }).click();

  await remplirCoordonnees(page);
  await form.getByRole('button', { name: 'Continuer' }).click();
  await expect(etape3).toBeVisible();

  await form.getByRole('button', { name: 'Envoyer ma demande' }).click();
  await expect(etape3.getByText('Cochez cette case pour que nous puissions vous recontacter.')).toBeVisible();
  await expect(page).toHaveURL(/\/proprietaires/);

  await form.locator('[name="message"]').fill('Appartement disponible à partir du printemps.');
  await form.locator('input[name="consentement"]').check();
  const envoi = page.waitForRequest((req) => req.method() === 'POST');
  await form.getByRole('button', { name: 'Envoyer ma demande' }).click();
  const requete = await envoi;
  const donnees = new URLSearchParams(requete.postData() ?? '');
  expect(donnees.get('form-name')).toBe('etude-proprietaire');
  expect(donnees.get('email')).toBe('claire.martin@example.com');
  expect(donnees.get('type_logement')).toBe('Appartement');
  await expect(page).toHaveURL(/\/merci$/);
  await expect(page.locator('h1')).toContainText('Merci');
});

test('formulaire de contact : champs, consentement et envoi', async ({ page }) => {
  await page.goto('/contact');
  const form = page.locator('form[name="contact"]');
  await expect(form).toHaveAttribute('data-netlify', 'true');
  await expect(form).toHaveAttribute('action', '/merci');
  await expect(form.locator('input[name="form-name"]')).toHaveValue('contact');
  await expect(form.getByRole('link', { name: /politique de confidentialité/i })).toHaveAttribute('href', '/confidentialite');
  await form.getByRole('button', { name: 'Envoyer le message' }).click();
  await expect(form.getByText('Indiquez votre nom.')).toBeVisible();
  await form.getByLabel('Nom et prénom').fill('Claire Martin');
  await form.getByLabel('E-mail').fill('claire.martin@example.com');
  await form.getByLabel('Je suis voyageur ou voyageuse').check();
  await form.getByLabel('Votre message').fill('Le studio est-il disponible en mai ?');
  await form.locator('input[name="consentement"]').check();
  await form.getByRole('button', { name: 'Envoyer le message' }).click();
  await expect(page).toHaveURL(/\/merci$/);
});

test.describe('sans JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('formulaire d’étude : les trois étapes s’affichent et l’envoi natif fonctionne', async ({ page }) => {
    // Défilement fluide désactivé : sur un long formulaire, Playwright relance le défilement
    // à chaque essai et l'élément n'est jamais « stable ».
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/proprietaires');
    const form = page.locator('form[name="etude-proprietaire"]');
    for (const n of ['1', '2', '3']) await expect(form.locator(`fieldset[data-etape="${n}"]`)).toBeVisible();
    await expect(form.getByRole('button', { name: 'Continuer' })).toHaveCount(0);
    await remplirEtude(page);
    await remplirCoordonnees(page);
    await form.locator('input[name="consentement"]').check();
    const envoi = page.waitForRequest((req) => req.method() === 'POST');
    await form.getByRole('button', { name: 'Envoyer ma demande' }).click();
    const requete = await envoi;
    expect(new URLSearchParams(requete.postData() ?? '').get('form-name')).toBe('etude-proprietaire');
    await expect(page).toHaveURL(/\/merci$/);
    await expect(page.locator('h1')).toContainText('Merci');
  });

  test('tout le contenu de l’accueil reste visible', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    const sections = page.locator('main > [data-section]');
    await expect(sections).toHaveCount(8);
    for (const section of await sections.all()) {
      await expect(section).toBeVisible();
      const opacite = await section.evaluate((el) => getComputedStyle(el).opacity);
      expect(opacite).toBe('1');
    }
  });
});
