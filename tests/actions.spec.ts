// Ce que chacun a le droit d'écrire, et ce qui est refusé : même règle sur le serveur et dans la page.
import { expect, test } from '@playwright/test';
import { appliquer, defaisables, Refus, type Action, type Contexte } from '../src/lib/actions';
import { baseGestion } from '../src/data/exemple-gestion';
import { etatVide, type Etat } from '../src/lib/gestion';

const T = 'appartement-travertin', A = 'studio-atelier';
const base = baseGestion([{ slug: T, nom: 'Appartement Travertin' }, { slug: A, nom: 'Studio Atelier' }]);
const theo: Contexte = { base, aujourdhui: '2027-02-10', maintenant: '2027-02-10T09:00:00.000Z', qui: 'theo', nom: 'Théo', role: 'equipe', logements: [] };
const nadia: Contexte = { ...theo, qui: 'nadia', nom: 'Nadia', role: 'menage' };
const alix: Contexte = { ...theo, qui: 'alix', nom: 'Alix', role: 'proprietaire', logements: [T] };
const depart = (): Etat => ({
  ...etatVide('2026-12'),
  equipe: { theo: { nom: 'Théo', role: 'associe', taux: [] }, nadia: { nom: 'Nadia', role: 'menage', taux: [] }, lou: { nom: 'Lou', role: 'menage', taux: [] } },
  proprietaires: { alix: { nom: 'Alix', email: '', telephone: '', logements: [T] } },
  sejours: {
    s1: { logement: T, arrivee: '2027-01-05', depart: '2027-01-08', plateforme: 'Airbnb' },
    s2: { logement: T, arrivee: '2027-02-05', depart: '2027-02-08', plateforme: 'Booking.com' },
    s3: { logement: A, arrivee: '2027-02-20', depart: '2027-02-22', plateforme: 'Airbnb' },
  },
  logements: { [T]: { dureeMenage: 90, dureeAccueil: 0, consignes: '', tarifs: [{ depuis: '2026-12', commission: 2000, menage: 5000, prestataire: null, linge: null, accueil: null, route: null }] } },
});
const agir = (c: Contexte, actions: Action | Action[], etat = depart()) => appliquer(etat, [actions].flat(), c);
const refuse = (c: Contexte, actions: Action | Action[], quoi: RegExp, etat = depart()) => {
  let erreur: unknown;
  try { agir(c, actions, etat); } catch (e) { erreur = e; }
  expect(erreur, JSON.stringify(actions)).toBeInstanceOf(Refus);
  expect((erreur as Refus).message).toMatch(quoi);
};

test('noter un ménage : enregistré, daté, signé, et l’inverse remet comme avant', () => {
  const avant = depart();
  const { etat, inverses } = agir(theo, { ou: 'menages', cle: 's2', valeur: { qui: ['theo'], minutes: 75 } }, avant);
  expect(etat.menages.s2).toEqual({ qui: ['theo'], minutes: 75, le: theo.maintenant, par: 'Théo' });
  expect(avant.menages).toEqual({}); // l'état reçu n'est jamais modifié
  expect(appliquer(etat, inverses, theo).etat.menages).toEqual({});
  const corrige = appliquer(etat, [{ ou: 'menages', cle: 's2', valeur: { qui: ['theo', 'nadia'], minutes: 60 } }], theo);
  expect(appliquer(corrige.etat, corrige.inverses, theo).etat.menages.s2).toMatchObject({ qui: ['theo'], minutes: 75 });
});

test('ménage : les saisies impossibles sont refusées avec une phrase claire', () => {
  refuse(theo, { ou: 'menages', cle: 'inconnu', valeur: { qui: ['theo'], minutes: 60 } }, /séjour/i);
  refuse(theo, { ou: 'menages', cle: 's3', valeur: { qui: ['theo'], minutes: 60 } }, /pas encore terminé/i);
  refuse(theo, { ou: 'menages', cle: 's2', valeur: { qui: [], minutes: 60 } }, /qui/i);
  refuse(theo, { ou: 'menages', cle: 's2', valeur: { qui: ['personne'], minutes: 60 } }, /qui/i);
  for (const minutes of [0, -5, 2000, 12.5, '60', null]) refuse(theo, { ou: 'menages', cle: 's2', valeur: { qui: ['theo'], minutes } }, /durée/i);
  expect(agir(theo, { ou: 'menages', cle: 's2', valeur: { aucun: true } }).etat.menages.s2).toMatchObject({ qui: [], minutes: 0, aucun: true });
});

