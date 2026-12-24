// Le serveur de l'espace : qui entre, ce que chacun voit, ce que chacun peut écrire.
import { readFileSync } from 'node:fs';
import { test as base, expect } from '@playwright/test';
import { ouvrirServeur, A, T, calendrier, ferme, reserve, type ServeurEspace } from './serveur-espace';
import { baseReelle } from '../src/data/gestion';
import synchroniserPlanifie from '../netlify/functions/synchroniser.mts';

const test = base.extend<{ s: ServeurEspace }, { serveur: ServeurEspace }>({
  serveur: [async ({}, use) => { const s = await ouvrirServeur(); await use(s); await s.fermer(); }, { scope: 'worker' }],
  s: async ({ serveur }, use) => { serveur.vider(); await use(serveur); },
});

const tarif = { depuis: '2027-01', commission: 2000, menage: 5000, prestataire: 2800, linge: 700, accueil: 300, route: 500 };
/** Deux propriétaires, une personne au ménage, deux logements, janvier validé pour le T2 : de quoi vérifier les frontières. */
async function remplir(s: ServeurEspace) {
  s.vider('2027-01-13T09:00:00Z');
  s.flux['https://airbnb.test/secret-t'] = calendrier(reserve('hmt1', '2027-01-10', '2027-01-13'), reserve('hmt2', '2027-02-20', '2027-02-24'));
  s.flux['https://booking.test/secret-t'] = calendrier(ferme('bt1', '2027-01-10', '2027-01-13'));
  s.flux['https://airbnb.test/secret-a'] = calendrier(reserve('hma1', '2027-01-08', '2027-01-12'));
  s.flux['https://booking.test/secret-a'] = calendrier(ferme('ba1', '2027-02-22', '2027-02-25'));
  const theo = await s.connecter(s.jetons.theo);
  await s.appeler('POST', 'synchroniser', { cookie: theo });
  const agir = (cookie: string, ...actions: object[]) => s.appeler('POST', 'agir', { cookie, corps: { actions } });
  const pose = await agir(theo,
    { ou: 'equipe', cle: 'nadia', valeur: { nom: 'Nadia', role: 'menage', taux: [{ depuis: '2027-01', heure: 1700 }] } },
    { ou: 'proprietaires', cle: 'alix', valeur: { nom: 'Alix', email: 'alix@exemple.test', telephone: '', logements: [T] } },
    { ou: 'proprietaires', cle: 'dany', valeur: { nom: 'Dany', email: '', telephone: '', logements: [A] } },
    { ou: 'logements', cle: T, valeur: { dureeMenage: 90, dureeAccueil: 0, consignes: 'Clé chez la voisine', tarifs: [tarif] } },
    { ou: 'logements', cle: A, valeur: { dureeMenage: 60, dureeAccueil: 0, consignes: '', tarifs: [tarif] } },
    { ou: 'communs', cle: 'compta', valeur: { libelle: 'Cabinet', fournisseur: 'Cabinet', compte: '622600', ttc: 8400, tva: true } },
    { ou: 'menages', cle: `${T}|2027-01-10`, valeur: { qui: ['nadia', 'theo'], minutes: 80, prix: { nadia: { mode: 'forfait', montant: 4170 } } } },
    { ou: 'hors', cle: 'h1', valeur: { logement: T, date: '2027-01-11', libelle: 'Vitres', facture: true, qui: ['nadia'], minutes: 60, prix: { nadia: { mode: 'heure', montant: 4170 } } } },
    { ou: 'montants', cle: `${T}|2027-01-10`, valeur: 31400 },
    { ou: 'montants', cle: `${A}|2027-01-08`, valeur: 27700 },
    { ou: 'depenses', cle: 'd1', valeur: { logement: T, date: '2027-01-11', libelle: 'Ampoules', ttc: 1290, tva: true, refacturee: true } },
    { ou: 'depenses', cle: 'd2', valeur: { logement: T, date: '2027-01-11', libelle: 'Balai interne', ttc: 1990, tva: true, refacturee: false } },
  );
  expect(pose.statut, JSON.stringify(pose.corps)).toBe(200);
  s.regler('2027-02-02T09:00:00Z');
  const inviter = async (role: string, qui: string) => s.connecter((await s.appeler('POST', 'acces', { cookie: theo, corps: { quoi: 'creer', role, qui } })).corps.jeton);
  return { theo, agir, nadia: await inviter('menage', 'nadia'), alix: await inviter('proprietaire', 'alix'), dany: await inviter('proprietaire', 'dany') };
}

