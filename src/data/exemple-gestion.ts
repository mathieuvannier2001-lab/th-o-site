// DONNÉES FICTIVES de l'espace de gestion (maquette privée seulement, voir src/lib/mode.ts).
// Les revenus, ménages et temps sont ceux de l'espace propriétaire d'exemple (./exemple.ts) : les deux espaces disent
// la même chose. S'y ajoute ce que seuls Théo et Kevin voient : leurs coûts, donc leurs marges.
// Aucun prix n'est réel : tarifs, coûts et abonnements sont à remplacer par les vrais.
import { exemples, prenomExemple } from './exemple';
import type { Base } from '../lib/gestion';

const propres: Record<string, Pick<Base['logements'][number], 'tarifs' | 'couts' | 'dureeMenage' | 'prixNuit' | 'achats' | 'proprietaire'>> = {
  'appartement-travertin': {
    tarifs: { commission: 0.2, menage: 5000 },
    couts: { prestataire: 2800, linge: 750, accueil: 320, route: 600 },
    dureeMenage: 90, prixNuit: 7340, achats: ['Ampoules et piles', 'Joint de douche', 'Verres remplacés', 'Rallonge et multiprise'],
    proprietaire: { nom: prenomExemple, email: 'camille@example.com', acces: 'Vu il y a deux jours' },
  },
  'studio-atelier': {
    tarifs: { commission: 0.2, menage: 3500 },
    couts: { prestataire: 2200, linge: 590, accueil: 260, route: 600 },
    dureeMenage: 60, prixNuit: 5480, achats: ['Capsules et filtres', 'Tringle de rideau', 'Cintres et porte-manteau'],
    proprietaire: { nom: prenomExemple, email: 'camille@example.com', acces: 'Vu il y a deux jours' },
  },
};

/** `logements` vient de ./logements.ts : seuls l'identifiant et le nom servent ici. */
export const baseGestion = (logements: { slug: string; nom: string }[]): Base => ({
  marque: { nature: 'Exemple fictif', prefixe: 'EXEMPLE-', mention: 'Exemple fictif, sans valeur comptable' },
  logements: logements.map((l) => ({
    id: l.slug, nom: l.nom, planning: exemples[l.slug].planning, bilans: exemples[l.slug].bilans, ...propres[l.slug],
  })),
  communs: [
    { libelle: 'Expert-comptable', fournisseur: 'Cabinet comptable', compte: '622600', compteLib: 'Honoraires', ttc: 8400, tva: true },
    { libelle: 'Assurance responsabilité civile professionnelle', fournisseur: 'Assureur', compte: '616000', compteLib: 'Primes d’assurance', ttc: 3850, tva: false },
    { libelle: 'Téléphone et internet', fournisseur: 'Opérateur', compte: '626000', compteLib: 'Frais postaux et de télécommunications', ttc: 1999, tva: true },
    { libelle: 'Compte bancaire professionnel', fournisseur: 'Banque', compte: '627000', compteLib: 'Services bancaires', ttc: 990, tva: false },
  ],
  accords: exemples['appartement-travertin'].accord
    ? [{ id: 'a1', logement: 'appartement-travertin', objet: exemples['appartement-travertin'].accord.titre, montant: 2900 }]
    : [],
});