test('prix d’un ménage : fixé pour cette fois, pour une personne payée, et corrigé ensuite', () => {
  const noter = (c: Contexte, prix: unknown, etat = depart(), qui = ['theo', 'nadia']) => agir(c, { ou: 'menages', cle: 's2', valeur: { qui, minutes: 75, prix } }, etat).etat;
  const pose = noter(theo, { nadia: { mode: 'forfait', montant: 4500 } });
  expect(pose.menages.s2).toMatchObject({ qui: ['theo', 'nadia'], prix: { nadia: { mode: 'forfait', montant: 4500 } } });
  expect(noter(theo, { nadia: { mode: 'heure', montant: 1850 } }, pose).menages.s2.prix).toEqual({ nadia: { mode: 'heure', montant: 1850 } });
  expect(noter(theo, undefined, pose).menages.s2, 'retour au prix habituel').not.toHaveProperty('prix');
  // Un associé ne coûte rien, et un prix sans la personne n'a pas de sens : rien n'est gardé.
  expect(noter(theo, { theo: { mode: 'forfait', montant: 4500 }, lou: { mode: 'heure', montant: 1500 } }).menages.s2).not.toHaveProperty('prix');
  for (const faux of [{ mode: 'forfait', montant: -1 }, { mode: 'forfait', montant: 12.5 }, { mode: 'forfait', montant: '45' }, { mode: 'heure', montant: 20_001 }, { mode: 'jour', montant: 100 }, { mode: 'heure' }, 45]) {
    refuse(theo, { ou: 'menages', cle: 's2', valeur: { qui: ['nadia'], minutes: 60, prix: { nadia: faux } } }, /prix/i);
  }
  const hors = agir(theo, { ou: 'hors', cle: 'h', valeur: { logement: T, date: '2027-02-02', libelle: 'Vitres', facture: true, qui: ['lou'], minutes: 120, prix: { lou: { mode: 'forfait', montant: 9000 } } } }).etat;
  expect(hors.hors.h.prix).toEqual({ lou: { mode: 'forfait', montant: 9000 } });
});

test('prix d’un ménage : la personne au ménage ne le fixe pas, et ne l’efface pas en corrigeant ses heures', () => {
  const corriger = (etat: Etat, prix?: unknown) => agir(nadia, { ou: 'menages', cle: 's2', valeur: { qui: ['nadia'], minutes: 60, prix } }, etat).etat.menages.s2;
  expect(corriger(depart(), { nadia: { mode: 'forfait', montant: 90_000 } })).not.toHaveProperty('prix');
  const pose = agir(theo, { ou: 'menages', cle: 's2', valeur: { qui: ['nadia', 'lou'], minutes: 75, prix: { nadia: { mode: 'forfait', montant: 4500 }, lou: { mode: 'heure', montant: 1500 } } } }).etat;
  for (const essai of [undefined, { nadia: { mode: 'forfait', montant: 90_000 } }]) expect(corriger(pose, essai)).toMatchObject({ minutes: 60, prix: { nadia: { mode: 'forfait', montant: 4500 } } });
  expect(corriger(pose).prix, 'Lou n’y est plus').not.toHaveProperty('lou');
});