test('les logements de l’espace sont ceux du site', () => {
  // Lu en texte : le fichier importe des photos, que seul Astro sait charger.
  const site = readFileSync('src/data/logements.ts', 'utf8');
  const tous = (motif: RegExp) => [...site.matchAll(motif)].map((m) => m[1]);
  expect(baseReelle.logements.map((l) => l.id)).toEqual(tous(/^    slug: '([^']+)'/gm));
  expect(baseReelle.logements.map((l) => l.nom)).toEqual(tous(/^    nom: '([^']+)'/gm));
  for (const l of baseReelle.logements) expect(site).toContain(`à partir de ${l.arrivee}`);
  for (const l of baseReelle.logements) expect(site).toContain(`avant ${l.depart}`);
});

test('sans connexion : tout est fermé, y compris avec un faux cookie', async ({ s }) => {
  const faux = '__Host-ss-espace-equipe=equipe-theo.1.99999999999999.abcdefabcdef';
  for (const cookie of ['', faux]) {
    expect((await s.appeler('GET', 'etat', { cookie })).statut).toBe(401);
    for (const chemin of ['agir', 'acces', 'synchroniser', 'fichier']) expect((await s.appeler('POST', chemin, { cookie })).statut, chemin).toBe(401);
    expect((await s.appeler('GET', 'fichier/abcdef0123456789', { cookie })).statut).toBe(401);
  }
  expect((await s.appeler('GET', 'ailleurs')).statut).toBe(404);
});

test('entrée par lien : le bon ouvre, un cookie protégé est posé, rien n’est mis en cache', async ({ s }) => {
  for (const jeton of ['', 'x', null, 'a'.repeat(43)]) expect((await s.appeler('POST', 'entrer', { corps: { jeton } })).statut).toBe(401);
  const entree = await s.appeler('POST', 'entrer', { corps: { jeton: s.jetons.theo } });
  expect(entree.statut).toBe(200);
  expect(entree.corps).toEqual({ role: 'equipe' });
  expect(entree.entetes.get('set-cookie')).toMatch(/^__Host-ss-espace-equipe=.*; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Strict$/);
  const etat = await s.appeler('GET', 'etat', { cookie: entree.cookie });
  expect(etat.statut).toBe(200);
  expect(etat.corps).toMatchObject({ role: 'equipe', qui: 'theo', nom: 'Théo' });
  expect(etat.entetes.get('cache-control')).toContain('no-store');
  expect(etat.entetes.get('x-robots-tag')).toContain('noindex');
});

test('cookie falsifié : signature refaite, ou celle d’un autre, refusée', async ({ s }) => {
  const { theo, nadia } = await remplir(s);
  const [corps, signature] = [nadia.slice(0, nadia.lastIndexOf('.')), nadia.slice(nadia.lastIndexOf('.'))];
  for (const cookie of [`${corps}.${'A'.repeat(43)}`, corps.replace('menage-nadia', 'equipe-theo') + signature, corps.replace(/\d+$/, '99999999999999') + signature]) {
    expect((await s.appeler('GET', 'etat', { cookie })).statut, cookie.slice(0, 40)).toBe(401);
  }
  expect((await s.appeler('GET', 'etat', { cookie: theo })).statut).toBe(200);
});

