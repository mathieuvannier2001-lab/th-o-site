// Comptes de l'équipe : ce que Sud Signature facture, ce que chaque séjour coûte, ce qu'il reste.
// Tous les montants sont en centimes entiers. Rien n'est arrondi en route : un total se répartit au centime près
// (`repartir`), et la somme des séjours redonne toujours le total du logement (tests/gestion.spec.ts).
import { ajouter, lundiDe, nuits as compterNuits } from './calendrier';
import type { Bilan } from './bilan';

export type Plateforme = 'Airbnb' | 'Booking.com';
export type Qui = 'Prestataire' | 'Théo' | 'Kevin';
export const EQUIPE: Qui[] = ['Prestataire', 'Théo', 'Kevin'];

export type LogementGere = {
  id: string; nom: string;
  planning: [semaine: number, jour: number, nuits: number, plateforme: Plateforme][];
  /** Sept mois terminés, du plus ancien au plus récent (le premier ne sert qu'aux comparaisons). */
  bilans: Bilan[];
  /** Ce qui est facturé au propriétaire : part des revenus, et prix d'un ménage linge compris. */
  tarifs: { commission: number; menage: number };
  /** Ce que coûte un ménage (prestataire, linge, route) et un accueil (produits offerts). */
  couts: { prestataire: number; linge: number; accueil: number; route: number };
  dureeMenage: number; prixNuit: number; achats: string[];
  proprietaire: { nom: string; email: string; acces: string };
};
export type Commun = { libelle: string; fournisseur: string; compte: string; compteLib: string; ttc: number; tva: boolean };
export type Accord = { id: string; logement: string; objet: string; montant: number };
export type Base = {
  marque: { nature: string; prefixe: string; mention: string };
  logements: LogementGere[]; communs: Commun[]; accords: Accord[];
};

export type Depense = { id: string; logement: string; date: string; libelle: string; ttc: number; tva: boolean; refacturee: boolean; ticket?: string };
export type Temps = { id: string; logement: string; date: string; quoi: 'accueil' | 'entretien'; minutes: number; qui: Qui };
export type Etat = {
  tva: boolean;
  menages: Record<string, { qui: Qui; minutes: number }>;
  montants: Record<string, number>;
  depenses: Depense[]; temps: Temps[];
  /** Mois relus et montrés au propriétaire : « logement|AAAA-MM ». */
  valides: string[];
};

export type Sejour = {
  id: string; logement: string; arrivee: string; depart: string; nuits: number; plateforme: Plateforme;
  montant: number | null; qui: Qui | null; minutes: number;
  commission: number; menage: number; cout: number; marge: number;
};
/** Ce qui n'appartient à aucun séjour : grand ménage, achat gardé à notre charge. */
export type Autre = { libelle: string; date: string; ca: number; cout: number; marge: number };
export type Piece = {
  date: string; logement: string | null; fournisseur: string; libelle: string; type: string; compte: string; compteLib: string;
  ttc: number; ht: number; tva: number; refacturee: boolean; ticket?: string;
};
type Montant = { ttc: number; ht: number };
export type Feuille = {
  logement: string; mois: string; enCours: boolean; valide: boolean; complet: boolean;
  sejours: Sejour[]; autres: Autre[]; pieces: Piece[];
  nuits: number; menages: number;
  facture: { commission: Montant; menage: Montant; avances: number; tva: number; ttc: number };
  minutes: { menage: number; accueil: number; entretien: number; equipe: number };
  revenus: number; ca: number; couts: number; marge: number;
};

const TVA = 0.2;
const DUREE_ACCUEIL = 30;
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

