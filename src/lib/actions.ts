// Tout ce qui s'écrit dans l'espace passe par ici : une action pose une valeur, contrôlée, à un endroit.
// La page l'applique tout de suite, le serveur refait le même contrôle avant d'enregistrer (netlify/functions/espace.mts).
// L'inverse d'une action est la même action avec la valeur d'avant : c'est ce que fait « Annuler ».
import { duree } from './bilan';
import { nuits } from './calendrier';
import { cleMois, enVigueur, monterComptes, sejoursRetenus, type Base, type Etat, type Ligne, type LogementRegle, type Menage, type Prix } from './gestion';

export type Role = 'equipe' | 'menage' | 'proprietaire';
export type Contexte = {
  base: Base; aujourdhui: string; maintenant: string;
  /** Identifiant dans `equipe` ou `proprietaires`, et prénom affiché. */
  qui: string; nom: string; role: Role;
  /** Logements d'un propriétaire. */
  logements: string[];
};
const COLLECTIONS = ['logements', 'equipe', 'communs', 'proprietaires', 'sejours', 'ecartes', 'menages', 'hors', 'montants', 'depenses', 'temps', 'taches', 'valides', 'accords', 'demandes', 'documents'] as const;
export type Collection = (typeof COLLECTIONS)[number] | 'reglages';
/** « historique » défait la dernière saisie d'un endroit : `cle` est sa `cible`, `valeur` la ligne qu'on a sous les yeux. */
export type Action = { ou: Collection | 'historique'; cle: string; valeur: unknown };

/** Refus expliqué à la personne : le message s'affiche tel quel. */
export class Refus extends Error {}
const refuser = (message: string): never => { throw new Refus(message); };

/** Catégories de frais communs, avec le compte proposé (à valider par le comptable). */
export const CATEGORIES = [
  { compte: '622600', compteLib: 'Honoraires', nom: 'Comptable, conseil' },
  { compte: '616000', compteLib: 'Primes d’assurance', nom: 'Assurance' },
  { compte: '626000', compteLib: 'Frais postaux et de télécommunications', nom: 'Téléphone, internet' },
  { compte: '627000', compteLib: 'Services bancaires', nom: 'Banque' },
  { compte: '623000', compteLib: 'Publicité, publications, relations publiques', nom: 'Publicité, site internet' },
  { compte: '613000', compteLib: 'Locations', nom: 'Local, location de matériel' },
  { compte: '628000', compteLib: 'Divers', nom: 'Autre' },
];