test('un lien périme, et un nouveau lien remplace l’ancien', async ({ s }) => {
  const { theo } = await remplir(s);
  const creer = async () => (await s.appeler('POST', 'acces', { cookie: theo, corps: { quoi: 'creer', role: 'proprietaire', qui: 'alix' } })).corps.jeton as string;
  const premier = await creer();
  const second = await creer();
  expect(await s.connecter(premier)).toBe('');
  expect(await s.connecter(second)).not.toBe('');
  s.regler('2027-02-15T09:00:00Z');
  expect(await s.connecter(second), 'encore bon après 13 jours').not.toBe('');
  s.regler('2027-02-17T09:00:00Z');
  expect(await s.connecter(second), 'fini après 14 jours').toBe('');
  s.regler('2027-02-16T09:00:00Z');
  expect(await s.connecter(s.jetons.kevin), 'lien de départ périmé').toBe('');
});

test('couper un accès agit tout de suite, sur tous ses appareils, et le lien de départ ne le rouvre pas', async ({ s }) => {
  const { theo, alix } = await remplir(s);
  const kevin = await s.connecter(s.jetons.kevin);
  expect((await s.appeler('GET', 'etat', { cookie: alix })).statut).toBe(200);
  await s.appeler('POST', 'acces', { cookie: theo, corps: { quoi: 'couper', cle: 'proprietaire-alix' } });
  await s.appeler('POST', 'acces', { cookie: theo, corps: { quoi: 'couper', cle: 'equipe-kevin' } });
  for (const cookie of [alix, kevin]) expect((await s.appeler('GET', 'etat', { cookie })).statut).toBe(401);
  expect(await s.connecter(s.jetons.kevin)).toBe('');
  expect((await s.appeler('POST', 'acces', { cookie: theo, corps: { quoi: 'couper', cle: 'equipe-theo' } })).statut, 'on ne se coupe pas soi-même').toBe(422);
});

test('une session finit après 90 jours sans visite', async ({ s }) => {
  const theo = await s.connecter(s.jetons.theo);
  s.regler('2027-04-01T09:00:00Z');
  const visite = await s.appeler('GET', 'etat', { cookie: theo });
  expect(visite.statut).toBe(200);
  expect(visite.cookie, 'prolongée à la visite').not.toBe('');
  s.regler('2027-05-01T09:00:00Z');
  expect((await s.appeler('GET', 'etat', { cookie: theo })).statut).toBe(401);
  expect((await s.appeler('GET', 'etat', { cookie: visite.cookie })).statut).toBe(200);
});

test('une demande venue d’un autre site est refusée, même connecté', async ({ s }) => {
  const theo = await s.connecter(s.jetons.theo);
  const corps = { actions: [{ ou: 'reglages', cle: 'tva', valeur: true }] };
  for (const origine of ['https://pirate.test', null]) expect((await s.appeler('POST', 'agir', { cookie: theo, corps, origine })).statut).toBe(403);
  expect((await s.appeler('POST', 'agir', { cookie: theo, corps, type: 'text/plain' })).statut).toBe(415);
  expect((await s.appeler('GET', 'etat', { cookie: theo })).corps.etat.tva).toBe(false);
});

test('propriétaire : ses logements, ses mois validés, et rien de vos coûts', async ({ s }) => {
  const { theo, agir, alix, dany } = await remplir(s);
  const lire = async (cookie: string) => (await s.appeler('GET', 'etat', { cookie })).corps;
  const avant = await lire(alix);
  expect(avant.base.logements.map((l: { id: string }) => l.id)).toEqual([T]);
  expect(Object.keys(avant.etat.sejours)).toEqual([`${T}|2027-01-10`, `${T}|2027-02-20`]);
  expect(avant.etat.montants, 'rien avant validation').toEqual({});
  expect(avant.etat.depenses).toEqual({});
  expect((await agir(theo, { ou: 'valides', cle: `${T}|2027-01`, valeur: true })).statut).toBe(200);

  const vue = await lire(alix);
  expect(vue.etat.montants).toEqual({ [`${T}|2027-01-10`]: 31400 });
  expect(Object.keys(vue.etat.depenses)).toEqual(['d1']);
  expect(vue.etat.menages[`${T}|2027-01-10`]).toMatchObject({ qui: ['equipe'], minutes: 160 });
  expect(vue.etat.logements[T].tarifs[0]).toMatchObject({ commission: 2000, menage: 5000, prestataire: null, linge: null, accueil: null, route: null });
  const texte = JSON.stringify(vue);
  for (const secret of [A, 'Atelier', 'Dany', 'Nadia', 'Balai', 'Cabinet', 'voisine', 'reservations/details', 'airbnb.test', 'booking.test', '2800', '1700', '4170', 'forfait', 'historique":[{']) expect(texte, secret).not.toContain(secret);
  expect(vue.acces).toBeUndefined();
  expect(vue.agenda).toBeUndefined();

  // Le voisin n'a rien de validé, et ne voit rien du T2.
  const voisin = JSON.stringify(await lire(dany));
  for (const secret of [T, 'Travertin', 'Alix', '31400', '27700']) expect(voisin, secret).not.toContain(secret);
});

