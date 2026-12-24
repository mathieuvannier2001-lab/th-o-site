// DONNÉES FICTIVES, pour montrer à Théo le planning et l'espace propriétaire sur la maquette privée.
// À ne lire que si `lancement` est faux (src/lib/mode.ts). Seule exception : le tableau de bord de la page Propriétaires,
// annoncé comme un exemple (tests/espace-proprietaire.spec.ts et tests/exemple-planning.spec.ts le vérifient).
// Les dates sont relatives à la semaine en cours, pour que l'exemple ne vieillisse pas.
import type { NomIcone } from '../components/icones';
import type { Bilan } from '../lib/bilan';

/** [semaine (0 = en cours), jour (0 = lundi), nuits, plateforme] : ce que disent les liens de calendrier, rien de plus. */
export type SejourExemple = [semaine: number, jour: number, nuits: number, plateforme: 'Airbnb' | 'Booking.com'];
/** [semaine, jour] : toujours une semaine passée pour ce qui est fait. */
export type LigneCarnet = { quand: [number, number]; icone: NomIcone; titre: string; detail: string };
export type EspaceExemple = {
  planning: SejourExemple[];
  /** Sept mois terminés, du plus ancien au plus récent : le premier ne sert qu'à comparer le suivant. */
  bilans: Bilan[];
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
    bilans: [
      { nuits: 24, sejours: 8, revenus: [1240, 610], depenses: [370, 400, 0], menages: [8, 0], temps: [720, 240, 0] },
      { nuits: 26, sejours: 8, revenus: [1390, 720], depenses: [422, 400, 45], menages: [8, 0], temps: [720, 240, 60] },
      { nuits: 27, sejours: 9, revenus: [1450, 790], depenses: [448, 500, 0], menages: [9, 1], temps: [900, 270, 30] },
      { nuits: 25, sejours: 8, revenus: [1280, 660], depenses: [388, 400, 62], menages: [8, 0], temps: [720, 240, 60] },
      { nuits: 22, sejours: 7, revenus: [1080, 560], depenses: [328, 350, 0], menages: [7, 0], temps: [630, 210, 0] },
      { nuits: 18, sejours: 6, revenus: [790, 500], depenses: [258, 350, 38], menages: [6, 1], temps: [630, 180, 60] },
      { nuits: 20, sejours: 7, revenus: [930, 530], depenses: [292, 350, 24], menages: [7, 0], temps: [630, 210, 60] },
    ],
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
    bilans: [
      { nuits: 23, sejours: 8, revenus: [900, 310], depenses: [242, 280, 0], menages: [8, 0], temps: [480, 240, 0] },
      { nuits: 25, sejours: 9, revenus: [1040, 360], depenses: [280, 315, 30], menages: [9, 0], temps: [540, 270, 30] },
      { nuits: 26, sejours: 10, revenus: [1120, 380], depenses: [300, 385, 0], menages: [10, 1], temps: [660, 300, 0] },
      { nuits: 25, sejours: 9, revenus: [1010, 350], depenses: [272, 315, 0], menages: [9, 0], temps: [540, 270, 30] },
      { nuits: 24, sejours: 9, revenus: [980, 340], depenses: [264, 315, 55], menages: [9, 0], temps: [540, 270, 60] },
      { nuits: 21, sejours: 8, revenus: [860, 300], depenses: [232, 315, 0], menages: [8, 1], temps: [540, 240, 0] },
      { nuits: 19, sejours: 8, revenus: [800, 230], depenses: [206, 280, 18], menages: [8, 0], temps: [480, 240, 30] },
    ],
    carnet: [
      { quand: [-1, 6], icone: 'menage', titre: 'Ménage et linge faits', detail: 'Serviettes changées, capsules de café remises.' },
      { quand: [-1, 4], icone: 'menage', titre: 'Ménage et linge faits', detail: 'Logement vérifié après le départ.' },
      { quand: [-2, 1], icone: 'cle', titre: 'Serrure contrôlée', detail: 'Double des clés testé, rien à signaler.' },
      { quand: [-3, 5], icone: 'photo', titre: 'Annonce mise à jour', detail: 'Nouvel ordre des photos sur Airbnb et Booking.com.' },
    ],
  },
};