test('plus de chrono : l’action n’existe plus, un ancien départ ne bloque rien et ne se défait pas', () => {
  for (const c of [theo, nadia]) refuse(c, { ou: 'chronos', cle: 's2', valeur: { qui: 'theo' } } as unknown as Action, /illisible|réservée/i);
  const ancien = { ...depart(), chronos: { s2: { qui: 'lou', debut: theo.maintenant } }, historique: [{ le: theo.maintenant, par: 'Théo', texte: 'Ménage commencé', cible: 'chronos|s2', retour: { avant: null, geste: 'supprimer' as const } }] } as Etat;
  expect(defaisables(ancien.historique).size).toBe(0);
  expect(agir(theo, { ou: 'equipe', cle: 'lou', valeur: null }, ancien).etat.equipe).not.toHaveProperty('lou');
});

test('valider un mois : seulement terminé, complet et avec des tarifs ; ensuite plus rien n’y bouge', () => {
  const cle = `${T}|2027-01`;
  refuse(theo, { ou: 'valides', cle: `${T}|2027-02`, valeur: true }, /pas terminé/i);
  refuse(theo, { ou: 'valides', cle, valeur: true }, /il manque.*montant.*ménage/i);
  const plein = agir(theo, [{ ou: 'menages', cle: 's1', valeur: { qui: ['theo'], minutes: 90 } }, { ou: 'montants', cle: 's1', valeur: 24550 }]).etat;
  refuse(theo, { ou: 'valides', cle, valeur: true }, /tarif/i, { ...plein, logements: {} });
  const { etat } = agir(theo, { ou: 'valides', cle, valeur: true }, plein);
  expect(etat.valides[cle]).toEqual({ le: theo.maintenant, par: 'Théo' });
  refuse(theo, { ou: 'menages', cle: 's1', valeur: { qui: ['theo'], minutes: 60 } }, /déjà validé/i, etat);
  refuse(theo, { ou: 'montants', cle: 's1', valeur: null }, /déjà validé/i, etat);
  refuse(theo, { ou: 'ecartes', cle: 's1', valeur: true }, /déjà validé/i, etat);
  refuse(theo, { ou: 'depenses', cle: 'd', valeur: { logement: T, date: '2027-01-20', libelle: 'Lampe', ttc: 1200, tva: true, refacturee: true } }, /déjà validé/i, etat);
  refuse(theo, { ou: 'sejours', cle: 'm', valeur: { logement: T, arrivee: '2027-01-20', depart: '2027-01-22', plateforme: 'Autre' } }, /déjà validé/i, etat);
  // Un nouveau tarif ne réécrit pas un mois que le propriétaire a déjà vu.
  const regle = etat.logements[T];
  refuse(theo, { ou: 'logements', cle: T, valeur: { ...regle, tarifs: [{ ...regle.tarifs[0], commission: 2500 }] } }, /déjà validé/i, etat);
  expect(agir(theo, { ou: 'logements', cle: T, valeur: { ...regle, tarifs: [...regle.tarifs, { ...regle.tarifs[0], depuis: '2027-02', commission: 2500 }] } }, etat).etat.logements[T].tarifs).toHaveLength(2);
  expect(agir(theo, { ou: 'valides', cle, valeur: null }, etat).etat.valides).toEqual({});
});

test('séjour ajouté à la main : possible s’il ne chevauche rien, et lui seul se supprime', () => {
  const s = { logement: T, arrivee: '2027-02-08', depart: '2027-02-10', plateforme: 'Autre' };
  const { etat } = agir(theo, { ou: 'sejours', cle: 'm1', valeur: s });
  expect(etat.sejours.m1).toMatchObject({ ...s, manuel: true });
  refuse(theo, { ou: 'sejours', cle: 'm2', valeur: { ...s, arrivee: '2027-02-07' } }, /autre séjour/i);
  refuse(theo, { ou: 'sejours', cle: 'm2', valeur: { ...s, depart: '2027-02-08' } }, /départ/i);
  refuse(theo, { ou: 'sejours', cle: 's1', valeur: null }, /calendrier/i);
  expect(agir(theo, { ou: 'sejours', cle: 'm1', valeur: null }, etat).etat.sejours.m1).toBeUndefined();
});