test('personne au ménage : planning et consignes, aucun montant', async ({ s }) => {
  const { nadia } = await remplir(s);
  const vue = (await s.appeler('GET', 'etat', { cookie: nadia })).corps;
  expect(vue).toMatchObject({ role: 'menage', qui: 'nadia' });
  expect(vue.etat.logements[T]).toMatchObject({ dureeMenage: 90, consignes: 'Clé chez la voisine', tarifs: [] });
  expect(Object.keys(vue.etat.sejours)).toHaveLength(4);
  expect(vue.etat.menages[`${T}|2027-01-10`]).toMatchObject({ qui: ['nadia', 'theo'], minutes: 80 });
  const texte = JSON.stringify(vue);
  for (const secret of ['31400', '27700', '1700', '2800', '4170', 'forfait', 'Alix', 'alix', 'Dany', 'Ampoules', 'Cabinet', 'reservations/details']) expect(texte, secret).not.toContain(secret);
});

test('chacun n’écrit que ce qui le regarde', async ({ s }) => {
  const { agir, theo, nadia, alix, dany } = await remplir(s);
  await agir(theo, { ou: 'accords', cle: 'a1', valeur: { logement: T, objet: 'Bouilloire', montant: 2900 } });
  expect((await agir(nadia, { ou: 'menages', cle: `${A}|2027-01-08`, valeur: { qui: ['nadia'], minutes: 55 } })).statut).toBe(200);
  expect((await agir(nadia, { ou: 'montants', cle: `${A}|2027-01-08`, valeur: 1 })).statut).toBe(422);
  // Le prix fixé par Théo reste quand Nadia corrige ses heures, sans qu'elle le voie ni ne le change.
  expect((await agir(nadia, { ou: 'menages', cle: `${T}|2027-01-10`, valeur: { qui: ['nadia', 'theo'], minutes: 95, prix: { nadia: { mode: 'forfait', montant: 99_000 } } } })).statut).toBe(200);
  const prix = { nadia: { mode: 'forfait', montant: 4170 } };
  expect((await s.appeler('GET', 'etat', { cookie: theo })).corps.etat.menages[`${T}|2027-01-10`]).toMatchObject({ minutes: 95, prix });
  expect((await agir(dany, { ou: 'accords', cle: 'a1', valeur: { oui: true } })).statut).toBe(422);
  expect((await agir(alix, { ou: 'accords', cle: 'a1', valeur: { oui: true } })).statut).toBe(200);
  for (const cookie of [nadia, alix]) {
    expect((await s.appeler('POST', 'acces', { cookie, corps: { quoi: 'creer', role: 'equipe', qui: 'theo' } })).statut).toBe(403);
    expect((await s.appeler('POST', 'synchroniser', { cookie })).statut).toBe(403);
    expect((await s.appeler('POST', 'fichier?genre=ticket&nom=a.jpg', { cookie, type: 'image/jpeg', brut: new Uint8Array([255, 216, 255, 0]) })).statut).toBe(403);
  }
  const { etat } = (await s.appeler('GET', 'etat', { cookie: theo })).corps;
  expect(etat.accords.a1.reponse).toMatchObject({ oui: true, par: 'Alix' });
  expect(etat.historique[0]).toMatchObject({ par: 'Alix', texte: 'Accord donné : Bouilloire' });
});

