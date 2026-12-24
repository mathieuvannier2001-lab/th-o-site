// DONNÉES FICTIVES de l'espace de gestion (maquette privée seulement, voir src/lib/mode.ts).
// Les revenus, ménages et temps sont ceux de l'espace propriétaire d'exemple (./exemple.ts) : les deux espaces disent
// la même chose. S'y ajoute ce que seuls Théo et Kevin voient : leurs coûts, donc leurs marges.
// Aucun prix n'est réel : tarifs, coûts et abonnements sont à remplacer par les vrais.
import { exemples, prenomExemple } from './exemple';
import type { Bilan } from '../lib/bilan';
import type { Vue } from '../scripts/gestion/source';
import { ajouter, lundiDe } from '../lib/calendrier';
import { cleMois, etatVide, finDeMois, moisVoisin, repartir, type Base, type Etat } from '../lib/gestion';

const propres: Record<string, { tarif: Omit<Etat['logements'][string]['tarifs'][number], 'depuis'>; duree: number; prixNuit: number; achats: string[]; consignes: string }> = {
  'appartement-travertin': {
    tarif: { commission: 2000, menage: 5000, prestataire: 2800, linge: 750, accueil: 320, route: 600 },
    duree: 90, prixNuit: 7340, achats: ['Ampoules et piles', 'Joint de douche', 'Verres remplacés', 'Rallonge et multiprise'],
    consignes: 'Préparer le canapé-lit dès trois voyageurs. Relever les stores avant de partir.',
  },
  'studio-atelier': {
    tarif: { commission: 2000, menage: 3500, prestataire: 2200, linge: 590, accueil: 260, route: 600 },
    duree: 60, prixNuit: 5480, achats: ['Capsules et filtres', 'Tringle de rideau', 'Cintres et porte-manteau'],
    consignes: 'Remettre quatre capsules de café et deux bouteilles d’eau.',
  },
};

/** `logements` vient de ./logements.ts : seuls l'identifiant et le nom servent ici. */
export const baseGestion = (logements: { slug: string; nom: string }[]): Base => ({
  marque: { nature: 'Exemple fictif', prefixe: 'EXEMPLE-', mention: 'Exemple fictif, sans valeur comptable', facture: 'Facture' },
  logements: logements.map((l) => ({ id: l.slug, nom: l.nom, arrivee: '16 h', depart: '11 h' })),
});

/** Séjours d'un mois terminé, étalés sur le mois, dont les nuits, les montants et les minutes redonnent exactement le bilan. */
function remplir(etat: Etat, id: string, mois: string, b: Bilan, achat: string) {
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
  for (const i of rangs) {
    const arrivee = ajouter(jour, pauses[i]);
    jour = ajouter(arrivee, durees[i]);
    const cle = `${id}|${arrivee}|passe`;
    etat.sejours[cle] = { logement: id, arrivee, depart: jour, plateforme: booking.has(i) ? 'Booking.com' : 'Airbnb' };
    etat.menages[cle] = { qui: [i % 4 === 3 ? (i % 8 === 3 ? 'kevin' : 'theo') : 'prestataire'], minutes: minutes[i] };
    etat.montants[cle] = montants[i];
  }
  for (let g = 0; g < b.menages[1]; g++) etat.hors[`${id}|${mois}|${g}`] = { logement: id, date: `${mois}-20`, libelle: 'Grand ménage', facture: true, qui: ['prestataire'], minutes: minutes[b.menages[0] + g] };
  if (b.depenses[2]) etat.depenses[`${id}|${mois}`] = { logement: id, date: `${mois}-15`, libelle: achat, ttc: b.depenses[2] * 100, tva: true, refacturee: true };
  if (b.temps[2]) etat.temps[`${id}|${mois}`] = { logement: id, date: `${mois}-15`, quoi: 'entretien', detail: achat, minutes: b.temps[2], qui: 'theo' };
}

