import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { dernierDepart, estOccupee, fusionner, lireIcal } from '../src/lib/calendrier';
import disponibilites from '../netlify/functions/disponibilites.mts';

const FICHE = '/logements/appartement-travertin';
const ical = (...evenements: string[]) =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', ...evenements.flatMap((e) => ['BEGIN:VEVENT', e, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');

test('lecture iCal : jours entiers, heures, lignes repliées et réservations annulées', () => {
  expect(lireIcal(ical('DTSTART;VALUE=DATE:20270115\r\nDTEND;VALUE=DATE:20270118\r\nSUMMARY:Reserved'))).toEqual([{ du: '2027-01-15', au: '2027-01-18' }]);
  // 15 h UTC le 1er juillet ; départ à 9 h UTC : la nuit du 4 reste libre.
  expect(lireIcal(ical('DTSTART:20270701T150000Z\r\nDTEND:20270704T090000Z'))).toEqual([{ du: '2027-07-01', au: '2027-07-04' }]);
  // Blocage jusqu'à 23 h 59 : la dernière nuit est prise.
  expect(lireIcal(ical('DTSTART;TZID=Europe/Paris:20270701T000000\r\nDTEND;TZID=Europe/Paris:20270704T235900'))).toEqual([{ du: '2027-07-01', au: '2027-07-05' }]);
  expect(lireIcal(ical('DTSTART;VALUE=DA\r\n TE:20270115'))).toEqual([{ du: '2027-01-15', au: '2027-01-16' }]);
  expect(lireIcal(ical('DTSTART;VALUE=DATE:20270115\r\nDTEND;VALUE=DATE:20270118\r\nSTATUS:CANCELLED'))).toEqual([]);
});

test('lecture iCal : un calendrier illisible est refusé, jamais lu comme libre', () => {
  expect(() => lireIcal('<html>Connexion</html>')).toThrow();
  expect(() => lireIcal('BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART:20270115')).toThrow();
  expect(() => lireIcal(ical('SUMMARY:Sans date'))).toThrow();
  expect(() => lireIcal(ical('DTSTART;VALUE=DATE:20270115\r\nRRULE:FREQ=WEEKLY'))).toThrow();
});

test('périodes : fusion, nuits prises et dernier départ possible', () => {
  const periodes = fusionner([{ du: '2027-01-20', au: '2027-01-22' }, { du: '2027-01-15', au: '2027-01-18' }, { du: '2027-01-17', au: '2027-01-20' }]);
  expect(periodes).toEqual([{ du: '2027-01-15', au: '2027-01-22' }]);
  expect(estOccupee('2027-01-21', periodes)).toBe(true);
  expect(estOccupee('2027-01-22', periodes), 'jour du départ').toBe(false);
  expect(dernierDepart('2027-01-12', periodes)).toBe('2027-01-15');
  expect(dernierDepart('2027-01-25', periodes)).toBeNull();
});

test.describe('fonction disponibilites', () => {
  test.describe.configure({ mode: 'serial' });
  const CLE = 'CALENDRIER_APPARTEMENT_TRAVERTIN';
  const reseau = globalThis.fetch;
  const appeler = (logement = 'appartement-travertin') => disponibilites(new Request('https://exemple.test/api'), { params: { logement } });
  const repondre = (corps: Record<string, string | null>) => {
    globalThis.fetch = (async (url: string) => {
      const texte = corps[String(url)];
      return texte === null ? new Response('', { status: 500 }) : new Response(texte);
    }) as typeof fetch;
  };
  test.afterEach(() => { globalThis.fetch = reseau; delete process.env[CLE]; });

  test('réunit les plateformes et ne laisse sortir que des dates', async () => {
    process.env[CLE] = 'https://a.test/secret-a\nhttps://b.test/secret-b';
    repondre({
      'https://a.test/secret-a': ical('DTSTART;VALUE=DATE:29990115\r\nDTEND;VALUE=DATE:29990118\r\nSUMMARY:Jeanne Martin\r\nDESCRIPTION:Tel 0600000000', 'DTSTART;VALUE=DATE:20200115\r\nDTEND;VALUE=DATE:20200118'),
      'https://b.test/secret-b': ical('DTSTART;VALUE=DATE:29990118\r\nDTEND;VALUE=DATE:29990120'),
    });
    const reponse = await appeler();
    expect(reponse.status).toBe(200);
    expect(reponse.headers.get('netlify-cdn-cache-control')).toContain('durable');
    const texte = await reponse.text();
    expect(JSON.parse(texte).occupe).toEqual([{ du: '2999-01-15', au: '2999-01-20' }]);
    expect(texte).not.toMatch(/Martin|0600|secret/);
  });

  test('une plateforme injoignable : aucune date plutôt qu’un calendrier faux', async () => {
    process.env[CLE] = 'https://a.test/secret-a https://b.test/secret-b';
    repondre({ 'https://a.test/secret-a': ical(), 'https://b.test/secret-b': null });
    const reponse = await appeler();
    expect(reponse.status).toBe(503);
    expect(await reponse.text()).not.toMatch(/occupe|secret/);
  });

  test('logement sans lien réglé ou inconnu : réponse vide', async () => {
    expect((await appeler()).status).toBe(204);
    expect((await appeler('../etc')).status).toBe(204);
  });
});

