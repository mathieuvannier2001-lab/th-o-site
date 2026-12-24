// Comptes de l'équipe : ce que Sud Signature facture, ce que chaque séjour coûte, ce qu'il reste.
// Le même calcul sert à l'exemple de la maquette et au vrai espace : seules les données changent.
// Tous les montants sont en centimes entiers. Rien n'est arrondi en route : un total se répartit au centime près
// (`repartir`), et la somme des séjours redonne toujours le total du logement (tests/gestion.spec.ts).
import { nuits as compterNuits } from './calendrier';
import type { Plateforme, SejourLu } from './sejours';

export type { Plateforme };

/** Ce qui ne change pas d'un jour à l'autre : la marque portée par les documents, et les logements du site. */
export type Base = {
  marque: { nature: string; prefixe: string; mention: string; facture: string };
  logements: { id: string; nom: string; arrivee: string; depart: string }[];
};

/** Réglage valable à partir d'un mois. Le premier vaut aussi pour les mois d'avant. */
type Date_ = { depuis: string };
/** Ce qui est facturé (commission en centièmes de %, ménage linge compris), puis ce que coûte un ménage. null : à régler. */
export type Tarif = Date_ & Record<'commission' | 'menage' | 'prestataire' | 'linge' | 'accueil' | 'route', number | null>;
export type LogementRegle = { dureeMenage: number; dureeAccueil: number; consignes: string; tarifs: Tarif[] };
/** `associe` : son temps ne coûte rien. `menage` : prestataire, payé à l'heure s'il a un taux, sinon au prix du logement, sauf prix fixé pour un ménage. */
export type Personne = { nom: string; role: 'associe' | 'menage'; taux: (Date_ & { heure: number | null })[]; parti?: true };
export type Commun = { libelle: string; fournisseur: string; compte: string; compteLib: string; ttc: number; tva: boolean; depuis?: string; jusqua?: string };
export type Proprietaire = { nom: string; email: string; telephone: string; logements: string[] };

/** Qui l'a noté, et quand. */
export type Trace = { le?: string; par?: string };
/** Prix de l'heure, ou du ménage entier. */
export type Prix = { mode: 'heure' | 'forfait'; montant: number };
/** `minutes` : durée de chacun. `aucun` : pas de ménage après ce séjour. `prix` : fixé pour ce ménage seulement, par personne payée. */
export type Menage = Trace & { qui: string[]; minutes: number; aucun?: true; prix?: Record<string, Prix> };
/** Ménage en dehors des séjours. */
export type MenageHors = Menage & { logement: string; date: string; libelle: string; facture: boolean };
export type Depense = Trace & { logement: string; date: string; libelle: string; ttc: number; tva: boolean; refacturee: boolean; ticket?: string; fichier?: string };
export type Temps = Trace & { logement: string; date: string; quoi: 'accueil' | 'entretien'; detail: string; minutes: number; qui: string };
export type Tache = Trace & { logement: string; texte: string; fait?: true };
export type Accord = Trace & { logement: string; objet: string; montant: number; reponse?: Trace & { oui: boolean } };
export type Demande = Trace & { logement: string; du: string; au: string; note: string; etat: 'attente' | 'faite' | 'refusee' };
export type Piece_ = Trace & { logement: string; nom: string; type: string; taille: number };

export type Etat = {
  tva: boolean;
  /** Premier mois suivi, AAAA-MM. */
  debut: string;
  logements: Record<string, LogementRegle>;
  equipe: Record<string, Personne>;
  communs: Record<string, Commun>;
  proprietaires: Record<string, Proprietaire>;
  sejours: Record<string, SejourLu>;
  /** Dates fermées prises pour un séjour, écartées à la main. */
  ecartes: Record<string, true>;
  menages: Record<string, Menage>;
  hors: Record<string, MenageHors>;
  montants: Record<string, number>;
  depenses: Record<string, Depense>;
  temps: Record<string, Temps>;
  taches: Record<string, Tache>;
  /** Mois relus et montrés au propriétaire : « logement|AAAA-MM ». */
  valides: Record<string, Trace>;
  accords: Record<string, Accord>;
  demandes: Record<string, Demande>;
  documents: Record<string, Piece_>;
  /** Dernier relevé des calendriers, par logement. */
  releves: Record<string, { le: string; muets: string[] }>;
  /** Qui a fait quoi, le plus récent d'abord. */
  historique: Ligne[];
};
/** `retour` : ce qu'il y avait avant, pour défaire la dernière saisie faite au même endroit (`cible`). */
export type Ligne = { le: string; par: string; texte: string; cible?: string; retour?: { avant: unknown; geste: 'supprimer' | 'retablir' | 'revenir' } };

