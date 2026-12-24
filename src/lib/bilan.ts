// Bilan mensuel d'un logement : ce que montre le tableau de bord du propriétaire, et comment on l'écrit.
import type { Feuille } from './gestion';

export type Mesure = 'revenus' | 'depenses' | 'menages' | 'temps';
/** Chaque mesure est la somme de ses parts : euros, nombre de ménages ou minutes. */
export type Bilan = { nuits: number; sejours: number } & Record<Mesure, number[]>;

export const total = (parts: number[]) => parts.reduce((somme, n) => somme + n, 0);
export const reste = (b: Bilan) => total(b.revenus) - total(b.depenses);

const entier = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const demi = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
export const euros = (n: number) => `${entier.format(n)}\u00a0€`;
export const duree = (minutes: number) => {
  const [h, m] = [Math.floor(minutes / 60), Math.round(minutes % 60)];
  if (!h) return `${m}\u00a0min`;
  return m ? `${h}\u00a0h\u00a0${String(m).padStart(2, '0')}` : `${h}\u00a0h`;
};

/** En toutes lettres, avec l'unité. */
export const dire: Record<Mesure, (n: number) => string> = { revenus: euros, depenses: euros, menages: (n) => entier.format(n), temps: duree };
/** Sous une arche : le nombre seul, l'unité est dans la légende. */
export const direCourt = (mesure: Mesure, n: number) => (mesure === 'temps' ? demi.format(n / 60) : entier.format(n));

/** « 170 € de plus qu'en octobre » : comparaison simple avec le mois d'avant. */
export const comparer = (mesure: Mesure, n: number, avant: number, moisAvant: string) =>
  n === avant ? `Comme en ${moisAvant}` : `${dire[mesure](Math.abs(n - avant))} de ${n > avant ? 'plus' : 'moins'} qu’en ${moisAvant}`;

/** Un mois validé, tel que le lit son propriétaire. Les montants, tenus au centime, passent en euros. */
export const bilanDe = (f: Feuille): Bilan => {
  const verse = (test: (p: string) => boolean) => f.sejours.filter((s) => test(s.plateforme)).reduce((n, s) => n + (s.montant ?? 0), 0) / 100;
  const autres = verse((p) => p === 'Autre');
  return {
    nuits: f.nuits, sejours: f.sejours.length,
    revenus: [verse((p) => p === 'Airbnb'), verse((p) => p === 'Booking.com'), ...(autres ? [autres] : [])],
    depenses: [f.facture.commission.ttc / 100, f.facture.menage.ttc / 100, f.facture.avances / 100],
    menages: [f.sejours.filter((s) => s.fait && !s.fait.aucun).length, f.hors.length],
    temps: [f.minutes.menage, f.minutes.accueil, f.minutes.entretien],
  };
};