test('montants, dépenses, temps, tâches et réglages : contrôlés, textes nettoyés', () => {
  expect(agir(theo, { ou: 'montants', cle: 's2', valeur: 24550 }).etat.montants.s2).toBe(24550);
  refuse(theo, { ou: 'montants', cle: 's2', valeur: -1 }, /montant/i);
  refuse(theo, { ou: 'montants', cle: 's2', valeur: 12.3 }, /montant/i);
  refuse(theo, { ou: 'depenses', cle: 'd', valeur: { logement: T, date: '2027-02-31', libelle: 'x', ttc: 100, tva: true, refacturee: false } }, /date/i);
  refuse(theo, { ou: 'depenses', cle: 'd', valeur: { logement: T, date: '2027-02-11', libelle: 'x', ttc: 100, tva: true, refacturee: false } }, /date/i);
  refuse(theo, { ou: 'depenses', cle: 'd', valeur: { logement: 'ailleurs', date: '2027-02-01', libelle: 'x', ttc: 100, tva: true, refacturee: false } }, /logement/i);
  const d = agir(theo, { ou: 'depenses', cle: 'd', valeur: { logement: T, date: '2027-02-01', libelle: '  Double  des clés ', ttc: 1290, tva: true, refacturee: false, intrus: 'x' } }).etat.depenses.d;
  expect(d).toEqual({ logement: T, date: '2027-02-01', libelle: 'Double des clés', ttc: 1290, tva: true, refacturee: false, le: theo.maintenant, par: 'Théo' });
  expect(agir(theo, { ou: 'reglages', cle: 'tva', valeur: true }).etat.tva).toBe(true);
  expect(agir(theo, { ou: 'reglages', cle: 'debut', valeur: '2026-09' }).etat.debut).toBe('2026-09');
  refuse(theo, { ou: 'reglages', cle: 'debut', valeur: '2027-03' }, /mois/i);
  refuse(theo, { ou: 'proprietaires', cle: 'p', valeur: { nom: 'Alix', email: 'pas une adresse', telephone: '', logements: [T] } }, /adresse/i);
  refuse(theo, { ou: 'equipe', cle: 'n', valeur: { nom: ' ', role: 'menage', taux: [] } }, /nom/i);
});

test('clés et collections piégées : refusées', () => {
  for (const cle of ['__proto__', 'constructor', 'a/b', '', 'x'.repeat(200)]) refuse(theo, { ou: 'taches', cle, valeur: { logement: T, texte: 'x' } }, /./);
  refuse(theo, { ou: '__proto__' as never, cle: 'x', valeur: {} }, /./);
  refuse(theo, { ou: 'documents', cle: 'x', valeur: { logement: T, nom: 'a', type: 'b', taille: 1 } }, /./);
  refuse(theo, { ou: 'historique' as never, cle: 'x', valeur: null }, /./);
});

test('la personne au ménage : ses heures, un problème à signaler, et rien d’autre', () => {
  expect(agir(nadia, { ou: 'menages', cle: 's2', valeur: { qui: ['nadia'], minutes: 60 } }).etat.menages.s2.qui).toEqual(['nadia']);
  refuse(nadia, { ou: 'menages', cle: 's2', valeur: { qui: ['lou'], minutes: 60 } }, /vos heures/i);
  const fait = agir(theo, { ou: 'menages', cle: 's2', valeur: { qui: ['lou'], minutes: 60 } }).etat;
  refuse(nadia, { ou: 'menages', cle: 's2', valeur: { qui: ['nadia'], minutes: 60 } }, /déjà noté/i, fait);
  refuse(nadia, { ou: 'menages', cle: 's2', valeur: null }, /déjà noté/i, fait);
  expect(agir(nadia, { ou: 'taches', cle: 't', valeur: { logement: T, texte: 'Ampoule grillée' } }).etat.taches.t).toMatchObject({ texte: 'Ampoule grillée', par: 'Nadia' });
  refuse(nadia, { ou: 'taches', cle: 't', valeur: null }, /réservé/i, agir(theo, { ou: 'taches', cle: 't', valeur: { logement: T, texte: 'x' } }).etat);
  for (const a of [{ ou: 'montants', cle: 's2', valeur: 1 }, { ou: 'valides', cle: `${T}|2027-01`, valeur: true }, { ou: 'equipe', cle: 'nadia', valeur: { nom: 'Nadia', role: 'associe', taux: [] } }, { ou: 'reglages', cle: 'tva', valeur: true }, { ou: 'depenses', cle: 'd', valeur: null }] as Action[]) refuse(nadia, a, /réservé/i);
});

