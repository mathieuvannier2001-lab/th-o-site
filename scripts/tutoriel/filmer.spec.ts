// Parcourt les deux espaces comme une personne, et garde une vue par étape : l'image, la zone montrée, les repères.
// La suite (flèches, légendes, montage) est dans scene.html et monter.mjs.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { chromium, expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { HEURE, ouvrirFictif } from './fictif';

const DOSSIER = process.env.TUTORIEL ?? '/tmp/tutoriel-sud-signature';
type Boite = { x: number; y: number; l: number; h: number };
type Cible = { ou: Locator; dit?: string; cote?: 'gauche' | 'droite' | 'haut' | 'bas'; marge?: number; dx?: number; dy?: number; ecart?: number; vers?: number; creux?: number; /** Largeur gardée, depuis la gauche, ou depuis la droite si négative. */ coupe?: number };
type Etape = { titre: string; texte?: string; cibles: Cible[]; cadre?: Locator[]; zoom?: number; clic?: Locator; tenir?: number };
const ECRANS = {
  bureau: { fenetre: { width: 1000, height: 751 }, l: 1236, h: 928 },
  telephone: { fenetre: { width: 390, height: 728 }, l: 512, h: 956 },
};

test('tournage', async () => {
  await rm(`${DOSSIER}/plans`, { recursive: true, force: true });
  await mkdir(`${DOSSIER}/plans`, { recursive: true });
  const plans: object[] = [];
  const { s, liens, lien } = await ouvrirFictif();
  const navigateur: Browser = await chromium.launch({ channel: 'chromium', args: ['--lang=fr-FR'], env: { ...process.env, LANGUAGE: 'fr', LANG: 'fr_FR.UTF-8' } as Record<string, string> });
  const ouvrir = async (jeton: string, ecran: keyof typeof ECRANS) => {
    const c = await navigateur.newContext({ viewport: ECRANS[ecran].fenetre, deviceScaleFactor: ecran === 'telephone' ? 3 : 2, reducedMotion: 'reduce', locale: 'fr-FR', timezoneId: 'Europe/Paris' });
    c.setDefaultTimeout(4000); c.setDefaultNavigationTimeout(8000);
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date(HEURE));
    await p.goto(`${s.adresse}/espace#${jeton}`);
    await p.waitForURL(/\/espace\/\w+/);
    await expect(p.locator('[data-espace][data-pret]')).toBeAttached();
    await p.addStyleTag({ content: '.whatsapp-flottant, [class*="whatsapp-fl"] { display: none !important; } .site-header { position: static !important; } .site-header::after { display: none !important; } html { scrollbar-gutter: auto !important; } * { caret-color: transparent !important; }' });
    return p;
  };
  let chapitre = '', page: Page, ecran: keyof typeof ECRANS, numero = 0;
  const carte = (c: object) => plans.push({ carte: true, ...c });
  const boite = async (l: Locator): Promise<Boite> => { const b = await l.boundingBox(); if (!b) throw new Error(`rien à montrer : ${l}`); return { x: b.x, y: b.y, l: b.width, h: b.height }; };

  /** Une vue : on amène la zone au milieu, on photographie l'écran, on note où sont les repères. */
  const vue = async (e: Etape) => {
    const zone = e.cadre ?? e.cibles.map((c) => c.ou);
    const fenetre = ECRANS[ecran].fenetre;
    const boites = async () => Promise.all(zone.map(boite));
    const autour = (bs: Boite[]) => { const x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y)); return { x, y, l: Math.max(...bs.map((b) => b.x + b.l)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y }; };
    const z = autour(await boites());
    const haut = 36;
    await page.evaluate((dy) => window.scrollBy({ top: dy, behavior: 'instant' }), z.h > fenetre.height - haut - 30 ? z.y - haut : z.y + z.h / 2 - (fenetre.height + haut - 20) / 2);
    await page.waitForTimeout(260);
    const vu = autour(await boites());
    const k0 = ECRANS[ecran].l / fenetre.width, k = k0 * (e.zoom ?? 1);
    const borner = (centre: number, taille: number, total: number) => Math.min(total - taille, Math.max(0, centre - taille / 2));
    const [l, h] = [ECRANS[ecran].l / k, ECRANS[ecran].h / k];
    const image = `${DOSSIER}/plans/${String(numero++).padStart(2, '0')}.png`;
    await page.screenshot({ path: image });
    plans.push({
      chapitre, ecran, page: page.url().split('/').pop() + ecran, titre: e.titre, texte: e.texte, tenir: e.tenir, image: `file://${image}`, largeur: fenetre.width,
      defile: await page.evaluate(() => Math.round(scrollY)), vue: { x: borner(vu.x + vu.l / 2, l, fenetre.width), y: borner(vu.y + vu.h / 2, h, fenetre.height), k },
      cibles: await Promise.all(e.cibles.map(async ({ ou, coupe, ...c }) => {
        const b = await boite(ou);
        return { ...c, boite: coupe ? { ...b, x: coupe < 0 ? b.x + b.l + coupe : b.x, l: Math.abs(coupe) } : b };
      })),
      clic: e.clic && await boite(e.clic),
    });
    if (e.clic) { await e.clic.click(); await page.mouse.move(0, 0); await page.waitForTimeout(350); }
  };
  const onglet = (nom: string) => page.getByRole('tab', { name: new RegExp(`^${nom}`) }).click();
  const ici = (sel: string) => page.locator('[role=tabpanel]:visible').locator(sel);
  const fermerAnnonce = async () => { const b = page.locator('[data-fermer-annonce]'); if (await b.isVisible()) await b.click(); };

  carte({ logo: true, titre: 'Visite de vos espaces', texte: 'La gestion pour vous deux, le suivi pour vos propriétaires.', tenir: 4.6 });

  // Filmé d'abord, tant qu'il reste des ménages à noter ; montré après les réglages.
  chapitre = 'Prestataire'; ecran = 'telephone'; page = await ouvrir(liens.sonia, ecran);
  const s1 = page.locator('[data-confirmer] > li').first();
  await vue({ titre: 'Ce que voit le prestataire', texte: 'Ses ménages et ses heures. Aucun montant.', cadre: [s1], cibles: [
    { ou: s1.locator('.menage__consignes'), dit: 'Vos consignes', cote: 'gauche' }, { ou: s1.locator('.durees'), dit: 'Un geste, vous le voyez', cote: 'droite' }] });
  const prestataire = plans.splice(-1);

  // ---------- Gestion, au téléphone
  carte({ titre: 'L’espace de gestion', texte: 'Pour Théo et Kevin, sur téléphone et ordinateur.', tenir: 3.4 });
  chapitre = 'Entrer'; ecran = 'telephone'; page = await ouvrir(liens.theo, ecran);
  await vue({ titre: 'Un lien, pas de mot de passe', texte: 'Touchez votre lien personnel. L’appareil reste connecté 90 jours.', cibles: [
    { ou: page.locator('h1'), dit: 'C’est votre espace', cote: 'droite' }, { ou: page.locator('.gestion__onglets'), dit: 'Sept onglets, à faire glisser', cote: 'gauche', marge: 2 }], cadre: [page.locator('h1'), page.locator('.gestion__onglets')] });

  chapitre = 'À faire';
  const c1 = ici('[data-confirmer] > li').first();
  await vue({ titre: 'Noter un ménage', texte: 'Les départs arrivent tout seuls d’Airbnb et de Booking.com.', cadre: [c1], cibles: [
    { ou: c1.locator('.pastilles').first(), dit: '1. Qui l’a fait', cote: 'gauche' }, { ou: c1.locator('.durees'), dit: '2. Le temps passé : c’est noté', cote: 'droite' }], clic: c1.locator('.duree[data-usuelle]') });
  await vue({ titre: 'Une erreur ? Annulez', texte: 'Tout se corrige aussi plus tard, dans « Ménages ».', cibles: [{ ou: page.locator('[data-annonce] [data-annuler]'), dit: 'Revient en arrière', cote: 'droite' }], cadre: [ici('h2')] });
  await fermerAnnonce();
  const c2 = ici('[data-confirmer] > li').first();
  await vue({ titre: 'Un prestataire s’en est chargé ?', texte: 'Ajoutez-le depuis la carte du ménage.', cadre: [c2], cibles: [{ ou: c2.locator('[data-ajouter-prestataire]'), dit: 'Son nom suffit', cote: 'droite' }], clic: c2.locator('[data-ajouter-prestataire]') });
  await c2.locator('[data-nom-prestataire]').fill('Azur Propreté');
  await c2.locator('[data-creer-prestataire]').click(); await fermerAnnonce();
  await c2.getByRole('radio', { name: 'Prix fixe' }).check();
  await c2.locator('[data-prix-montant]').fill('45'); await c2.locator('[data-prix-montant]').blur();
  await vue({ titre: 'Un prix pour ce ménage', texte: 'Ni le prestataire ni le propriétaire ne voient ces prix.', cadre: [c2.locator('.pastilles').first(), c2.locator('.menage__plus')], cibles: [
    { ou: c2.locator('.pastilles.prix'), dit: 'Habituel, fixe ou à l’heure', cote: 'gauche' }, { ou: c2.locator('.menage__plus'), dit: 'Rien à noter ? Écartez-le', cote: 'droite' }], clic: c2.locator('.duree[data-usuelle]') });
  await fermerAnnonce();
  await vue({ titre: 'Un propriétaire veut ses dates', texte: 'Fermez-les sur Airbnb et Booking.com, puis dites-le ici.', cadre: [ici('[data-demandes]')], cibles: [
    { ou: ici('[data-demandes] li').first().locator('strong').first(), marge: 4, dit: 'Sa demande', cote: 'droite' }, { ou: ici('[data-demandes]').getByRole('button', { name: /^C’est fermé/ }), dit: 'Camille le voit confirmé', cote: 'gauche' }] });

  // ---------- Gestion, sur l'ordinateur
  ecran = 'bureau'; page = await ouvrir(liens.theo, ecran);
  const prevoir = ici('.bloc', ).filter({ has: page.getByRole('heading', { name: 'Les dix prochains jours' }) });
  await vue({ titre: 'Les dix prochains jours', texte: 'Le même espace, sur l’ordinateur.', cibles: [{ ou: prevoir, dit: 'Arrivées, départs, ménages', cote: 'bas', dx: -200 }], cadre: [prevoir] });
  await page.getByRole('form', { name: 'Noter une dépense' }).locator('[name=quoi]').fill('Capsules de café');
  await page.getByRole('form', { name: 'Noter une dépense' }).locator('[name=montant]').fill('12,90');
  await vue({ titre: 'Dépenses et temps passé', texte: 'Un achat se note en trois champs, refacturé ou non.', cibles: [
    { ou: page.getByRole('form', { name: 'Noter une dépense' }).locator('.champ', { has: page.locator('#dep-ticket') }), dit: 'Gardez la photo du ticket', cote: 'droite', dy: -60 }], cadre: [page.getByRole('form', { name: 'Noter une dépense' }), page.getByRole('form', { name: 'Noter du temps' })] });

  chapitre = 'Ménages'; await onglet('Ménages');
  await vue({ titre: 'Les heures de chacun', texte: 'Et ce que vous devez à chaque prestataire.', cadre: [ici('[data-heures-mois]'), ici('[data-menages-mois] > li').first()], cibles: [
    { ou: ici('[data-heures-mois] tr').filter({ hasText: 'Sonia' }).locator('td').last(), coupe: -96, dit: 'À payer ce mois-ci', cote: 'bas', dx: -190, ecart: 110 }] });
  const ligne = ici('[data-menages-mois] > li').first();
  await vue({ titre: 'Corriger, supprimer', texte: 'Heures, personne et prix se reprennent après coup.', cadre: [ligne, ici('[data-menages-mois] > li').nth(2)], cibles: [{ ou: ligne.locator('.gestion__gestes'), dit: 'Sur chaque ménage', cote: 'gauche', dy: 60 }], clic: ligne.getByRole('button', { name: /^Corriger/ }) });
  await vue({ titre: 'Corriger, supprimer', texte: 'Heures, personne et prix se reprennent après coup.', cadre: [ligne], cibles: [{ ou: ligne.locator('.gestion__gestes, [data-enregistrer-correction]').last(), dit: 'Changez, enregistrez', cote: 'bas', dx: 90, ecart: 44 }], tenir: 3.4 });
  await ligne.getByRole('button', { name: 'Ne rien changer' }).click();
  const wa = ici('[data-zone=planning]').getByRole('link', { name: /WhatsApp/ }).or(ici('[data-zone=planning]').getByRole('button', { name: /WhatsApp/ })).first();
  await vue({ titre: 'Le planning part en un geste', texte: 'Deux semaines de ménages, à envoyer ou à mettre dans votre agenda. À gauche, les ménages hors séjour.', cadre: [page.getByRole('form', { name: 'Ajouter un ménage hors séjour' })], cibles: [
    { ou: wa, dit: 'À votre équipe', cote: 'gauche', dy: -70 }, { ou: ici('[data-zone=agenda] :is(a, button)').first(), dit: 'Se met à jour seul', cote: 'gauche', dy: 40 }] });

  chapitre = 'Le mois'; await onglet('Le mois');
  await vue({ titre: 'Une fois par mois', texte: 'Recopiez ce qu’Airbnb et Booking.com ont versé pour chaque séjour.', cadre: [ici('[data-zone=sejours]'), ici('[data-zone=releve]')], cibles: [
    { ou: ici('[data-zone=sejours] .champ__saisie').nth(1), dit: 'Le montant versé', cote: 'gauche', dy: 70 }] });
  await vue({ titre: 'Relisez, validez', texte: 'Le propriétaire voit le mois à ce moment-là, pas avant.', cadre: [ici('[data-zone=releve]')], cibles: [
    { ou: ici('[data-zone=releve]'), dit: 'Ce qu’il verra', cote: 'gauche', dy: -40 }], clic: ici('[data-zone=releve] .bouton') });
  await fermerAnnonce();
  await vue({ titre: 'Relisez, validez', texte: 'Le propriétaire voit le mois à ce moment-là, pas avant.', cadre: [ici('[data-zone=releve]')], cibles: [{ ou: ici('[data-zone=releve] button').first(), dit: 'Un oubli ? Rouvrez-le', cote: 'gauche', dy: 60 }] });

  chapitre = 'Marges'; await onglet('Marges');
  await vue({ titre: 'Votre vrai résultat', texte: 'Ménages, linge, produits, trajets et frais communs déduits.', cadre: [ici('h2'), ici('[data-zone=marges-tete]')], cibles: [{ ou: ici('[data-zone=marges-tete] strong').first(), coupe: 210, dit: 'Ce qu’il vous reste', cote: 'droite', dy: 0 }] });
  await vue({ titre: 'Logement par logement', texte: 'Puis mois par mois, et séjour par séjour.', cadre: [ici('[data-zone=marges-tableau]')], cibles: [
    { ou: ici('[data-zone=marges-tableau] tr').filter({ hasText: 'Taux de marge' }), dit: 'Le plus rentable se voit', cote: 'haut', dx: -260 }] });

  chapitre = 'Comptabilité'; await onglet('Comptabilité');
  const releve = ici('[data-ouvrir=releve]').first();
  await vue({ titre: 'Factures et relevés', texte: 'Déjà remplis, par logement et par mois.', cadre: [ici('.lignes').first()], cibles: [{ ou: ici('.lignes').first(), dit: 'Touchez pour ouvrir', cote: 'droite', dy: 60, ecart: 60 }], clic: releve });
  await vue({ titre: 'Factures et relevés', texte: 'Déjà remplis, par logement et par mois.', cadre: [page.locator('.apercu__barre')], cibles: [{ ou: page.locator('[data-imprimer]'), dit: 'Imprimer, ou garder en PDF', cote: 'bas', dx: 120 }], tenir: 4 });
  await page.locator('.apercu [data-fermer]').click();
  await vue({ titre: 'Le dossier du comptable', texte: 'Ventes, achats, écritures, heures et marges, prêts pour son logiciel.', cadre: [ici('.lignes').nth(1), ici('[data-dossier]')], cibles: [{ ou: ici('[data-dossier]'), dit: 'Tout, d’un coup', cote: 'droite', dy: 0 }] });

  chapitre = 'Propriétaires'; await onglet('Propriétaires');
  const camille = ici('[data-zone=acces] li').first();
  await vue({ titre: 'Inviter un propriétaire', texte: 'Ajoutez-le, cochez ses logements, puis créez son lien.', cadre: [ici('h2'), ici('[data-zone=accords]')], cibles: [{ ou: camille.getByRole('button', { name: /lien/ }), dit: 'Son lien personnel', cote: 'gauche', dy: 70 }], clic: camille.getByRole('button', { name: /lien/ }) });
  await fermerAnnonce();
  await page.locator('[data-lien-cree] input').evaluate((x: HTMLInputElement) => { x.value = 'https://sudsignature.fr/espace#exemple'; x.blur(); });
  await vue({ titre: 'Inviter un propriétaire', texte: 'Ajoutez-le, cochez ses logements, puis créez son lien.', cadre: [ici('h2'), ici('[data-zone=acces]')], cibles: [{ ou: page.locator('[data-lien-cree] .bouton'), dit: 'À lui envoyer, à lui seul', cote: 'bas', dx: 120 }] });
  await page.locator('[data-cacher-lien]').click();
  const [fa, fd] = [page.getByRole('form', { name: 'Demander un accord' }), page.getByRole('form', { name: 'Déposer un document' })];
  await fa.locator('[name=objet]').fill('Remplacer le sommier'); await fa.locator('[name=montant]').fill('189');
  await vue({ titre: 'Accords et documents', texte: 'Il répond dans son espace, sa réponse s’affiche ici.', cadre: [fa.getByRole('button'), fd], cibles: [
    { ou: fa.getByRole('button'), dit: 'Avant toute dépense', cote: 'bas', dx: 40 }, { ou: fd.locator('#doc-fichier'), dit: 'Contrat, état des lieux…', cote: 'droite', dy: 90 }] });

  chapitre = 'Réglages'; await onglet('Réglages');
  const ft = page.getByRole('form', { name: /^Tarifs/ });
  await vue({ titre: 'À remplir en premier', texte: 'Vos tarifs et vos coûts, par logement. Sans eux, pas de marges.', cadre: [ft], cibles: [{ ou: ft.locator('.champ', { has: page.locator('#tar-commission') }) }, { ou: ft.locator('.champ', { has: page.locator('#tar-depuis') }), dit: 'Un prix change ? Dites quand', cote: 'droite', dy: 0 }] });
  const sonia = ici('[data-zone=equipe] li').filter({ hasText: 'Sonia' });
  await vue({ titre: 'Votre équipe', texte: 'Avec son lien, un prestataire note ses heures lui-même.', cadre: [ici('[data-zone=equipe]')], cibles: [{ ou: sonia.locator('.gestion__gestes'), dit: 'Créer ou couper son accès', cote: 'haut', dx: -330, ecart: 56 }] });
  await vue({ titre: 'Calendriers reliés', texte: 'Airbnb et Booking.com sont relus toutes les heures. Vos frais fixes se règlent juste au-dessus.', cadre: [ici('[data-zone=calendriers]')], cibles: [{ ou: ici('[data-zone=calendriers] li').first(), coupe: 330, dit: 'Aucune date à recopier', cote: 'droite', dy: 0 }] });
  const h = ici('details').filter({ hasText: 'Historique' });
  await h.locator('summary').click();
  await vue({ titre: 'Rien ne se perd', texte: 'Qui a noté quoi, et de quoi revenir en arrière.', cadre: [h], cibles: [{ ou: h.locator('li button').first(), dit: 'Défaire', cote: 'gauche', dy: 60 }] });

  plans.push(...prestataire);

  // ---------- Propriétaire
  carte({ titre: 'L’espace propriétaire', texte: 'Ce que Camille voit, et seulement pour ses logements.', tenir: 3.6 });
  const camilleEntre = await lien('proprietaire', 'camille'); // celui d'avant est mort quand Théo en a créé un nouveau
  chapitre = 'Accueil'; ecran = 'bureau'; page = await ouvrir(camilleEntre, ecran);
  const pan = page.locator('[data-panneau]:visible');
  await vue({ titre: 'Sa situation du jour', texte: 'Qui est là, et qui arrive ensuite.', cadre: [page.locator('h1')], cibles: [
    { ou: page.locator('[data-situation]:visible'), dit: 'À jour toutes les heures', cote: 'droite', dy: 60, dx: -40 }, { ou: page.getByRole('radio', { name: 'Studio Atelier' }).locator('..'), dit: 'Un logement à la fois', cote: 'bas', dx: 120, ecart: 60 }] });

  chapitre = 'Tableau de bord';
  const tb = pan.locator('.tableau');
  await vue({ titre: 'Ce qu’il lui reste', texte: 'Chaque mois validé, après toutes les dépenses.', cadre: [tb], cibles: [{ ou: tb.locator('.tableau__reste'), dit: 'Pour lui, ce mois-là', cote: 'bas', dx: 60, ecart: 150 }] });
  const cartes = tb.locator('.tableau__cartes label, .tableau__cartes button');
  await vue({ titre: 'Il touche, tout change', texte: 'Une carte change le graphique, une arche change le mois.', cadre: [tb], cibles: [{ ou: cartes.nth(1), dit: 'Voir les dépenses', cote: 'bas', dx: 150, ecart: 70 }], clic: cartes.nth(1) });
  const arches = tb.locator('.tableau__arches button');
  await vue({ titre: 'Il touche, tout change', texte: 'Une carte change le graphique, une arche change le mois.', cadre: [tb], cibles: [{ ou: arches.nth(1), dit: 'Voir le mois d’août', cote: 'gauche', dy: 40, ecart: 60 }], clic: arches.nth(1) });
  await vue({ titre: 'Il touche, tout change', texte: 'Une carte change le graphique, une arche change le mois.', cadre: [tb], cibles: [], tenir: 2.6 });

  chapitre = 'Planning';
  const cal = pan.locator('.panneau__planning');
  await vue({ titre: 'Garder des dates', texte: 'Il choisit l’arrivée et le départ, vous recevez la demande.', cadre: [cal.locator('[data-jour="2027-01-18"]'), cal.locator('[data-jour="2027-02-15"]')], cibles: [{ ou: cal.locator('[data-jour="2027-01-18"]'), dit: 'Une date libre', cote: 'bas', dx: 120, ecart: 110 }], clic: cal.locator('[data-jour="2027-01-18"]') });
  await cal.locator('[data-jour="2027-01-20"]').click();
  await vue({ titre: 'Garder des dates', texte: 'Il choisit l’arrivée et le départ, vous recevez la demande.', cadre: [cal.locator('[data-jour="2027-01-18"]'), cal.locator('[data-garder]')], cibles: [{ ou: cal.locator('[data-garder]'), dit: 'Envoyée chez vous', cote: 'bas', dx: 215, ecart: 50 }], tenir: 4 });

  chapitre = 'Accords'; ecran = 'telephone'; page = await ouvrir(camilleEntre, ecran);
  const ac = page.locator('[data-panneau]:visible .accord');
  await vue({ titre: 'Rien sans son accord', texte: 'Il voit l’achat et son prix, et répond en un geste.', cadre: [ac], cibles: [{ ou: ac.getByRole('button', { name: /^Donner/ }), dit: 'Vous le voyez aussitôt', cote: 'droite' }], clic: ac.getByRole('button', { name: /^Donner/ }) });

  chapitre = 'Documents'; ecran = 'bureau'; page = await ouvrir(camilleEntre, ecran);
  const bas = page.locator('[data-panneau]:visible .panneau__bas');
  await vue({ titre: 'Tout est gardé', texte: 'Chaque passage dans son logement, chaque relevé.', cadre: [bas.locator('.carnet li').last(), bas.locator('.documents')], cibles: [
    { ou: bas.locator('.documents li').first(), coupe: 250, dit: 'À ouvrir ou imprimer', cote: 'droite', dy: 50 }] });

  carte({ titre: 'Ce qu’il ne voit jamais', liste: ['Vos coûts et vos marges', 'Le prix de vos prestataires', 'Les logements des autres'], tenir: 5 });
  carte({ logo: true, titre: 'Pour commencer', ordre: true, liste: ['Réglages : vos tarifs et votre équipe', 'Propriétaires : ajoutez-les, envoyez leur lien', 'À faire : notez le prochain ménage'], tenir: 8 });

  await writeFile(`${DOSSIER}/film.json`, JSON.stringify({ logo: `file://${process.cwd()}/public/brand/sud-signature-logotype-clair.svg`, plans }, null, 1));
  await navigateur.close();
  await s.fermer();
});