export const etatVide = (debut: string): Etat => ({
  tva: false, debut, logements: {}, equipe: {}, communs: {}, proprietaires: {}, sejours: {}, ecartes: {}, menages: {}, hors: {},
  montants: {}, depenses: {}, temps: {}, taches: {}, valides: {}, accords: {}, demandes: {}, documents: {}, releves: {}, historique: [],
});

export type Sejour = {
  id: string; logement: string; arrivee: string; depart: string; nuits: number; plateforme: Plateforme; lien?: string; manuel?: true;
  montant: number | null; fait: Menage | null;
  commission: number; menage: number; cout: number; marge: number;
};
/** Ce qui n'appartient à aucun séjour : ménage à part, achat gardé à notre charge. */
export type Autre = { libelle: string; date: string; ca: number; cout: number; marge: number };
export type Piece = {
  date: string; logement: string | null; fournisseur: string; libelle: string; type: string; compte: string; compteLib: string;
  ttc: number; ht: number; tva: number; refacturee: boolean; ticket?: string; fichier?: string;
};
type Montant = { ttc: number; ht: number };
export type Feuille = {
  logement: string; mois: string; enCours: boolean; valide: boolean; complet: boolean;
  /** Commission et prix du ménage réglés : le mois peut être montré au propriétaire. */
  pret: boolean;
  tarif: Tarif;
  sejours: Sejour[]; hors: (MenageHors & { id: string })[]; autres: Autre[]; pieces: Piece[];
  /** Ce que ce mois doit à chaque personne payée, à l'heure ou au ménage. */
  dus: Record<string, number>;
  nuits: number; menages: number; menagesFactures: number;
  facture: { commission: Montant; menage: Montant; avances: number; tva: number; ttc: number };
  minutes: { menage: number; accueil: number; entretien: number; equipe: number };
  revenus: number; ca: number; couts: number; marge: number;
};

const TVA = 0.2;
const MOIS_MAX = 36;
const somme = (n: number[]) => n.reduce((a, b) => a + b, 0);

/** Partage un total en parts proportionnelles, au centime : les centimes restants vont aux plus gros restes. */
export function repartir(total: number, poids: number[]): number[] {
  const s = somme(poids);
  if (!s) return poids.map(() => 0);
  const exact = poids.map((p) => (total * p) / s);
  const parts = exact.map(Math.floor);
  const ordre = exact.map((e, i) => [e - parts[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let i = 0, reste = total - somme(parts); i < reste; i++) parts[ordre[i][1]]++;
  return parts;
}

export const horsTaxe = (ttc: number, soumis: boolean) => (soumis ? Math.round(ttc / (1 + TVA)) : ttc);
export const cleMois = (logement: string, mois: string) => `${logement}|${mois}`;
export const finDeMois = (mois: string) => new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5)), 0)).toISOString().slice(0, 10);
export const moisVoisin = (mois: string, n: number) => new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5)) - 1 + n, 1)).toISOString().slice(0, 7);
/** Réglage en vigueur un mois donné ; avant le premier, c'est lui qui vaut. */
export const enVigueur = <T extends Date_>(liste: T[] | undefined, mois: string): T | undefined =>
  liste?.filter((r) => r.depuis <= mois).sort((a, b) => (a.depuis < b.depuis ? 1 : -1))[0] ?? [...(liste ?? [])].sort((a, b) => (a.depuis < b.depuis ? -1 : 1))[0];