test('accès : seulement pour quelqu’un d’enregistré ; partir de l’équipe ferme la porte', async ({ s }) => {
  const { agir, theo, nadia, alix } = await remplir(s);
  const creer = (role: string, qui: string) => s.appeler('POST', 'acces', { cookie: theo, corps: { quoi: 'creer', role, qui } });
  expect((await creer('equipe', 'nadia')).statut, 'le ménage n’ouvre pas les comptes').toBe(422);
  expect((await creer('menage', 'inconnu')).statut).toBe(422);
  expect((await creer('proprietaire', '__proto__')).statut).toBe(422);
  const liste = (await s.appeler('GET', 'etat', { cookie: theo })).corps.acces;
  expect(liste.map((a: { cle: string }) => a.cle).sort()).toEqual(['equipe-theo', 'menage-nadia', 'proprietaire-alix', 'proprietaire-dany']);
  expect(JSON.stringify(liste)).not.toMatch(/empreinte|version/);
  await agir(theo, { ou: 'equipe', cle: 'nadia', valeur: { nom: 'Nadia', role: 'menage', taux: [], parti: true } }, { ou: 'proprietaires', cle: 'alix', valeur: null });
  for (const cookie of [nadia, alix]) expect((await s.appeler('GET', 'etat', { cookie })).statut).toBe(401);
  expect((await agir(theo, { ou: 'equipe', cle: 'theo', valeur: { nom: 'Théo', role: 'menage', taux: [] } })).statut, 'on ne se ferme pas la porte').toBe(422);
});

test('calendriers : séjours sans doublon, liens gardés secrets, plateforme muette signalée', async ({ s }) => {
  const { theo } = await remplir(s);
  s.flux['https://airbnb.test/secret-t'] = null;
  s.flux['https://airbnb.test/secret-a'] = calendrier();
  const r = await s.appeler('POST', 'synchroniser', { cookie: theo });
  expect(r.statut).toBe(200);
  const { etat, calendriers } = r.corps;
  expect(calendriers).toEqual({ [T]: ['Airbnb', 'Booking.com'], [A]: ['Airbnb', 'Booking.com'] });
  expect(etat.releves[T]).toEqual({ le: '2027-02-02T09:00:00.000Z', muets: ['Airbnb'] });
  expect(Object.keys(etat.sejours).sort()).toEqual([`${T}|2027-01-10`, `${T}|2027-02-20`, `${A}|2027-01-08`, `${A}|2027-02-22`].sort());
  expect(JSON.stringify(r.corps)).not.toMatch(/secret-|\.test\/|4321/);
  const lus = s.demandes.length;
  await s.appeler('POST', 'synchroniser', { cookie: theo });
  expect(s.demandes.length, 'pas deux relevés dans la même minute').toBe(lus);
});

test('relevé automatique : séjours à jour et copie du jour gardée', async ({ s }) => {
  s.flux['https://airbnb.test/secret-t'] = calendrier(reserve('hmt1', '2027-01-20', '2027-01-23'));
  for (const cle of ['https://booking.test/secret-t', 'https://airbnb.test/secret-a', 'https://booking.test/secret-a']) s.flux[cle] = calendrier();
  await synchroniserPlanifie();
  const theo = await s.connecter(s.jetons.theo);
  const { etat, copies } = (await s.appeler('GET', 'etat', { cookie: theo })).corps;
  expect(Object.keys(etat.sejours)).toEqual([`${T}|2027-01-20`]);
  expect(copies).toBe('2027-01-13');
});