/** Séjours d'un mois terminé, étalés sur le mois, dont les nuits et les montants redonnent exactement le bilan. */
function sejoursPasses(l: LogementGere, mois: string, b: Bilan): Sejour[] {
  const jours = Number(finDeMois(mois).slice(8));
  const rangs = Array.from({ length: b.sejours }, (_, i) => i);
  const durees = repartir(b.nuits - b.sejours, rangs.map((i) => [3, 1, 2, 4, 2][i % 5])).map((n) => n + 1);
  const pauses = repartir(Math.max(0, jours - 1 - b.nuits), rangs.map(() => 1));
  const aBooking = Math.max(1, Math.round((b.sejours * b.revenus[1]) / (b.revenus[0] + b.revenus[1])));
  const booking = new Set(Array.from({ length: aBooking }, (_, i) => Math.floor(((i + 0.5) * b.sejours) / aBooking)));
  const montants = rangs.map(() => 0);
  (['Airbnb', 'Booking.com'] as const).forEach((p, k) => {
    const siens = rangs.filter((i) => booking.has(i) === (p === 'Booking.com'));
    repartir(b.revenus[k] * 100, siens.map((i) => durees[i] * [100, 107, 96, 112, 103][i % 5])).forEach((m, j) => (montants[siens[j]] = m));
  });
  const minutes = repartir(b.temps[0], Array.from({ length: b.menages[0] + b.menages[1] }, () => 1));
  let jour = `${mois}-01`;
  return rangs.map((i) => {
    const arrivee = ajouter(jour, pauses[i]);
    const depart = (jour = ajouter(arrivee, durees[i]));
    const qui: Qui = i % 4 === 3 ? (i % 8 === 3 ? 'Kevin' : 'Théo') : 'Prestataire';
    return {
      id: `${l.id}|${arrivee}`, logement: l.id, arrivee, depart, nuits: durees[i], plateforme: booking.has(i) ? 'Booking.com' : 'Airbnb',
      montant: montants[i], qui, minutes: minutes[i], commission: 0, menage: 0, cout: 0, marge: 0,
    };
  });
}

/** Séjours lus dans les calendriers, du plus ancien au plus récent. */
export function planning(l: LogementGere, aujourdhui: string): Sejour[] {
  const lundi = lundiDe(aujourdhui);
  return l.planning.map(([semaine, jour, n, plateforme]) => {
    const arrivee = ajouter(lundi, semaine * 7 + jour);
    return {
      id: `${l.id}|${arrivee}`, logement: l.id, arrivee, depart: ajouter(arrivee, n), nuits: n, plateforme,
      montant: null, qui: null, minutes: 0, commission: 0, menage: 0, cout: 0, marge: 0,
    };
  }).sort((a, b) => (a.arrivee < b.arrivee ? -1 : 1));
}
const termines = (l: LogementGere, aujourdhui: string) =>
  planning(l, aujourdhui).filter((s) => s.depart.slice(0, 7) === aujourdhui.slice(0, 7) && s.depart <= aujourdhui);

/** Point de départ de l'exemple : le dernier départ de chaque logement reste à confirmer, un mois reste à valider. */
export function etatInitial(base: Base, aujourdhui: string): Etat {
  const etat: Etat = { tva: false, menages: {}, montants: {}, depenses: [], temps: [], valides: [] };
  const mois = aujourdhui.slice(0, 7);
  base.logements.forEach((l, k) => {
    termines(l, aujourdhui).slice(0, -1).forEach((s, i) => {
      etat.menages[s.id] = { qui: i % 2 ? 'Théo' : 'Prestataire', minutes: l.dureeMenage };
      etat.montants[s.id] = Math.round((s.nuits * l.prixNuit * [100, 104, 97][i % 3]) / 100);
    });
    for (let n = 6; n >= 1; n--) if (n > 1 || k === 0) etat.valides.push(cleMois(l.id, moisVoisin(mois, -n)));
  });
  return etat;
}

