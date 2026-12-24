// DONNÉES FICTIVES, pour montrer à Théo le planning et l'espace propriétaire sur la maquette privée.
// À ne lire que si `lancement` est faux (src/lib/mode.ts) : le site public n'en contient rien
// (tests/espace-proprietaire.spec.ts et tests/exemple-planning.spec.ts le vérifient).
// Les dates sont relatives à la semaine en cours, pour que l'exemple ne vieillisse pas.
import type { NomIcone } from '../components/icones';

/** [semaine (0 = en cours), jour (0 = lundi), nuits, plateforme] : ce que disent les liens de calendrier, rien de plus. */
export type SejourExemple = [semaine: number, jour: number, nuits: number, plateforme: 'Airbnb' | 'Booking.com'];
/** [semaine, jour] : toujours une semaine passée pour ce qui est fait. */
export type LigneCarnet = { quand: [number, number]; icone: NomIcone; titre: string; detail: string };
export type EspaceExemple = {
  planning: SejourExemple[];
  /** Les trois mois écoulés, du plus ancien au plus récent : nuits, séjours, euros versés par chaque plateforme. */
  passe: [nuits: number, sejours: number, airbnb: number, booking: number][];
  carnet: LigneCarnet[];
  accord?: { titre: string; texte: string; fait: string };
};

export const prenomExemple = 'Camille';

export const exemples: Record<string, EspaceExemple> = {
  'appartement-travertin': {
    planning: [
      [-5, 4, 2, 'Airbnb'], [-4, 0, 3, 'Booking.com'], [-4, 4, 3, 'Airbnb'], [-3, 3, 4, 'Airbnb'],
      [-2, 1, 2, 'Booking.com'], [-2, 4, 3, 'Airbnb'], [-1, 1, 2, 'Airbnb'], [-1, 4, 2, 'Booking.com'],
      [0, 1, 2, 'Airbnb'], [0, 4, 2, 'Booking.com'], [1, 3, 3, 'Airbnb'], [2, 0, 4, 'Booking.com'],
      [2, 5, 2, 'Airbnb'], [3, 4, 3, 'Airbnb'], [4, 2, 5, 'Booking.com'], [5, 4, 2, 'Airbnb'],
      [6, 1, 3, 'Airbnb'], [7, 4, 3, 'Booking.com'], [9, 4, 7, 'Airbnb'], [12, 4, 3, 'Airbnb'], [15, 5, 7, 'Booking.com'],
    ],
    passe: [[22, 7, 1080, 560], [18, 6, 790, 500], [20, 7, 930, 530]],
    carnet: [
      { quand: [-1, 6], icone: 'menage', titre: 'Ménage et linge faits', detail: 'Logement vérifié après le départ, photos prises.' },
      { quand: [-1, 3], icone: 'menage', titre: 'Ménage et linge faits', detail: 'Lit refait pour quatre personnes, canapé-lit préparé.' },
      { quand: [-1, 3], icone: 'lampe', titre: 'Ampoule remplacée', detail: 'Miroir de la salle d’eau, par Kevin.' },
      { quand: [-2, 0], icone: 'message', titre: 'Point du mois avec Théo', detail: 'Prix des vacances relus ensemble.' },
      { quand: [-3, 2], icone: 'climatisation', titre: 'Filtres de la climatisation nettoyés', detail: 'Prochain passage dans six mois.' },
    ],
    accord: {
      titre: 'Remplacer la bouilloire',
      texte: 'Elle ne chauffe plus. Devis : 29 €, livrée avant la prochaine arrivée.',
      fait: 'Accord donné. Kevin s’en occupe avant la prochaine arrivée.',
    },
  },
  'studio-atelier': {
    planning: [
      [-5, 3, 3, 'Airbnb'], [-4, 1, 2, 'Airbnb'], [-4, 4, 2, 'Booking.com'], [-3, 0, 5, 'Airbnb'],
      [-2, 2, 2, 'Airbnb'], [-2, 5, 2, 'Booking.com'], [-1, 1, 3, 'Airbnb'], [-1, 5, 1, 'Airbnb'],
      [0, 3, 3, 'Airbnb'], [1, 1, 2, 'Booking.com'], [1, 4, 3, 'Airbnb'], [2, 2, 3, 'Airbnb'],
      [3, 0, 5, 'Airbnb'], [3, 5, 2, 'Booking.com'], [4, 4, 2, 'Airbnb'], [6, 0, 5, 'Airbnb'],
      [8, 4, 3, 'Booking.com'], [10, 3, 4, 'Airbnb'], [13, 4, 2, 'Airbnb'],
    ],
    passe: [[24, 9, 980, 340], [21, 8, 860, 300], [19, 8, 800, 230]],
    carnet: [
      { quand: [-1, 6], icone: 'menage', titre: 'Ménage et linge faits', detail: 'Serviettes changées, capsules de café remises.' },
      { quand: [-1, 4], icone: 'menage', titre: 'Ménage et linge faits', detail: 'Logement vérifié après le départ.' },
      { quand: [-2, 1], icone: 'cle', titre: 'Serrure contrôlée', detail: 'Double des clés testé, rien à signaler.' },
      { quand: [-3, 5], icone: 'photo', titre: 'Annonce mise à jour', detail: 'Nouvel ordre des photos sur Airbnb et Booking.com.' },
    ],
  },
};