type Objet = Record<string, unknown>;
const objet = (v: unknown): Objet => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Objet) : refuser('Saisie incomplète.'));
const texte = (v: unknown, max: number, manque: string | null) => {
  const t = typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/ {2,}/g, ' ').trim() : '';
  if (!t && manque) refuser(manque);
  return t.length > max ? refuser(`Texte trop long : ${max} caractères au plus.`) : t;
};
const long = (v: unknown, max: number) => (typeof v === 'string' ? (v.trim().length > max ? refuser(`Texte trop long : ${max} caractères au plus.`) : v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').trim()) : '');
const entier = (v: unknown, min: number, max: number, message: string) => (typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : refuser(message));
const jour = (v: unknown, message: string) => (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && new Date(`${v}T00:00:00Z`).toJSON()?.startsWith(v) ? v : refuser(message));
const mois = (v: unknown, message: string) => (typeof v === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(v) ? v : refuser(message));
const parmi = <T extends string>(v: unknown, choix: readonly T[], message: string): T => (choix.includes(v as T) ? (v as T) : refuser(message));
const PRIX_MAX = 2_000_000;

type Outils = { etat: Etat; avant: unknown; cle: string; c: Contexte };
const dansLogement = (v: unknown, { c }: Outils) => (c.base.logements.some((l) => l.id === v) ? (v as string) : refuser('Choisissez un logement de la liste.'));
const ouvert = (logement: string, date: string, { etat }: Outils) => {
  if (cleMois(logement, date.slice(0, 7)) in etat.valides) refuser('Ce mois est déjà validé. Rouvrez-le dans « Le mois » avant de le changer.');
};
const passe = (v: unknown, o: Outils) => {
  const d = jour(v, 'Choisissez une date valable.');
  return d > o.c.aujourdhui || d < `${o.etat.debut}-01` ? refuser('Choisissez une date entre le début du suivi et aujourd’hui.') : d;
};
const sejour = (o: Outils) => o.etat.sejours[o.cle] ?? refuser('Ce séjour n’existe plus. Rechargez la page.');
const signer = <T extends object>(valeur: T, { c }: Outils): T & { le: string; par: string } => ({ ...valeur, le: c.maintenant, par: c.nom });

/** Prix fixé pour ce ménage seulement. La personne au ménage n'en voit rien : quand elle corrige ses heures, celui de l'équipe reste. */
const prixDuMenage = (v: unknown, qui: string[], { etat, avant, c }: Outils): Pick<Menage, 'prix'> => {
  const source = c.role === 'equipe' ? v : (avant as Menage | undefined)?.prix;
  if (source === undefined || source === null) return {};
  const tous = objet(source);
  const prix = qui.filter((q) => etat.equipe[q].role === 'menage' && Object.hasOwn(tous, q)).map((q): [string, Prix] => {
    const { mode, montant } = (tous[q] ?? {}) as Partial<Prix>;
    return parmi(mode, ['heure', 'forfait'] as const, 'Dites si ce prix est celui de l’heure ou du ménage.') === 'heure'
      ? [q, { mode: 'heure', montant: entier(montant, 0, 20_000, 'Écrivez un prix de l’heure entre 0 et 200 €.') }]
      : [q, { mode: 'forfait', montant: entier(montant, 0, 100_000, 'Écrivez un prix entre 0 et 1 000 €.') }];
  });
  return prix.length ? { prix: Object.fromEntries(prix) } : {};
};
const menage = (v: Objet, o: Outils): Menage => {
  if (v.aucun === true) return signer({ qui: [], minutes: 0, aucun: true as const }, o);
  const connus = (o.avant as Menage | undefined)?.qui ?? [];
  const qui = Array.isArray(v.qui) ? [...new Set(v.qui as string[])].filter((q) => typeof q === 'string' && Object.hasOwn(o.etat.equipe, q) && (!o.etat.equipe[q].parti || connus.includes(q))) : [];
  if (!qui.length || qui.length > 6 || qui.length !== (v.qui as unknown[]).length) refuser('Dites qui a fait le ménage.');
  return signer({ qui, minutes: entier(v.minutes, 5, 960, 'Indiquez une durée entre 5 minutes et 16 heures.'), ...prixDuMenage(v.prix, qui, o) }, o);
};
const datee = (o: Outils) => { const a = o.avant as { logement: string; date: string } | undefined; if (a) ouvert(a.logement, a.date, o); };
const tarifs = (v: unknown): LogementRegle['tarifs'] => (Array.isArray(v) && v.length <= 60 ? v : refuser('Tarifs illisibles.')).map((x) => {
  const t = objet(x);
  const prix = (k: string, max = 100_000) => (t[k] === null || t[k] === undefined ? null : entier(t[k], 0, max, 'Écrivez un prix entre 0 et 1 000 €.'));
  return {
    depuis: mois(t.depuis, 'Choisissez le mois de départ du tarif.'),
    commission: t.commission === null || t.commission === undefined ? null : entier(t.commission, 0, 10_000, 'Écrivez une commission entre 0 et 100 %.'),
    menage: prix('menage'), prestataire: prix('prestataire'), linge: prix('linge'), accueil: prix('accueil'), route: prix('route'),
  };
}).sort((a, b) => (a.depuis < b.depuis ? -1 : 1));

/** Contrôle d'une valeur posée par l'équipe. `null` retire l'entrée. */
const equipe: { [K in Collection]: (v: unknown, o: Outils) => unknown } = {
  reglages: (v, o) => {
    if (o.cle === 'tva') return v === true;
    if (o.cle !== 'debut') return refuser('Réglage inconnu.');
    const m = mois(v, 'Choisissez un mois.');
    return m > o.c.aujourdhui.slice(0, 7) ? refuser('Choisissez un mois déjà commencé.') : m;
  },
  logements: (v, o) => {
    dansLogement(o.cle, o);
    const x = objet(v);
    const regle: LogementRegle = {
      dureeMenage: entier(x.dureeMenage, 15, 600, 'Indiquez une durée habituelle entre 15 minutes et 10 heures.'),
      dureeAccueil: entier(x.dureeAccueil, 0, 300, 'Indiquez un temps d’accueil de 5 heures au plus.'),
      consignes: long(x.consignes, 2000), tarifs: tarifs(x.tarifs),
    };
    // Ce qu'un propriétaire a déjà vu ne se réécrit pas.
    const avant = o.avant as LogementRegle | undefined;
    for (const cle of Object.keys(o.etat.valides)) {
      const [logement, m] = cle.split('|');
      if (logement !== o.cle) continue;
      const [a, b] = [enVigueur(avant?.tarifs, m), enVigueur(regle.tarifs, m)];
      if (a?.commission !== b?.commission || a?.menage !== b?.menage) refuser('Ce tarif changerait un mois déjà validé. Faites-le partir d’un mois plus récent.');
    }
    return regle;
  },
  equipe: (v, o) => {
    const x = objet(v);
    if (o.cle === o.c.qui && (x.parti === true || x.role !== 'associe')) refuser('Vous ne pouvez pas retirer votre propre accès. Demandez à votre associé.');
    const taux = (Array.isArray(x.taux) && x.taux.length <= 60 ? x.taux : []).map((y) => {
      const t = objet(y);
      return { depuis: mois(t.depuis, 'Choisissez le mois de départ du taux.'), heure: t.heure === null ? null : entier(t.heure, 0, 20_000, 'Écrivez un taux horaire entre 0 et 200 €.') };
    });
    return { nom: texte(x.nom, 40, 'Écrivez un prénom ou un nom.'), role: parmi(x.role, ['associe', 'menage'] as const, 'Choisissez un rôle.'), taux, ...(x.parti === true && { parti: true }) };
  },
  communs: (v) => {
    const x = objet(v);
    const cat = CATEGORIES.find((k) => k.compte === x.compte) ?? refuser('Choisissez une catégorie.');
    return {
      libelle: texte(x.libelle, 80, 'Dites de quels frais il s’agit.'), fournisseur: texte(x.fournisseur, 80, null) || 'Fournisseur', compte: cat.compte, compteLib: cat.compteLib,
      ttc: entier(x.ttc, 1, PRIX_MAX, 'Écrivez un montant par mois, par exemple 19,99.'), tva: x.tva === true,
      ...(x.depuis ? { depuis: mois(x.depuis, 'Choisissez un mois.') } : {}), ...(x.jusqua ? { jusqua: mois(x.jusqua, 'Choisissez un mois.') } : {}),
    };
  },
  proprietaires: (v, o) => {
    const x = objet(v);
    const email = texte(x.email, 120, null);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) refuser('Écrivez une adresse complète, par exemple prenom@exemple.fr.');
    const logements = [...new Set(Array.isArray(x.logements) ? x.logements : [])].map((l) => dansLogement(l, o));
    if (!logements.length) refuser('Choisissez au moins un logement.');
    return { nom: texte(x.nom, 60, 'Écrivez son nom.'), email, telephone: texte(x.telephone, 30, null), logements };
  },
  sejours: (v, o) => {
    const x = objet(v);
    const s = { logement: dansLogement(x.logement, o), arrivee: jour(x.arrivee, 'Choisissez la date d’arrivée.'), depart: jour(x.depart, 'Choisissez la date de départ.'), plateforme: parmi(x.plateforme, ['Airbnb', 'Booking.com', 'Autre'] as const, 'Choisissez d’où vient le séjour.'), manuel: true as const };
    if (s.depart <= s.arrivee || nuits(s.arrivee, s.depart) > 365) refuser('Le départ doit venir après l’arrivée.');
    if (s.arrivee < `${o.etat.debut}-01`) refuser('Ce séjour commence avant le début du suivi. Changez d’abord le premier mois suivi, dans les réglages.');
    if (o.avant && !o.etat.sejours[o.cle].manuel) refuser('Ce séjour vient du calendrier : il se change sur Airbnb ou Booking.com.');
    if (sejoursRetenus(o.etat, s.logement).some((y) => y.id !== o.cle && y.arrivee < s.depart && s.arrivee < y.depart)) refuser('Ces dates touchent un autre séjour.');
    ouvert(s.logement, s.depart, o);
    return s;
  },
  ecartes: (_, o) => { const s = sejour(o); ouvert(s.logement, s.depart, o); return true; },
  menages: (v, o) => {
    const s = sejour(o);
    if (s.depart > o.c.aujourdhui) refuser('Ce séjour n’est pas encore terminé.');
    ouvert(s.logement, s.depart, o);
    return menage(objet(v), o);
  },
  hors: (v, o) => {
    const x = objet(v);
    datee(o);
    const quand = { logement: dansLogement(x.logement, o), date: passe(x.date, o) };
    ouvert(quand.logement, quand.date, o);
    return { ...quand, libelle: texte(x.libelle, 60, null) || 'Ménage', facture: x.facture === true, ...menage(x, o) };
  },
  montants: (v, o) => { const s = sejour(o); ouvert(s.logement, s.depart, o); return entier(v, 0, PRIX_MAX, 'Écrivez un montant, par exemple 245,50.'); },
  depenses: (v, o) => {
    const x = objet(v);
    datee(o);
    const quand = { logement: dansLogement(x.logement, o), date: passe(x.date, o) };
    ouvert(quand.logement, quand.date, o);
    return signer({
      ...quand, libelle: texte(x.libelle, 60, 'Dites ce qui a été acheté.'), ttc: entier(x.ttc, 1, PRIX_MAX, 'Écrivez un montant, par exemple 12,90.'), tva: x.tva === true, refacturee: x.refacturee === true,
      ...(x.ticket ? { ticket: texte(x.ticket, 120, null) } : {}), ...(typeof x.fichier === 'string' && /^[a-z0-9]{16,64}$/.test(x.fichier) ? { fichier: x.fichier } : {}),
    }, o);
  },
  temps: (v, o) => {
    const x = objet(v);
    datee(o);
    const quand = { logement: dansLogement(x.logement, o), date: passe(x.date, o) };
    ouvert(quand.logement, quand.date, o);
    return signer({
      ...quand, quoi: parmi(x.quoi, ['accueil', 'entretien'] as const, 'Choisissez le travail fait.'), detail: texte(x.detail, 80, null),
      minutes: entier(x.minutes, 5, 960, 'Indiquez une durée entre 5 minutes et 16 heures.'), qui: typeof x.qui === 'string' && Object.hasOwn(o.etat.equipe, x.qui) ? x.qui : refuser('Dites qui l’a fait.'),
    }, o);
  },
  taches: (v, o) => {
    const x = objet(v);
    const avant = o.avant as Etat['taches'][string] | undefined;
    const t = { logement: dansLogement(x.logement, o), texte: texte(x.texte, 200, 'Écrivez ce qu’il y a à faire.'), ...(x.fait === true && { fait: true as const }) };
    return avant ? { ...t, le: avant.le, par: avant.par } : signer(t, o);
  },
  valides: (_, o) => {
    const [logement, m] = o.cle.split('|');
    dansLogement(logement, o);
    if (mois(m, 'Mois illisible.') >= o.c.aujourdhui.slice(0, 7)) refuser('Ce mois n’est pas terminé.');
    const f = monterComptes(o.c.base, o.etat, o.c.aujourdhui).feuille(logement, m) ?? refuser('Ce mois est avant le début du suivi.');
    const manque = [[f.sejours.filter((s) => s.montant === null).length, 'montant'], [f.sejours.filter((s) => !s.fait).length, 'ménage']] as const;
    if (!f.complet) refuser(`Avant de valider, il manque ${manque.filter(([n]) => n).map(([n, quoi]) => `${n} ${quoi}${n > 1 ? 's' : ''}`).join(' et ')}.`);
    if (!f.pret) refuser('Réglez d’abord vos tarifs pour ce logement : la commission et le prix du ménage.');
    return signer({}, o);
  },
  accords: (v, o) => {
    const x = objet(v);
    const avant = o.avant as Etat['accords'][string] | undefined;
    const demande = { logement: dansLogement(x.logement, o), objet: texte(x.objet, 80, 'Dites ce que vous voulez faire.'), montant: entier(x.montant, 0, PRIX_MAX, 'Écrivez le montant prévu.') };
    const reponse = x.reponse ? { reponse: signer({ oui: objet(x.reponse).oui === true }, o) } : {};
    return { ...demande, ...(avant ? { le: avant.le, par: avant.par } : signer({}, o)), ...reponse };
  },
  demandes: (v, o) => {
    const avant = (o.avant as Etat['demandes'][string] | undefined) ?? refuser('Cette demande n’existe plus.');
    return { ...avant, etat: parmi(objet(v).etat, ['attente', 'faite', 'refusee'] as const, 'Réponse inconnue.') };
  },
  documents: () => refuser('Un document s’ajoute avec son fichier.'),
};
/** Ce qui se vérifie avant de retirer une entrée. */
const retirer: { [K in Collection]?: (o: Outils) => void } = {
  reglages: () => refuser('Réglage inconnu.'),
  logements: (o) => { if (Object.keys(o.etat.valides).some((k) => k.startsWith(`${o.cle}|`))) refuser('Ces tarifs ont servi à un mois déjà validé. Rouvrez-le dans « Le mois » avant de les supprimer.'); },
  equipe: (o) => {
    if (o.cle === o.c.qui) refuser('Vous ne pouvez pas supprimer votre propre accès. Demandez à votre associé.');
    const heures = [...Object.values(o.etat.menages), ...Object.values(o.etat.hors)].some((m) => m.qui.includes(o.cle)) || Object.values(o.etat.temps).some((t) => t.qui === o.cle);
    if (heures) refuser('Cette personne a des heures notées : supprimez-les d’abord, ou touchez « Ne travaille plus ici » pour les garder.');
  },
  sejours: (o) => { if (!sejour(o).manuel) refuser('Ce séjour vient du calendrier : il disparaît quand il est annulé sur Airbnb ou Booking.com.'); ouvert(o.etat.sejours[o.cle].logement, o.etat.sejours[o.cle].depart, o); },
  ecartes: (o) => { const s = sejour(o); ouvert(s.logement, s.depart, o); },
  menages: (o) => { const s = sejour(o); ouvert(s.logement, s.depart, o); },
  montants: (o) => { const s = sejour(o); ouvert(s.logement, s.depart, o); },
  hors: datee, depenses: datee, temps: datee,
};

function autoriser(a: Action & { ou: Collection }, o: Outils): unknown {
  const { c, etat, avant, cle } = o;
  const reserve = (): never => refuser('Action réservée à Théo et Kevin.');
  if (c.role === 'equipe') return a.valeur === null ? (retirer[a.ou]?.(o), null) : equipe[a.ou](a.valeur, o);
  if (c.role === 'menage') {
    if (a.ou === 'menages') {
      const fait = avant as Menage | undefined;
      if (fait && !fait.qui.includes(c.qui)) refuser('Ce ménage est déjà noté par quelqu’un d’autre. Voyez avec Théo.');
      if (a.valeur === null) return retirer.menages!(o), null;
      const m = equipe.menages(a.valeur, o) as Menage;
      return m.qui.includes(c.qui) ? m : refuser('Vous ne pouvez noter que vos heures.');
    }
    if (a.ou === 'taches' && !avant && a.valeur !== null) return equipe.taches({ ...objet(a.valeur), fait: false }, o);
    return reserve();
  }
  const mien = (logement: unknown) => (c.logements.includes(logement as string) ? (logement as string) : refuser('Ce logement n’est pas dans votre espace.'));
  if (a.ou === 'accords') {
    const accord = (avant as Etat['accords'][string] | undefined) ?? refuser('Cette demande n’existe plus.');
    mien(accord.logement);
    const { reponse: _, ...demande } = accord;
    const v = a.valeur === null ? null : objet(a.valeur);
    // L'inverse d'une réponse est la demande d'avant, sans réponse.
    const oui = v && 'oui' in v ? v.oui : (v?.reponse as { oui?: boolean } | undefined)?.oui;
    return typeof oui === 'boolean' ? { ...demande, reponse: signer({ oui }, o) } : demande;
  }
  if (a.ou === 'demandes') {
    const connue = avant as Etat['demandes'][string] | undefined;
    if (connue) mien(connue.logement);
    if (a.valeur === null) return connue && connue.etat === 'faite' ? refuser('Ces dates sont déjà fermées sur Airbnb et Booking.com. Écrivez à Théo pour les rouvrir.') : null;
    if (connue) refuser('Cette demande est déjà envoyée.');
    const x = objet(a.valeur);
    const d = { logement: mien(x.logement), du: jour(x.du, 'Choisissez vos dates.'), au: jour(x.au, 'Choisissez vos dates.'), note: texte(x.note, 200, null) };
    if (d.du < c.aujourdhui || d.au <= d.du || nuits(d.du, d.au) > 90) refuser('Choisissez des dates à venir, le départ après l’arrivée.');
    const occupe = [...sejoursRetenus(etat, d.logement).map((s) => ({ du: s.arrivee, au: s.depart })), ...Object.values(etat.demandes).filter((y) => y.logement === d.logement && y.etat !== 'refusee')];
    if (occupe.some((y) => y.du < d.au && d.du < y.au)) refuser('Ces dates sont déjà prises.');
    if (Object.keys(etat.demandes).length > 500 || cle in etat.demandes) refuser('Trop de demandes en cours.');
    return signer({ ...d, etat: 'attente' as const }, o);
  }
  return reserve();
}

const enLettres = (mois: string) => new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${mois}-01`));

/** Une ligne d'historique, en clair. */
function raconter(a: Action & { ou: Collection }, valeur: unknown, avant: unknown, { base }: Contexte, etat: Etat): string {
  const nom = (l?: string) => base.logements.find((x) => x.id === l)?.nom ?? '';
  const s = etat.sejours[a.cle];
  const v = (valeur ?? avant ?? {}) as { logement?: string; libelle?: string; minutes?: number; aucun?: boolean; nom?: string; texte?: string; objet?: string; reponse?: { oui: boolean }; etat?: string; fait?: boolean; prix?: Menage['prix'] };
  const retire = valeur === null;
  const prix = Object.values(v.prix ?? {}).map((p) => `, ${(p.montant / 100).toFixed(2).replace('.', ',').replace(',00', '')} €${p.mode === 'heure' ? ' de l’heure' : ''}`).join('');
  const phrases: Record<Collection, string> = {
    reglages: a.cle === 'tva' ? 'Régime de TVA changé' : 'Premier mois suivi changé',
    logements: `Tarifs ${retire ? 'supprimés' : 'enregistrés'} : ${nom(a.cle)}`,
    equipe: `${retire ? 'Personne supprimée' : 'Équipe'} : ${v.nom}`,
    communs: `Frais communs ${retire ? 'supprimés' : 'enregistrés'} : ${v.libelle}`,
    proprietaires: `Propriétaire ${retire ? 'supprimé' : 'enregistré'} : ${v.nom}`,
    sejours: `Séjour ${retire ? 'supprimé' : 'ajouté'} : ${nom(v.logement)}`,
    ecartes: `Dates ${retire ? 'remises dans les séjours' : 'écartées des séjours'} : ${nom(s?.logement)}`,
    menages: retire ? `Ménage supprimé : ${nom(s?.logement)}` : v.aucun ? `Pas de ménage : ${nom(s?.logement)}` : `Ménage noté : ${nom(s?.logement)}, ${duree(v.minutes ?? 0).replaceAll('\u00a0', ' ')}${prix}`,
    hors: `${v.libelle} ${retire ? 'supprimé' : 'noté'} : ${nom(v.logement)}${retire ? '' : prix}`,
    montants: `Montant ${retire ? 'effacé' : 'saisi'} : ${nom(s?.logement)}`,
    depenses: `Dépense ${retire ? 'supprimée' : 'notée'} : ${v.libelle}`,
    temps: `Temps ${retire ? 'supprimé' : 'noté'} : ${nom(v.logement)}, ${duree(v.minutes ?? 0).replaceAll('\u00a0', ' ')}`,
    taches: `${retire ? 'Supprimé' : v.fait ? 'Fait' : 'À prévoir'} : ${v.texte}`,
    valides: `Mois ${retire ? 'rouvert' : 'validé'} : ${nom(a.cle.split('|')[0])}, ${a.ou === 'valides' && enLettres(a.cle.split('|')[1])}`,
    accords: v.reponse && !retire ? `Accord ${v.reponse.oui ? 'donné' : 'refusé'} : ${v.objet}` : `Demande d’accord ${retire ? 'supprimée' : 'enregistrée'} : ${v.objet}`,
    demandes: `Dates du propriétaire ${retire ? 'supprimées' : v.etat === 'faite' ? 'fermées' : v.etat === 'refusee' ? 'refusées' : 'demandées'} : ${nom(v.logement)}`,
    documents: `Document supprimé : ${v.nom}`,
  };
  return phrases[a.ou];
}

/** Les lignes d'historique qui peuvent encore être défaites : la dernière de chaque endroit. */
export function defaisables(historique: Ligne[]): Set<Ligne> {
  const vues = new Set<string>();
  return new Set(historique.filter((h) => h.cible && !vues.has(h.cible) && vues.add(h.cible) && h.retour && [...COLLECTIONS, 'reglages'].includes(h.cible.split('|')[0])));
}

export function appliquer(depart: Etat, actions: Action[], c: Contexte): { etat: Etat; inverses: Action[] } {
  const etat = structuredClone(depart);
  const inverses: Action[] = [];
  if (!Array.isArray(actions) || !actions.length || actions.length > 50) refuser('Rien à enregistrer.');
  for (const recue of actions) {
    if (!recue || typeof recue.cle !== 'string' || !/^[a-z0-9][a-z0-9|.-]{0,119}$/i.test(recue.cle) || recue.cle === 'constructor' || recue.valeur === undefined) refuser('Saisie illisible. Rechargez la page.');
    let a = recue as Action & { ou: Collection };
    const defaire = recue.ou === 'historique';
    if (defaire) {
      if (c.role !== 'equipe') refuser('Action réservée à Théo et Kevin.');
      const ligne = etat.historique.find((h) => h.cible === recue.cle);
      if (!ligne?.retour || ligne.texte !== recue.valeur) refuser('Cela a changé entre-temps. Regardez la dernière ligne de l’historique.');
      const coupe = recue.cle.indexOf('|');
      a = { ou: recue.cle.slice(0, coupe) as Collection, cle: recue.cle.slice(coupe + 1), valeur: structuredClone(ligne!.retour!.avant) };
    }
    const reglage = a.ou === 'reglages';
    if (!reglage && !COLLECTIONS.includes(a.ou)) refuser('Saisie illisible. Rechargez la page.');
    const boite = (reglage ? etat : etat[a.ou as keyof Etat]) as Record<string, unknown>;
    const avant = Object.hasOwn(boite, a.cle) ? boite[a.cle] : undefined;
    // Des dates retirées par leur propriétaire se rétablissent sans contrôle : elles n'engagent rien.
    let valeur = defaire && a.ou === 'demandes' ? a.valeur : autoriser(a, { etat, avant, cle: a.cle, c });
    // Rétabli tel quel, avec sa date et sa signature d'origine.
    if (defaire && valeur !== null) valeur = a.valeur;
    if (valeur === null) delete boite[a.cle];
    else boite[a.cle] = valeur;
    const texte = raconter(a, valeur, avant, c, etat);
    const cible = `${a.ou}|${a.cle}`;
    // Un fichier effacé ne revient pas.
    const definitif = a.ou === 'documents';
    // L'équipe défait par l'historique : la valeur d'avant revient avec sa signature, pas avec celle de qui annule.
    inverses.unshift(c.role === 'equipe' && !definitif ? { ou: 'historique', cle: cible, valeur: texte } : { ou: a.ou, cle: a.cle, valeur: avant ?? null });
    etat.historique.unshift({ le: c.maintenant, par: c.nom, texte, cible, ...(!definitif && { retour: { avant: avant ?? null, geste: avant === undefined ? 'supprimer' as const : valeur === null ? 'retablir' as const : 'revenir' as const } }) });
  }
  etat.historique.length = Math.min(etat.historique.length, 100);
  return { etat, inverses };
}