const ouvrir = async (page: Page, reponse: object = {}, adresse = FICHE) => {
  await page.clock.setFixedTime(new Date('2027-01-10T10:00:00Z'));
  await page.route('**/api/disponibilites/*', (route) => route.fulfill({
    json: { majLe: '2027-01-10T09:45:00Z', occupe: [{ du: '2027-01-15', au: '2027-01-18' }] }, ...reponse,
  }));
  await page.goto(adresse);
};

// Site public : la maquette, elle, montre alors un exemple annoncé comme tel (tests/exemple-planning.spec.ts).
for (const status of [204, 404, 503]) {
  test(`calendrier absent si les disponibilités manquent (${status})`, async ({ page }) => {
    await ouvrir(page, { status, json: undefined, body: '' }, `http://localhost:4322${FICHE}`);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('.dispo')).toBeHidden();
    await expect(page.locator('#reserver').getByRole('link', { name: 'Réserver sur Airbnb' })).toBeVisible();
  });
}

test('choix des dates : nuits prises bloquées, lien Airbnb avec les dates', async ({ page }) => {
  await ouvrir(page);
  const calendrier = page.locator('.dispo');
  const jour = (nom: RegExp) => calendrier.getByRole('button', { name: nom });
  await expect(calendrier.getByRole('heading', { name: 'Disponibilités' })).toBeVisible();
  await expect(jour(/^samedi 9 janvier/)).toHaveAttribute('aria-disabled', 'true');
  await expect(jour(/^vendredi 15 janvier.*occupé/)).toHaveAttribute('aria-disabled', 'true');
  await expect(jour(/^lundi 18 janvier/)).not.toHaveAttribute('aria-disabled', 'true');

  await jour(/^mardi 12 janvier/).click();
  await expect(calendrier.getByRole('status')).toContainText(/départ/);
  await expect(jour(/^vendredi 15 janvier/), 'départ possible le matin où d’autres arrivent').not.toHaveAttribute('aria-disabled', 'true');
  await expect(jour(/^mercredi 20 janvier/), 'pas de séjour à cheval sur une réservation').toHaveAttribute('aria-disabled', 'true');
  await jour(/^vendredi 15 janvier/).click();
  await expect(calendrier.getByRole('status')).toContainText(/12 janvier.*15 janvier.*3\snuits/);
  const lien = calendrier.getByRole('link', { name: /Airbnb/ });
  await expect(lien).toHaveAttribute('href', 'https://www.airbnb.fr/rooms/1843575112025179633?check_in=2027-01-12&check_out=2027-01-15');
  await calendrier.getByRole('button', { name: 'Effacer les dates' }).click();
  await expect(lien).toHaveAttribute('href', 'https://www.airbnb.fr/rooms/1843575112025179633');
  await expect(calendrier).toContainText(/10\s?[h:]\s?45/);
});

test('calendrier au clavier : flèches, mois suivant et choix', async ({ page }) => {
  await ouvrir(page);
  const calendrier = page.locator('.dispo');
  await calendrier.locator('button[data-jour="2027-01-10"]').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await expect(calendrier.locator('button[data-jour="2027-01-18"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(calendrier.locator('button[data-jour="2027-01-18"]')).toBeFocused();
  await page.keyboard.press('PageDown');
  await expect(calendrier.locator('button[data-jour="2027-02-18"]')).toBeFocused();
  await expect(calendrier.locator('button[tabindex="0"][data-jour]')).toHaveCount(1);
});

for (const largeur of [360, 1000, 1440]) {
  test(`calendrier à ${largeur} px : lisible, accessible, sans débordement`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ouvrir(page);
    await expect(page.locator('.dispo')).toBeVisible();
    await expect(page.locator('.dispo table')).toHaveCount(largeur === 1440 ? 2 : 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const cible = (await page.locator('.dispo button[data-jour="2027-01-20"]').boundingBox())!;
    expect(Math.min(cible.width, cible.height)).toBeGreaterThanOrEqual(36);
    const { violations } = await new AxeBuilder({ page }).include('.dispo').analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  });
}