export const TARIF_VIDE: Omit<Tarif, 'depuis'> = { commission: null, menage: null, prestataire: null, linge: null, accueil: null, route: null };
export const REGLE_VIDE: LogementRegle = { dureeMenage: 90, dureeAccueil: 0, consignes: '', tarifs: [] };

/** Séjours retenus d'un logement (ou de tous), du plus ancien au plus récent. */
export const sejoursRetenus = (etat: Etat, logement?: string) => Object.entries(etat.sejours)
  .filter(([id, s]) => !etat.ecartes[id] && (!logement || s.logement === logement))
  .map(([id, s]) => ({ id, ...s, nuits: compterNuits(s.arrivee, s.depart) }))
  .sort((a, b) => (a.arrivee === b.arrivee ? (a.id < b.id ? -1 : 1) : a.arrivee < b.arrivee ? -1 : 1));

export function monterComptes(base: Base, etat: Etat, aujourdhui: string) {
  const courant = aujourdhui.slice(0, 7);
  const mois: string[] = [];
  for (let m = courant; mois.length < MOIS_MAX && (m >= etat.debut || !mois.length); m = moisVoisin(m, -1)) mois.unshift(m);
  const feuilles = new Map<string, Feuille>();
  const nomDe = (qui: string) => etat.equipe[qui]?.nom ?? 'Ancien membre';
  const paye = (qui: string) => etat.equipe[qui]?.role === 'menage';
  /** Prix habituel d'une personne payée : son taux horaire, sinon le prix d'un ménage dans ce logement. null : à régler. */
  const prixHabituel = (qui: string, logement: string, m: string): Prix | null => {
    const heure = enVigueur(etat.equipe[qui]?.taux, m)?.heure ?? null;
    const forfait = enVigueur(etat.logements[logement]?.tarifs, m)?.prestataire ?? null;
    return heure !== null ? { mode: 'heure', montant: heure } : forfait !== null ? { mode: 'forfait', montant: forfait } : null;
  };
  /** Ce qu'un ménage doit à chaque personne payée. `propre` : prix fixé pour lui. `ttc` null : aucun prix n'est réglé. */
  const prixDe = (fait: Menage, logement: string, m: string) => {
    let compte = false;
    return fait.qui.filter(paye).map((qui) => {
      const propre = fait.prix?.[qui];
      const prix = propre ?? prixHabituel(qui, logement, m);
      if (!prix) return { qui, ttc: null, propre: false };
      if (prix.mode === 'heure') return { qui, ttc: Math.round((prix.montant * fait.minutes) / 60), propre: !!propre };
      // Le prix du logement est celui d'un ménage : fait à deux, il ne compte qu'une fois.
      const ttc = propre || !compte ? prix.montant : 0;
      if (!propre) compte = true;
      return { qui, ttc, propre: !!propre };
    });
  };

  for (const l of base.logements) for (const m of mois) {
    const regle = etat.logements[l.id] ?? REGLE_VIDE;
    const tarif: Tarif = enVigueur(regle.tarifs, m) ?? { depuis: m, ...TARIF_VIDE };
    const sejours: Sejour[] = sejoursRetenus(etat, l.id).filter((s) => s.depart.startsWith(m) && s.depart <= aujourdhui)
      .map((s) => ({ ...s, montant: etat.montants[s.id] ?? null, fait: etat.menages[s.id] ?? null, commission: 0, menage: 0, cout: 0, marge: 0 }));
    const hors = Object.entries(etat.hors).filter(([, h]) => h.logement === l.id && h.date.startsWith(m)).map(([id, h]) => ({ id, ...h })).sort((a, b) => (a.date < b.date ? -1 : 1));

    // Une ligne par ménage : ceux des séjours d'abord, les autres ensuite.
    const faits: (Menage | null)[] = [...sejours.map((s) => (s.fait?.aucun ? null : s.fait)), ...hors];
    const un = (test: (j: number) => boolean) => faits.map((f, j) => (f && test(j) ? 1 : 0));
    const [tous, factures, accueils] = [un(() => true), un((j) => j < sejours.length || hors[j - sejours.length].facture), un((j) => j < sejours.length)];

    const fin = finDeMois(m) < aujourdhui ? finDeMois(m) : aujourdhui;
    const pieces: Piece[] = [];
    const cout = faits.map(() => 0);

    // Prestataires : une pièce par personne et par mois.
    const parPersonne = new Map<string, { ttc: number; menages: number }>();
    faits.forEach((f, j) => {
      for (const { qui, ttc } of f ? prixDe(f, l.id, m) : []) {
        cout[j] += ttc ?? 0;
        const avant = parPersonne.get(qui) ?? { ttc: 0, menages: 0 };
        parPersonne.set(qui, { ttc: avant.ttc + (ttc ?? 0), menages: avant.menages + 1 });
      }
    });
    for (const [qui, { ttc, menages }] of parPersonne) if (ttc) pieces.push({
      date: fin, logement: l.id, fournisseur: nomDe(qui), libelle: `${nomDe(qui)}, ${menages} ménage${menages > 1 ? 's' : ''}`, type: 'Prestataire de ménage',
      compte: '611000', compteLib: 'Sous-traitance générale', ttc, ht: ttc, tva: 0, refacturee: false,
    });
    const facturer = (type: string, fournisseur: string, compte: string, compteLib: string, prix: number | null, soumis: boolean, lignes: number[]) => {
      const ttc = (prix ?? 0) * somme(lignes);
      if (!ttc) return;
      const ht = horsTaxe(ttc, etat.tva && soumis);
      repartir(ht, lignes).forEach((n, j) => (cout[j] += n));
      pieces.push({ date: fin, logement: l.id, fournisseur, libelle: `${type}, ${somme(lignes)} × ${((prix ?? 0) / 100).toFixed(2).replace('.', ',')} €`, type, compte, compteLib, ttc, ht, tva: ttc - ht, refacturee: false });
    };
    facturer('Blanchisserie', 'Blanchisserie', '611000', 'Sous-traitance générale', tarif.linge, true, tous);
    facturer('Produits d’accueil', 'Fournisseur de produits', '606300', 'Fournitures d’entretien et de petit équipement', tarif.accueil, true, accueils);
    facturer('Déplacements', 'Associés, frais de route', '625100', 'Voyages et déplacements', tarif.route, false, tous);

    // Achats : avancés pour le propriétaire (refacturés au même prix, sans effet sur la marge) ou à notre charge.
    const autres: Autre[] = [];
    for (const d of Object.values(etat.depenses).filter((d) => d.logement === l.id && d.date.startsWith(m)).sort((a, b) => (a.date < b.date ? -1 : 1))) {
      const ht = d.refacturee ? d.ttc : horsTaxe(d.ttc, etat.tva && d.tva);
      pieces.push({
        date: d.date, logement: l.id, fournisseur: 'Magasin', libelle: d.libelle, type: d.refacturee ? 'Achat avancé' : 'Achat à notre charge',
        compte: d.refacturee ? '467000' : '606300', compteLib: d.refacturee ? 'Autres comptes débiteurs ou créditeurs' : 'Fournitures d’entretien et de petit équipement',
        ttc: d.ttc, ht, tva: d.ttc - ht, refacturee: d.refacturee, ticket: d.ticket, fichier: d.fichier,
      });
      if (!d.refacturee) autres.push({ libelle: d.libelle, date: d.date, ca: 0, cout: ht, marge: -ht });
    }

    const revenus = somme(sejours.map((s) => s.montant ?? 0));
    const commissionTtc = Math.round((revenus * (tarif.commission ?? 0)) / 10_000);
    const commission = { ttc: commissionTtc, ht: horsTaxe(commissionTtc, etat.tva) };
    const menageTtc = somme(factures) * (tarif.menage ?? 0);
    const menage = { ttc: menageTtc, ht: horsTaxe(menageTtc, etat.tva) };
    const avances = somme(pieces.filter((p) => p.refacturee).map((p) => p.ttc));
    const partsCommission = repartir(commission.ht, sejours.map((s) => s.montant ?? 0));
    const partsMenage = repartir(menage.ht, factures);
    sejours.forEach((s, j) => Object.assign(s, { commission: partsCommission[j], menage: partsMenage[j], cout: cout[j], marge: partsCommission[j] + partsMenage[j] - cout[j] }));
    const aPart = hors.map((h, k) => {
      const j = sejours.length + k;
      return { libelle: h.libelle, date: h.date, ca: partsMenage[j], cout: cout[j], marge: partsMenage[j] - cout[j] };
    });

    const notes = Object.values(etat.temps).filter((t) => t.logement === l.id && t.date.startsWith(m));
    const note = (quoi: Temps['quoi']) => somme(notes.filter((t) => t.quoi === quoi).map((t) => t.minutes));
    const accueil = regle.dureeAccueil * somme(accueils) + note('accueil');
    const entretien = note('entretien');
    const travail = (garde: (qui: string) => boolean) => somme(faits.map((f) => (f ? f.minutes * f.qui.filter(garde).length : 0)));
    const parAutres = somme(notes.filter((t) => paye(t.qui)).map((t) => t.minutes));

    const ca = commission.ht + menage.ht;
    const couts = somme(cout) + somme(autres.map((a) => a.cout));
    feuilles.set(cleMois(l.id, m), {
      logement: l.id, mois: m, enCours: m === courant, valide: cleMois(l.id, m) in etat.valides, complet: sejours.every((s) => s.montant !== null && s.fait), dus: Object.fromEntries([...parPersonne].map(([qui, x]) => [qui, x.ttc])),
      pret: tarif.commission !== null && tarif.menage !== null, tarif,
      sejours, hors, autres: [...autres, ...aPart], pieces, nuits: somme(sejours.map((s) => s.nuits)), menages: somme(tous), menagesFactures: somme(factures),
      facture: { commission, menage, avances, tva: commission.ttc - commission.ht + menage.ttc - menage.ht, ttc: commission.ttc + menage.ttc + avances },
      minutes: { menage: travail(() => true), accueil, entretien, equipe: accueil + entretien - parAutres + travail((q) => !paye(q)) },
      revenus, ca, couts, marge: ca - couts,
    });
  }

  const communsDe = (m: string): Piece[] => Object.values(etat.communs).filter((c) => (!c.depuis || c.depuis <= m) && (!c.jusqua || c.jusqua >= m)).map((c) => {
    const ht = horsTaxe(c.ttc, etat.tva && c.tva);
    return { date: `${m}-01`, logement: null, fournisseur: c.fournisseur, libelle: c.libelle, type: c.libelle, compte: c.compte, compteLib: c.compteLib, ttc: c.ttc, ht, tva: c.ttc - ht, refacturee: false };
  });
  const toutes = () => [...feuilles.values()];
  const retenus = sejoursRetenus(etat);

  return {
    base, etat, mois, aujourdhui, courant,
    /** Dernier mois terminé, ou le mois en cours quand il n'y en a pas encore. */
    dernier: mois.at(-2) ?? courant,
    termines: mois.slice(0, -1),
    feuille: (logement: string, m: string) => feuilles.get(cleMois(logement, m))!,
    feuilles: (ms: string[]) => ms.flatMap((m) => base.logements.map((l) => feuilles.get(cleMois(l.id, m))!)),
    communsDe, nomDe, paye, prixHabituel, prixDe,
    nom: (logement: string) => base.logements.find((l) => l.id === logement)?.nom ?? 'Logement',
    regle: (logement: string) => etat.logements[logement] ?? REGLE_VIDE,
    proprietaires: (logement: string) => Object.values(etat.proprietaires).filter((p) => p.logements.includes(logement)),
    /** Départs passés ou du jour dont le ménage n'est pas encore noté. */
    aConfirmer: () => toutes().filter((f) => !f.valide).flatMap((f) => f.sejours.filter((s) => !s.fait)).sort((a, b) => (a.depart < b.depart ? -1 : 1)),
    /** Mois terminés, avec de l'activité, que le propriétaire ne voit pas encore. */
    aValider: () => toutes().filter((f) => !f.enCours && !f.valide && (f.sejours.length || f.pieces.length)).sort((a, b) => (a.mois < b.mois ? -1 : a.mois > b.mois ? 1 : 0)),
    /** Arrivées et départs, d'aujourd'hui aux n prochains jours. */
    prochains: (n: number) => retenus.flatMap((s) => [
      { jour: s.arrivee, sens: 'Arrivée' as const, sejour: s }, { jour: s.depart, sens: 'Départ' as const, sejour: s },
    ]).filter((e) => e.jour >= aujourdhui && compterNuits(aujourdhui, e.jour) <= n).sort((a, b) => (a.jour === b.jour ? (a.sens < b.sens ? 1 : -1) : a.jour < b.jour ? -1 : 1)),
    /** Prochaine arrivée dans le même logement après un départ. */
    arriveeApres: (s: { logement: string; depart: string; id: string }) => retenus.find((x) => x.logement === s.logement && x.id !== s.id && x.arrivee >= s.depart)?.arrivee ?? null,
    /** Heures de ménage d'un ou plusieurs mois, par personne : minutes, nombre de ménages, ce qui lui est dû (null : associé), et combien de ménages attendent un prix. */
    heures: (ms: string[]) => {
      const fs = toutes().filter((f) => ms.includes(f.mois));
      const faits = fs.flatMap((f) => [...f.sejours.map((s) => s.fait), ...f.hors].flatMap((m) => (m && !m.aucun ? [{ ...m, prix: prixDe(m, f.logement, f.mois) }] : [])));
      return [...new Set(faits.flatMap((m) => m.qui))].map((qui) => {
        const siens = faits.filter((m) => m.qui.includes(qui));
        return {
          qui, nom: nomDe(qui), menages: siens.length, minutes: somme(siens.map((m) => m.minutes)), du: paye(qui) ? somme(fs.map((f) => f.dus[qui] ?? 0)) : null,
          sansPrix: siens.filter((m) => m.prix.some((p) => p.qui === qui && p.ttc === null)).length,
        };
      }).sort((a, b) => b.minutes - a.minutes);
    },
  };
}
export type Comptes = ReturnType<typeof monterComptes>;

