// Vrai espace de gestion : ce qui ne se règle pas depuis l'espace. Lu aussi par les fonctions Netlify, donc sans photo.
// Les noms suivent src/data/logements.ts (tests/espace-serveur.spec.ts le vérifie). Aucun prix ici : Théo les saisit lui-même.
import type { Base, Etat } from '../lib/gestion';
import { etatVide } from '../lib/gestion';

export const baseReelle: Base = {
  marque: { nature: 'Document de travail', prefixe: '', mention: 'Document de travail, à valider par votre comptable. Ne remplace pas une facture.', facture: 'Projet de facture' },
  logements: [
    { id: 'appartement-travertin', nom: 'Appartement Travertin', arrivee: '16 h', depart: '11 h' },
    { id: 'studio-atelier', nom: 'Studio Atelier', arrivee: '16 h', depart: '11 h' },
  ],
};

/** Espace neuf : les deux associés, une durée de ménage proposée, et rien d'autre. */
export const etatDepart = (aujourdhui: string): Etat => ({
  ...etatVide(aujourdhui.slice(0, 7)),
  equipe: { theo: { nom: 'Théo', role: 'associe', taux: [] }, kevin: { nom: 'Kevin', role: 'associe', taux: [] } },
  logements: {
    'appartement-travertin': { dureeMenage: 90, dureeAccueil: 0, consignes: '', tarifs: [] },
    'studio-atelier': { dureeMenage: 60, dureeAccueil: 0, consignes: '', tarifs: [] },
  },
});