export function monterComptes(base: Base, etat: Etat, aujourdhui: string) {
  const courant = aujourdhui.slice(0, 7);
  const mois = Array.from({ length: 7 }, (_, i) => moisVoisin(courant, i - 6));
  const feuilles = new Map<string, Feuille>();

  for (const l of base.logements) mois.forEach((m, i) => {
    const enCours = i === 6;
    const bilan = enCours ? null : l.bilans[i + 1];
    const sejours = bilan
      ? sejoursPasses(l, m, bilan).map((s) => ({ ...s, montant: etat.montants[s.id] ?? s.montant }))
      : termines(l, aujourdhui).map((s) => ({ ...s, montant: etat.montants[s.id] ?? null, qui: etat.menages[s.id]?.qui ?? null, minutes: etat.menages[s.id]?.minutes ?? 0 }));
    const minutesGrand = bilan ? somme(repartir(bilan.temps[0], Array(bilan.menages[0] + bilan.menages[1]).fill(1)).slice(bilan.menages[0])) : 0;
    const grands: { qui: Qui }[] = Array.from({ length: bilan?.menages[1] ?? 0 }, () => ({ qui: 'Prestataire' }));

    // Une ligne par ménage : ceux des séjours d'abord, les grands ménages ensuite.
    const faits = [...sejours.map((s) => s.qui), ...grands.map((g) => g.qui)];
    const un = (test: (q: Qui, i: number) => boolean) => faits.map((q, j) => (q && test(q, j) ? 1 : 0));
    const [tous, payes, accueils] = [un(() => true), un((q) => q === 'Prestataire'), un((_, j) => j < sejours.length)];
    const menages = somme(tous);

    const fin = finDeMois(m) < aujourdhui ? finDeMois(m) : aujourdhui;
    const pieces: Piece[] = [];
    const cout = faits.map(() => 0);
    const facturer = (type: string, fournisseur: string, compte: string, compteLib: string, prix: number, soumis: boolean, lignes: number[]) => {
      const ttc = prix * somme(lignes);
      if (!ttc) return;
      const ht = horsTaxe(ttc, etat.tva && soumis);
      repartir(ht, lignes).forEach((n, j) => (cout[j] += n));
      pieces.push({ date: fin, logement: l.id, fournisseur, libelle: `${type}, ${somme(lignes)} × ${(prix / 100).toFixed(2).replace('.', ',')} €`, type, compte, compteLib, ttc, ht, tva: ttc - ht, refacturee: false });
    };
    facturer('Prestataire de ménage', 'Prestataire de ménage', '611000', 'Sous-traitance générale', l.couts.prestataire, false, payes);
    facturer('Blanchisserie', 'Blanchisserie', '611000', 'Sous-traitance générale', l.couts.linge, true, tous);
    facturer('Produits d’accueil', 'Fournisseur de produits', '606300', 'Fournitures d’entretien et de petit équipement', l.couts.accueil, true, accueils);
    facturer('Déplacements', 'Associés, frais de route', '625100', 'Voyages et déplacements', l.couts.route, false, tous);

    // Achats : avancés pour le propriétaire (refacturés au même prix, sans effet sur la marge) ou à notre charge.
    const autres: Autre[] = [];
    if (bilan?.depenses[2]) {
      const ttc = bilan.depenses[2] * 100;
      pieces.push({ date: `${m}-15`, logement: l.id, fournisseur: 'Magasin', libelle: l.achats[i % l.achats.length], type: 'Achat avancé', compte: '467000', compteLib: 'Autres comptes débiteurs ou créditeurs', ttc, ht: ttc, tva: 0, refacturee: true });
    }
    for (const d of etat.depenses.filter((d) => d.logement === l.id && d.date.startsWith(m))) {
      const ht = d.refacturee ? d.ttc : horsTaxe(d.ttc, etat.tva && d.tva);
      pieces.push({
        date: d.date, logement: l.id, fournisseur: 'Magasin', libelle: d.libelle, type: d.refacturee ? 'Achat avancé' : 'Achat à notre charge',
        compte: d.refacturee ? '467000' : '606300', compteLib: d.refacturee ? 'Autres comptes débiteurs ou créditeurs' : 'Fournitures d’entretien et de petit équipement',
        ttc: d.ttc, ht, tva: d.ttc - ht, refacturee: d.refacturee, ticket: d.ticket,
      });
      if (!d.refacturee) autres.push({ libelle: d.libelle, date: d.date, ca: 0, cout: ht, marge: -ht });
    }

    const revenus = somme(sejours.map((s) => s.montant ?? 0));
    const commissionTtc = Math.round(revenus * l.tarifs.commission);
    const commission = { ttc: commissionTtc, ht: horsTaxe(commissionTtc, etat.tva) };
    const menageTtc = menages * l.tarifs.menage;
    const menage = { ttc: menageTtc, ht: horsTaxe(menageTtc, etat.tva) };
    const avances = somme(pieces.filter((p) => p.refacturee).map((p) => p.ttc));
    const partsCommission = repartir(commission.ht, sejours.map((s) => s.montant ?? 0));
    const partsMenage = repartir(menage.ht, tous);
    sejours.forEach((s, j) => Object.assign(s, { commission: partsCommission[j], menage: partsMenage[j], cout: cout[j], marge: partsCommission[j] + partsMenage[j] - cout[j] }));
    grands.forEach((_, g) => {
      const j = sejours.length + g;
      autres.push({ libelle: 'Grand ménage', date: `${m}-20`, ca: partsMenage[j], cout: cout[j], marge: partsMenage[j] - cout[j] });
    });

    const notes = etat.temps.filter((t) => t.logement === l.id && t.date.startsWith(m));
    const note = (quoi: Temps['quoi']) => somme(notes.filter((t) => t.quoi === quoi).map((t) => t.minutes));
    const accueil = (bilan ? bilan.temps[1] : DUREE_ACCUEIL * somme(accueils)) + note('accueil');
    const entretien = (bilan?.temps[2] ?? 0) + note('entretien');
    const parNous = somme(sejours.filter((s) => s.qui && s.qui !== 'Prestataire').map((s) => s.minutes));
    const parAutres = somme(notes.filter((t) => t.qui === 'Prestataire').map((t) => t.minutes));

    const ca = commission.ht + menage.ht;
    const couts = somme(cout) + somme(autres.filter((a) => !a.ca).map((a) => a.cout));
    feuilles.set(cleMois(l.id, m), {
      logement: l.id, mois: m, enCours, valide: etat.valides.includes(cleMois(l.id, m)), complet: sejours.every((s) => s.montant !== null && s.qui),
      sejours, autres, pieces, nuits: somme(sejours.map((s) => s.nuits)), menages,
      facture: { commission, menage, avances, tva: commission.ttc - commission.ht + menage.ttc - menage.ht, ttc: commission.ttc + menage.ttc + avances },
      minutes: { menage: somme(sejours.map((s) => s.minutes)) + minutesGrand, accueil, entretien, equipe: accueil + entretien - parAutres + parNous },
      revenus, ca, couts, marge: ca - couts,
    });
  });

  const communs: Piece[] = base.communs.map((c) => {
    const ht = horsTaxe(c.ttc, etat.tva && c.tva);
    return { date: '', logement: null, fournisseur: c.fournisseur, libelle: c.libelle, type: c.libelle, compte: c.compte, compteLib: c.compteLib, ttc: c.ttc, ht, tva: c.ttc - ht, refacturee: false };
  });

  return {
    base, etat, mois, aujourdhui,
    feuille: (logement: string, m: string) => feuilles.get(cleMois(logement, m))!,
    feuilles: (ms: string[]) => ms.flatMap((m) => base.logements.map((l) => feuilles.get(cleMois(l.id, m))!)),
    communsDe: (m: string): Piece[] => communs.map((p) => ({ ...p, date: `${m}-01` })),
    nom: (logement: string) => base.logements.find((l) => l.id === logement)!.nom,
    /** Départs passés dont le ménage n'est pas encore noté. */
    aConfirmer: () => base.logements.flatMap((l) => feuilles.get(cleMois(l.id, courant))!.sejours.filter((s) => !s.qui)).sort((a, b) => (a.depart < b.depart ? -1 : 1)),
    /** Mois terminés que le propriétaire ne voit pas encore. */
    aValider: () => mois.slice(0, 6).flatMap((m) => base.logements.map((l) => feuilles.get(cleMois(l.id, m))!)).filter((f) => !f.valide),
    /** Arrivées et départs des n prochains jours. */
    prochains: (n: number) => base.logements.flatMap((l) => planning(l, aujourdhui).flatMap((s) => [
      { jour: s.arrivee, sens: 'Arrivée' as const, sejour: s }, { jour: s.depart, sens: 'Départ' as const, sejour: s },
    ])).filter((e) => e.jour > aujourdhui && compterNuits(aujourdhui, e.jour) <= n).sort((a, b) => (a.jour === b.jour ? (a.sens < b.sens ? 1 : -1) : a.jour < b.jour ? -1 : 1)),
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