test('deux saisies au même moment : aucune ne se perd', async ({ s }) => {
  const { theo, agir } = await remplir(s);
  const reseau = globalThis.fetch;
  let croise = false;
  globalThis.fetch = (async (cible: RequestInfo | URL, options?: RequestInit) => {
    if (options?.method?.toUpperCase() === 'PUT' && /\/etat$/.test(new URL(String(cible instanceof Request ? cible.url : cible)).pathname) && !croise) {
      croise = true;
      expect((await agir(theo, { ou: 'taches', cle: 'autre', valeur: { logement: T, texte: 'Saisie de Kevin' } })).statut).toBe(200);
    }
    return reseau(cible, options);
  }) as typeof fetch;
  try { expect((await agir(theo, { ou: 'taches', cle: 'mienne', valeur: { logement: T, texte: 'Saisie de Théo' } })).statut).toBe(200); } finally { globalThis.fetch = reseau; }
  expect(croise).toBe(true);
  expect(Object.keys((await s.appeler('GET', 'etat', { cookie: theo })).corps.etat.taches).sort()).toEqual(['autre', 'mienne']);
});

test('fichiers : vrais types seulement, et chacun n’ouvre que les siens', async ({ s }) => {
  const { theo, agir, nadia, alix, dany } = await remplir(s);
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
  const poser = (cible: string, brut: Uint8Array, type: string) => s.appeler('POST', `fichier?${cible}`, { cookie: theo, brut: brut as BodyInit, type });
  expect((await poser('genre=ticket&nom=page.html', new TextEncoder().encode('<script>1</script>'), 'image/jpeg')).statut).toBe(422);
  expect((await poser('genre=ticket&nom=gros.jpg', new Uint8Array(4_600_000).fill(0xff), 'image/jpeg')).statut).toBe(422);
  const ticket = (await poser('genre=ticket&nom=ticket.jpg', jpg, 'image/jpeg')).corps.id as string;
  const interne = (await poser('genre=ticket&nom=interne.jpg', jpg, 'image/jpeg')).corps.id as string;
  const contrat = await poser(`genre=document&logement=${T}&nom=${encodeURIComponent('Contrat "signé"\n.pdf')}`, new TextEncoder().encode('%PDF-1.7 essai'), 'application/pdf');
  expect(contrat.statut).toBe(200);
  const [idContrat] = Object.keys(contrat.corps.etat.documents);
  expect(contrat.corps.etat.documents[idContrat]).toMatchObject({ logement: T, type: 'application/pdf', par: 'Théo' });
  await agir(theo,
    { ou: 'depenses', cle: 'd1', valeur: { logement: T, date: '2027-01-11', libelle: 'Ampoules', ttc: 1290, tva: true, refacturee: true, ticket: 'ticket.jpg', fichier: ticket } },
    { ou: 'depenses', cle: 'd2', valeur: { logement: T, date: '2027-01-11', libelle: 'Balai interne', ttc: 1990, tva: true, refacturee: false, ticket: 'interne.jpg', fichier: interne } });
  const ouvrir = (cookie: string, id: string) => s.appeler('GET', `fichier/${id}`, { cookie });
  expect((await ouvrir(alix, ticket)).statut, 'mois pas encore validé').toBe(404);
  await agir(theo, { ou: 'valides', cle: `${T}|2027-01`, valeur: true });
  const vu = await ouvrir(alix, ticket);
  expect(vu.statut).toBe(200);
  expect(vu.entetes.get('content-type')).toBe('image/jpeg');
  expect(vu.entetes.get('x-content-type-options')).toBe('nosniff');
  expect(vu.entetes.get('content-security-policy')).toContain('sandbox');
  expect((await ouvrir(alix, idContrat)).statut).toBe(200);
  expect((await ouvrir(alix, interne)).statut).toBe(404);
  for (const [cookie, qui] of [[dany, 'voisin'], [nadia, 'ménage']]) for (const id of [ticket, idContrat, interne]) expect((await ouvrir(cookie, id)).statut, qui).toBe(404);
  await agir(theo, { ou: 'documents', cle: idContrat, valeur: null });
  expect((await ouvrir(theo, idContrat)).statut, 'fichier effacé avec le document').toBe(404);
});