/** Point de départ de l'exemple : le dernier départ de chaque logement reste à confirmer, un mois reste à valider. */
export function etatExemple(aujourdhui: string): Etat {
  const courant = aujourdhui.slice(0, 7);
  const lundi = lundiDe(aujourdhui);
  const etat = etatVide(moisVoisin(courant, -6));
  etat.equipe = { theo: { nom: 'Théo', role: 'associe', taux: [] }, kevin: { nom: 'Kevin', role: 'associe', taux: [] }, prestataire: { nom: 'Prestataire', role: 'menage', taux: [] } };
  etat.communs = {
    comptable: { libelle: 'Expert-comptable', fournisseur: 'Cabinet comptable', compte: '622600', compteLib: 'Honoraires', ttc: 8400, tva: true },
    assurance: { libelle: 'Assurance responsabilité civile professionnelle', fournisseur: 'Assureur', compte: '616000', compteLib: 'Primes d’assurance', ttc: 3850, tva: false },
    telephone: { libelle: 'Téléphone et internet', fournisseur: 'Opérateur', compte: '626000', compteLib: 'Frais postaux et de télécommunications', ttc: 1999, tva: true },
    banque: { libelle: 'Compte bancaire professionnel', fournisseur: 'Banque', compte: '627000', compteLib: 'Services bancaires', ttc: 990, tva: false },
  };
  etat.proprietaires = { camille: { nom: prenomExemple, email: 'camille@example.com', telephone: '', logements: Object.keys(exemples) } };
  Object.entries(exemples).forEach(([id, { planning, bilans, accord }], k) => {
    const { tarif, duree, prixNuit, achats, consignes } = propres[id];
    etat.logements[id] = { dureeMenage: duree, dureeAccueil: 30, consignes, tarifs: [{ depuis: etat.debut, ...tarif }] };
    for (let n = 6; n >= 1; n--) {
      const m = moisVoisin(courant, -n);
      remplir(etat, id, m, bilans[7 - n], achats[(6 - n) % achats.length]);
      if (n > 1 || k === 0) etat.valides[cleMois(id, m)] = {};
    }
    const venus = planning.map(([semaine, jour, n, plateforme]) => ({ arrivee: ajouter(lundi, semaine * 7 + jour), nuits: n, plateforme }))
      .map((s) => ({ ...s, depart: ajouter(s.arrivee, s.nuits), cle: `${id}|${s.arrivee}` })).filter((s) => s.depart.slice(0, 7) >= courant).sort((a, b) => (a.arrivee < b.arrivee ? -1 : 1));
    for (const s of venus) etat.sejours[s.cle] = { logement: id, arrivee: s.arrivee, depart: s.depart, plateforme: s.plateforme };
    venus.filter((s) => s.depart <= aujourdhui && s.depart.startsWith(courant)).slice(0, -1).forEach((s, i) => {
      etat.menages[s.cle] = { qui: [i % 2 ? 'theo' : 'prestataire'], minutes: duree };
      etat.montants[s.cle] = Math.round((s.nuits * prixNuit * [100, 104, 97][i % 3]) / 100);
    });
    if (accord) etat.accords[`${id}|a1`] = { logement: id, objet: accord.titre, montant: 2900 };
  });
  etat.taches = { filtres: { logement: 'appartement-travertin', texte: 'Racheter des ampoules pour la salle d’eau' } };
  return etat;
}

/** L'exemple tel que Théo le trouverait en se connectant. */
export const departExemple = (base: Base, aujourdhui: string): Vue => ({
  role: 'equipe', qui: 'theo', nom: 'Théo', aujourdhui, base, etat: etatExemple(aujourdhui),
  acces: [{ cle: 'proprietaire-camille', role: 'proprietaire', qui: 'camille', nom: prenomExemple, vuLe: `${aujourdhui}T07:30:00Z`, lienJusquau: null }],
});