test('le propriétaire : ses accords et ses dates, dans ses logements seulement', () => {
  const avec = agir(theo, [{ ou: 'accords', cle: 'a1', valeur: { logement: T, objet: 'Bouilloire', montant: 2900 } }, { ou: 'accords', cle: 'a2', valeur: { logement: A, objet: 'Lampe', montant: 1500 } }]).etat;
  const { etat, inverses } = agir(alix, { ou: 'accords', cle: 'a1', valeur: { oui: true } }, avec);
  expect(etat.accords.a1).toMatchObject({ objet: 'Bouilloire', montant: 2900, reponse: { oui: true, par: 'Alix' } });
  expect(appliquer(etat, inverses, alix).etat.accords.a1.reponse).toBeUndefined();
  refuse(alix, { ou: 'accords', cle: 'a2', valeur: { oui: true } }, /logement/i, avec);
  refuse(alix, { ou: 'accords', cle: 'neuf', valeur: { oui: true } }, /demande/i, avec);
  const dates = { logement: T, du: '2027-03-01', au: '2027-03-05', note: 'En famille' };
  const demande = agir(alix, { ou: 'demandes', cle: 'd1', valeur: dates }).etat;
  expect(demande.demandes.d1).toMatchObject({ ...dates, etat: 'attente', par: 'Alix' });
  refuse(alix, { ou: 'demandes', cle: 'd1', valeur: { ...dates, etat: 'faite' } }, /déjà/i, demande);
  refuse(alix, { ou: 'demandes', cle: 'd2', valeur: { ...dates, logement: A } }, /logement/i);
  refuse(alix, { ou: 'demandes', cle: 'd2', valeur: { ...dates, du: '2027-02-06' } }, /dates/i);
  refuse(alix, { ou: 'demandes', cle: 'd2', valeur: { ...dates, au: '2027-02-28' } }, /dates/i);
  const faite = agir(theo, { ou: 'demandes', cle: 'd1', valeur: { etat: 'faite' } }, demande).etat;
  expect(faite.demandes.d1).toMatchObject({ ...dates, etat: 'faite', par: 'Alix' });
  refuse(alix, { ou: 'demandes', cle: 'd1', valeur: null }, /Théo/i, faite);
  expect(agir(alix, { ou: 'demandes', cle: 'd1', valeur: null }, demande).etat.demandes).toEqual({});
  for (const a of [{ ou: 'menages', cle: 's2', valeur: null }, { ou: 'logements', cle: T, valeur: null }, { ou: 'montants', cle: 's2', valeur: 5 }] as Action[]) refuse(alix, a, /réservé/i);
});

test('un refus dans un lot annule tout le lot', () => {
  const avant = depart();
  refuse(theo, [{ ou: 'montants', cle: 's2', valeur: 100 }, { ou: 'montants', cle: 's2', valeur: -1 }], /montant/i, avant);
  expect(avant).toEqual(depart());
});

test('chaque changement laisse une ligne lisible dans l’historique, sans grossir sans fin', () => {
  let etat = agir(theo, { ou: 'menages', cle: 's2', valeur: { qui: ['theo'], minutes: 75 } }).etat;
  expect(etat.historique[0]).toMatchObject({ le: theo.maintenant, par: 'Théo', texte: 'Ménage noté : Appartement Travertin, 1 h 15' });
  for (let i = 0; i < 150; i++) etat = agir(theo, { ou: 'montants', cle: 's2', valeur: i }, etat).etat;
  expect(etat.historique.length).toBeLessThanOrEqual(100);
});