/** Totaux d'une période. Les frais communs ne se rattachent à aucun logement : ils ne comptent que pour l'ensemble. */
export function sommer(c: Comptes, mois: string[], logement?: string) {
  const fs = c.feuilles(mois).filter((f) => !logement || f.logement === logement);
  const de = (lire: (f: Feuille) => number) => somme(fs.map(lire));
  const pieces = [...fs.flatMap((f) => f.pieces), ...(logement ? [] : mois.flatMap(c.communsDe))];
  const communs = logement ? 0 : somme(mois.flatMap(c.communsDe).map((p) => p.ht));
  const [ca, couts, sejours, menages, minutes] = [de((f) => f.ca), de((f) => f.couts), de((f) => f.sejours.length), de((f) => f.menages), de((f) => f.minutes.equipe)];
  const [marge, resultat] = [ca - couts, ca - couts - communs];
  const types = [...new Set(fs.flatMap((f) => f.pieces).filter((p) => !p.refacturee).map((p) => p.type))];
  const [tvaCollectee, tvaDeductible] = [de((f) => f.facture.tva), somme(pieces.map((p) => p.tva))];
  return {
    revenus: de((f) => f.revenus), nuits: de((f) => f.nuits), sejours, menages, minutes,
    commission: de((f) => f.facture.commission.ht), menage: de((f) => f.facture.menage.ht), avances: de((f) => f.facture.avances),
    ca, facture: de((f) => f.facture.ttc), couts, communs, marge, resultat,
    parType: types.map((type) => ({ type, ht: somme(pieces.filter((p) => p.type === type).map((p) => p.ht)) })),
    taux: ca ? marge / ca : 0,
    parSejour: sejours ? Math.round(marge / sejours) : 0,
    parNuit: de((f) => f.nuits) ? Math.round(marge / de((f) => f.nuits)) : 0,
    parHeure: minutes ? Math.round((resultat * 60) / minutes) : 0,
    tvaCollectee, tvaDeductible, tvaDue: tvaCollectee - tvaDeductible,
  };
}
export type Totaux = ReturnType<typeof sommer>;
