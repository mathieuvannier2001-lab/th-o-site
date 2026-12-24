// Fichiers pour la comptabilité : des tableaux CSV qui s'ouvrent dans Excel, Numbers ou LibreOffice en français
// (point-virgule, virgule décimale, accents), et les écritures dans l'ordre des colonnes du FEC.
import { finDeMois, sommer, type Comptes, type Feuille, type Menage, type Piece } from './gestion';

/** Un nombre est un montant en centimes ; tout le reste (nuits, minutes, dates) s'écrit en texte. */
export type Ligne = Record<string, string | number>;

const cellule = (v: string | number) => {
  if (typeof v === 'number') return (v / 100).toFixed(2).replace('.', ',');
  // Un libellé qui commence comme une formule reste du texte dans le tableur.
  const t = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[;"\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
};
export const enCsv = (lignes: Ligne[]) => {
  const colonnes = Object.keys(lignes[0] ?? {});
  return `\ufeff${[colonnes, ...lignes.map((l) => colonnes.map((c) => l[c]))].map((l) => l.map(cellule).join(';')).join('\r\n')}\r\n`;
};

const jour = (d: string) => d.split('-').reverse().join('/');
const heures = (minutes: number) => (minutes / 60).toFixed(2).replace('.', ',');
/** Numéro de facture : le mois, puis le rang du logement. */
export const numeroFacture = (c: Comptes, f: Feuille) =>
  `${c.base.marque.prefixe}${f.mois.replace('-', '')}-${String(c.base.logements.findIndex((l) => l.id === f.logement) + 1).padStart(2, '0')}`;
export const dateFacture = (c: Comptes, f: Feuille) => (finDeMois(f.mois) < c.aujourdhui ? finDeMois(f.mois) : c.aujourdhui);
const proprietaire = (c: Comptes, logement: string) => c.proprietaires(logement).map((p) => p.nom).join(' et ') || 'Propriétaire à compléter';
const pieces = (c: Comptes, m: string): Piece[] => [...c.communsDe(m), ...c.feuilles([m]).flatMap((f) => f.pieces)].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

export const journalVentes = (c: Comptes, mois: string[]): Ligne[] => c.feuilles(mois).map((f) => ({
  Date: jour(dateFacture(c, f)), Facture: numeroFacture(c, f), Client: proprietaire(c, f.logement), Logement: c.nom(f.logement),
  'Revenus de location': f.revenus, 'Commission HT': f.facture.commission.ht, 'Ménage et linge HT': f.facture.menage.ht, TVA: f.facture.tva,
  'Achats avancés': f.facture.avances, 'Total TTC': f.facture.ttc, Nature: c.base.marque.nature,
}));

export const journalAchats = (c: Comptes, mois: string[]): Ligne[] => mois.flatMap((m) => pieces(c, m).map((p) => ({
  Date: jour(p.date), Fournisseur: p.fournisseur, Libellé: p.libelle, Logement: p.logement ? c.nom(p.logement) : 'Frais communs', Compte: p.compte,
  'Total HT': p.ht, TVA: p.tva, 'Total TTC': p.ttc, 'Refacturé au propriétaire': p.refacturee ? 'oui' : 'non', Justificatif: p.ticket ?? '', Nature: c.base.marque.nature,
})));

export const suiviTemps = (c: Comptes, mois: string[]): Ligne[] => c.feuilles(mois).flatMap((f) => {
  const ligne = (date: string, quoi: string, qui: string, minutes: number, du: string | number = ''): Ligne => ({ Date: jour(date), Logement: c.nom(f.logement), Travail: quoi, 'Fait par': qui, Minutes: String(minutes), Heures: heures(minutes), 'À payer': du, Nature: c.base.marque.nature });
  const menage = (fait: Menage, date: string, quoi: string) => {
    const prix = c.prixDe(fait, f.logement, f.mois);
    return fait.qui.map((q) => { const p = prix.find((x) => x.qui === q); return ligne(date, quoi, c.nomDe(q), fait.minutes, p ? (p.ttc ?? 'à régler') : ''); });
  };
  const auto = f.minutes.accueil - Object.values(c.etat.temps).filter((t) => t.logement === f.logement && t.date.startsWith(f.mois) && t.quoi === 'accueil').reduce((n, t) => n + t.minutes, 0);
  return [
    ...f.sejours.filter((s) => s.fait && !s.fait.aucun).flatMap((s) => menage(s.fait!, s.depart, 'Ménage et linge')),
    ...f.hors.flatMap((h) => menage(h, h.date, h.libelle)),
    ...Object.values(c.etat.temps).filter((t) => t.logement === f.logement && t.date.startsWith(f.mois)).map((t) => ligne(t.date, t.detail || (t.quoi === 'accueil' ? 'Accueil et messages' : 'Entretien'), c.nomDe(t.qui), t.minutes)),
    ...(auto ? [ligne(dateFacture(c, f), 'Accueil et messages, total du mois', 'Équipe', auto)] : []),
  ];
});

export const syntheseMarges = (c: Comptes, mois: string[]): Ligne[] => mois.flatMap((m) => {
  const ligne = (qui: string, t: ReturnType<typeof sommer>): Ligne => ({
    Mois: m, Logement: qui, Séjours: String(t.sejours), Nuits: String(t.nuits), Ménages: String(t.menages), 'Commission HT': t.commission, 'Ménage et linge HT': t.menage,
    'Chiffre d’affaires HT': t.ca, 'Coûts directs HT': t.couts, Marge: t.marge, 'Taux de marge (%)': (t.taux * 100).toFixed(2).replace('.', ','),
    'Frais communs HT': t.communs, Résultat: t.resultat, 'Heures de l’équipe': heures(t.minutes), Nature: c.base.marque.nature,
  });
  return [...c.base.logements.map((l) => ligne(l.nom, sommer(c, [m], l.id))), ligne('Ensemble', sommer(c, [m]))];
});

export const COLONNES_FEC = ['JournalCode', 'JournalLib', 'EcritureNum', 'EcritureDate', 'CompteNum', 'CompteLib', 'CompAuxNum', 'CompAuxLib', 'PieceRef', 'PieceDate', 'EcritureLib', 'Debit', 'Credit', 'EcritureLet', 'DateLet', 'ValidDate', 'Montantdevise', 'Idevise'] as const;
export type Ecriture = Record<Exclude<(typeof COLONNES_FEC)[number], 'Debit' | 'Credit'>, string> & { Debit: number; Credit: number };

/** Écritures d'un mois, en partie double. Comptes proposés d'après le plan comptable général, à valider par le comptable. */
export function ecritures(c: Comptes, m: string): Ecriture[] {
  const lignes: Ecriture[] = [];
  let n = 0;
  const passer = (journal: [string, string], date: string, ref: string, libelle: string, mouvements: [compte: string, nom: string, debit: number, credit: number, aux?: [string, string]][]) => {
    n++;
    const d = date.replaceAll('-', '');
    for (const [CompteNum, CompteLib, Debit, Credit, aux] of mouvements) if (Debit || Credit) lignes.push({
      JournalCode: journal[0], JournalLib: journal[1], EcritureNum: `${m.replace('-', '')}${String(n).padStart(3, '0')}`, EcritureDate: d, CompteNum, CompteLib,
      CompAuxNum: aux?.[0] ?? '', CompAuxLib: aux?.[1] ?? '', PieceRef: ref, PieceDate: d, EcritureLib: `${c.base.marque.nature}, ${libelle}`, Debit, Credit,
      EcritureLet: '', DateLet: '', ValidDate: '', Montantdevise: '', Idevise: '',
    });
  };
  pieces(c, m).forEach((p, i) => {
    const ref = `${c.base.marque.prefixe}A${m.replace('-', '')}-${String(i + 1).padStart(2, '0')}`;
    const tiers: [string, string, number, number] = p.compte === '625100' ? ['455000', 'Associés, comptes courants', 0, p.ttc] : ['401000', 'Fournisseurs', 0, p.ttc];
    passer(['AC', 'Achats'], p.date, ref, p.libelle, [[p.compte, p.compteLib, p.ht, 0], ['445660', 'TVA déductible sur autres biens et services', p.tva, 0], tiers]);
  });
  for (const f of c.feuilles([m])) {
    const client: [string, string] = [f.logement.toUpperCase().slice(0, 12), `${proprietaire(c, f.logement)}, ${c.nom(f.logement)}`];
    if (f.facture.ttc) passer(['VE', 'Ventes'], dateFacture(c, f), numeroFacture(c, f), `Facture ${c.nom(f.logement)}`, [
      ['411000', 'Clients', f.facture.ttc, 0, client],
      ['706100', 'Commissions de gestion', 0, f.facture.commission.ht], ['706200', 'Ménage et linge', 0, f.facture.menage.ht],
      ['445710', 'TVA collectée', 0, f.facture.tva], ['467000', 'Autres comptes débiteurs ou créditeurs', 0, f.facture.avances],
    ]);
  }
  return lignes;
}

const annee = (c: Comptes, m: string) => c.mois.filter((x) => x.slice(0, 4) === m.slice(0, 4) && x <= m);
export const fichier = {
  ventes: (c: Comptes, m: string) => ({ nom: `${c.base.marque.prefixe}journal-des-ventes-${m}.csv`, texte: enCsv(journalVentes(c, [m])) }),
  achats: (c: Comptes, m: string) => ({ nom: `${c.base.marque.prefixe}journal-des-achats-${m}.csv`, texte: enCsv(journalAchats(c, [m])) }),
  ecritures: (c: Comptes, m: string) => ({ nom: `${c.base.marque.prefixe}ecritures-${m}.csv`, texte: enCsv(ecritures(c, m)) }),
  temps: (c: Comptes, m: string) => ({ nom: `${c.base.marque.prefixe}temps-passe-${m}.csv`, texte: enCsv(suiviTemps(c, [m])) }),
  marges: (c: Comptes, m: string) => ({ nom: `${c.base.marque.prefixe}marges-${m}.csv`, texte: enCsv(syntheseMarges(c, [m])) }),
  annee: (c: Comptes, m: string) => ({ nom: `${c.base.marque.prefixe}annee-${m.slice(0, 4)}.csv`, texte: enCsv(syntheseMarges(c, annee(c, m))) }),
};
export const moisDeLAnnee = annee;
export const dossierDuMois = (c: Comptes, m: string) => [fichier.ventes, fichier.achats, fichier.ecritures, fichier.temps, fichier.marges].map((f) => f(c, m));