const annuler = (etat: Etat, cible: string, c = theo) => appliquer(etat, [{ ou: 'historique', cle: cible, valeur: etat.historique.find((h) => h.cible === cible)?.texte ?? '' }], c);

test('historique : chaque saisie se supprime, une suppression se rétablit, une correction se défait', () => {
  const note = agir(theo, { ou: 'menages', cle: 's2', valeur: { qui: ['nadia'], minutes: 75 } }).etat;
  expect(note.historique[0]).toMatchObject({ cible: 'menages|s2', retour: { geste: 'supprimer' } });
  const efface = annuler(note, 'menages|s2');
  expect(efface.etat.menages).toEqual({});
  expect(efface.etat.historique[0]).toMatchObject({ texte: 'Ménage supprimé : Appartement Travertin', retour: { geste: 'retablir' } });
  // Rétabli tel quel : la date et la signature d'origine ne sont pas réécrites.
  const plusTard = { ...theo, nom: 'Kevin', qui: 'theo', maintenant: '2027-02-10T18:00:00.000Z' };
  expect(annuler(efface.etat, 'menages|s2', plusTard).etat.menages.s2).toEqual(note.menages.s2);
  // Le bouton « Annuler » de l'annonce marche aussi après une suppression par l'historique.
  expect(appliquer(efface.etat, efface.inverses, theo).etat.menages.s2).toEqual(note.menages.s2);
  const corrige = agir(theo, { ou: 'menages', cle: 's2', valeur: { qui: ['nadia'], minutes: 90 } }, note).etat;
  expect(corrige.historique[0].retour!.geste).toBe('revenir');
  expect(annuler(corrige, 'menages|s2').etat.menages.s2.minutes).toBe(75);
  // Tarif, réglage, réponse d'un propriétaire : pareil.
  const tva = agir(theo, { ou: 'reglages', cle: 'tva', valeur: true }).etat;
  expect(annuler(tva, 'reglages|tva').etat.tva).toBe(false);
  const accord = agir(theo, { ou: 'accords', cle: 'x', valeur: { logement: T, objet: 'Matelas', montant: 24900 } }).etat;
  const repondu = agir(alix, { ou: 'accords', cle: 'x', valeur: { oui: true } }, accord).etat;
  const sans = agir(theo, { ou: 'accords', cle: 'x', valeur: null }, repondu).etat;
  expect(annuler(sans, 'accords|x').etat.accords.x.reponse, 'la réponse reste celle d’Alix').toMatchObject({ oui: true, par: 'Alix' });
});

test('historique : ni mois validé, ni ligne dépassée, ni autre rôle', () => {
  const plein = agir(theo, [{ ou: 'menages', cle: 's1', valeur: { qui: ['theo'], minutes: 90 } }, { ou: 'montants', cle: 's1', valeur: 24550 }, { ou: 'valides', cle: `${T}|2027-01`, valeur: true }]).etat;
  for (const cible of ['menages|s1', 'montants|s1']) expect(() => annuler(plein, cible)).toThrow(/déjà validé/i);
  const rouvert = annuler(plein, `valides|${T}|2027-01`).etat;
  expect(rouvert.valides).toEqual({});
  expect(annuler(rouvert, 'montants|s1').etat.montants).toEqual({});
  refuse(theo, { ou: 'historique', cle: 'menages|s1', valeur: 'Autre chose' }, /changé entre-temps/i, rouvert);
  refuse(theo, { ou: 'historique', cle: 'menages|inconnu', valeur: '' }, /changé entre-temps/i, rouvert);
  for (const c of [nadia, alix]) refuse(c, { ou: 'historique', cle: 'menages|s1', valeur: 'Ménage noté : Appartement Travertin, 1 h 30' }, /réservée/i, rouvert);
});