test('agenda : une adresse par personne, sans montant ni voyageur, perdue quand l’accès est coupé', async ({ s }) => {
  const { theo, nadia, alix } = await remplir(s);
  const { agenda } = (await s.appeler('GET', 'etat', { cookie: nadia })).corps;
  expect((await s.appeler('GET', 'etat', { cookie: alix })).corps.agenda).toBeUndefined();
  const lire = (cle: string) => s.appeler('GET', `agenda/${cle}.ics`);
  const r = await lire(agenda);
  expect(r.statut).toBe(200);
  expect(r.entetes.get('content-type')).toContain('text/calendar');
  // Départ du 24 février à 11 h à Paris, une heure et demie de ménage.
  expect(r.corps).toContain('SUMMARY:Ménage Appartement Travertin');
  expect(r.corps).toContain('DTSTART:20270224T100000Z');
  expect(r.corps).toContain('DTEND:20270224T113000Z');
  expect(r.corps).not.toMatch(/31400|airbnb|reservations/i);
  expect((await lire(`${agenda.slice(0, -3)}abc`)).statut).toBe(404);
  await s.appeler('POST', 'acces', { cookie: theo, corps: { quoi: 'couper', cle: 'menage-nadia' } });
  expect((await lire(agenda)).statut).toBe(404);
});

test('se déconnecter efface le cookie ; espace pas réglé : fermé, jamais ouvert', async ({ s }) => {
  const theo = await s.connecter(s.jetons.theo);
  expect((await s.appeler('POST', 'sortir', { cookie: theo })).entetes.get('set-cookie')).toContain('Max-Age=0');
  delete process.env.ESPACE_SECRET;
  expect((await s.appeler('GET', 'etat', { cookie: theo })).statut).toBe(503);
  expect((await s.appeler('POST', 'entrer', { corps: { jeton: s.jetons.theo } })).statut).toBe(503);
});

test('gérer et posséder : deux espaces ouverts sur le même téléphone, jamais mélangés', async ({ s }) => {
  const { theo, agir, alix, nadia } = await remplir(s);
  await agir(theo, { ou: 'proprietaires', cle: 'theo', valeur: { nom: 'Théo', email: '', telephone: '', logements: [T, A] } });
  const sien = await s.connecter((await s.appeler('POST', 'acces', { cookie: theo, corps: { quoi: 'creer', role: 'proprietaire', qui: 'theo' } })).corps.jeton);
  const cookie = `${theo}; ${sien}`;
  const lire = async (espace: string, c = cookie) => (await s.appeler('GET', `etat${espace && `?espace=${espace}`}`, { cookie: c }));
  expect((await lire('proprietaire')).corps).toMatchObject({ role: 'proprietaire', nom: 'Théo', autres: ['equipe'] });
  expect((await lire('equipe')).corps).toMatchObject({ role: 'equipe', autres: ['proprietaire'] });
  expect((await lire('')).corps.role).toBe('equipe');
  // Le côté propriétaire garde ses droits de propriétaire, même quand la gestion est ouverte à côté.
  const vue = (await lire('proprietaire')).corps;
  expect(vue.acces).toBeUndefined();
  expect(JSON.stringify(vue.etat)).not.toContain('"prestataire":2800');
  const action = { actions: [{ ou: 'montants', cle: `${T}|2027-01-10`, valeur: 1 }] };
  expect((await s.appeler('POST', 'agir?espace=proprietaire', { cookie, corps: action })).statut).toBe(422);
  expect((await s.appeler('POST', 'agir?espace=equipe', { cookie, corps: action })).statut).toBe(200);
  // Demander un espace qu'on n'a pas n'en ouvre aucun autre pour écrire.
  expect((await s.appeler('POST', 'agir?espace=equipe', { cookie: sien, corps: action })).statut).toBe(401);
  expect((await s.appeler('POST', 'agir?espace=proprietaire', { cookie: theo, corps: action })).statut).toBe(401);
  // Une session rangée sous un autre nom ne vaut rien.
  for (const c of [alix, nadia, sien]) expect((await lire('equipe', c.replace(/^__Host-ss-espace-\w+/, '__Host-ss-espace-equipe'))).statut).toBe(401);
  const sortie = await s.appeler('POST', 'sortir', { cookie });
  expect(sortie.entetes.getSetCookie().map((c) => c.split('=')[0]).sort()).toEqual(['equipe', 'menage', 'proprietaire'].map((r) => `__Host-ss-espace-${r}`));
});