test('tout ce que l’équipe pose peut être supprimé ; une personne avec des heures, non', () => {
  const tarif = { depuis: '2026-12', commission: 2000, menage: 5000 };
  const poses: Action[] = [
    { ou: 'equipe', cle: 'zoe', valeur: { nom: 'Zoé', role: 'menage', taux: [] } },
    { ou: 'proprietaires', cle: 'p', valeur: { nom: 'Pat', email: '', telephone: '', logements: [A] } },
    { ou: 'logements', cle: A, valeur: { dureeMenage: 60, dureeAccueil: 0, consignes: '', tarifs: [tarif] } },
    { ou: 'communs', cle: 'c', valeur: { libelle: 'Banque', compte: '627000', ttc: 900 } },
    { ou: 'sejours', cle: 'm', valeur: { logement: A, arrivee: '2027-02-01', depart: '2027-02-03', plateforme: 'Autre' } },
    { ou: 'ecartes', cle: 's2', valeur: true },
    { ou: 'menages', cle: 's1', valeur: { qui: ['theo'], minutes: 60 } },
    { ou: 'hors', cle: 'h', valeur: { logement: T, date: '2027-02-02', libelle: 'Vitres', facture: true, qui: ['theo'], minutes: 60 } },
    { ou: 'montants', cle: 's1', valeur: 1000 },
    { ou: 'depenses', cle: 'd', valeur: { logement: T, date: '2027-02-02', libelle: 'Lampe', ttc: 1200, tva: true, refacturee: true } },
    { ou: 'temps', cle: 't', valeur: { logement: T, date: '2027-02-02', quoi: 'entretien', detail: '', minutes: 30, qui: 'theo' } },
    { ou: 'taches', cle: 'k', valeur: { logement: T, texte: 'Ampoule', fait: true } },
    { ou: 'accords', cle: 'x', valeur: { logement: T, objet: 'Matelas', montant: 100 } },
  ];
  const avant = depart();
  for (const a of poses) {
    const { etat } = agir(theo, a, avant);
    const { historique: _, ...reste } = agir(theo, { ...a, valeur: null }, etat).etat;
    const { historique: __, ...neuf } = avant;
    expect(reste, a.ou).toEqual(neuf);
    expect(annuler(etat, `${a.ou}|${a.cle}`).etat[a.ou as 'temps'], `${a.ou}, par l’historique`).toEqual(avant[a.ou as 'temps']);
  }
  const faite = { ...depart(), demandes: { q: { logement: T, du: '2027-03-01', au: '2027-03-04', note: '', etat: 'faite' as const, par: 'Alix' } } };
  expect(agir(theo, { ou: 'demandes', cle: 'q', valeur: null }, faite).etat.demandes).toEqual({});
  const occupee = agir(theo, { ou: 'menages', cle: 's1', valeur: { qui: ['nadia'], minutes: 60 } }).etat;
  refuse(theo, { ou: 'equipe', cle: 'nadia', valeur: null }, /des heures/i, occupee);
  refuse(theo, { ou: 'equipe', cle: 'theo', valeur: null }, /votre propre accès/i);
});

test('l’historique écrit le mois validé en toutes lettres', () => {
  const dire = (cle: string) => {
    const { etat } = appliquer(depart(), [{ ou: 'valides', cle, valeur: {} }], theo);
    const rouvert = appliquer(etat, [{ ou: 'valides', cle, valeur: null }], theo).etat;
    return [etat.historique[0].texte, rouvert.historique[0].texte];
  };
  expect(dire('appartement-travertin|2026-12')).toEqual(['Mois validé : Appartement Travertin, décembre 2026', 'Mois rouvert : Appartement Travertin, décembre 2026']);
});

test('un ménage se note aussi sur la clé d’un vrai séjour, qui porte sa date', () => {
  const cle = 'appartement-travertin|2027-01-10';
  const etat = { ...depart(), sejours: { [cle]: { logement: 'appartement-travertin', arrivee: '2027-01-10', depart: '2027-01-12', plateforme: 'Airbnb' as const } } };
  expect(appliquer(etat, [{ ou: 'menages', cle, valeur: { qui: ['theo'], minutes: 90 } }], theo).etat.historique[0].texte).toBe('Ménage noté : Appartement Travertin, 1 h 30');
});
