// Avis publics laissés sur Airbnb pour le Studio Atelier, transmis par Théo le 2026-12-21.
// Reproduits tels quels ; une coupe est signalée par […]. Ne jamais reprendre ici les
// remarques privées adressées à l'hôte, ni les photos des voyageurs.
export type Avis = { prenom: string; sejour: string; note: number; texte: string };

export const avis: Avis[] = [
  {
    prenom: 'Robin',
    sejour: '2 nuits en novembre',
    note: 5,
    texte: 'J’ai passé un très bon séjour dans le studio. Il est très bien située en plein centre de Lunel et facilement accessible. Le logement était très propre et correspondait parfaitement à la description. Très bonne communication avec Theo et il s’est montré très arrangeant pour faciliter mon séjour. Merci beaucoup et au plaisir de revenir !',
  },
  {
    prenom: 'Mathilde',
    sejour: '1 nuit en novembre',
    note: 5,
    texte: 'Nous avons passé un agréable séjour même de courte durée dans ce logement. Le logement était propre, confortable et fidèle à la description ainsi qu’aux photos. Il est également facile d’accès et idéalement situé, avec plusieurs restaurants et établissements de restauration rapide à proximité. Nous recommandons sans hésitations !',
  },
  {
    prenom: 'Agnes',
    sejour: '1 nuit en novembre',
    note: 5,
    texte: 'J’étais ravie de loger dans ce très joli studio au coeur historique de la ville, des commerces à proximité, une vue imprenable sur les beaux vitraux de l’église et à quelques mètres du très beau musée St Médard où j’ai pu voir l’exposition en cours « Sortilèges et magiciens »',
  },
  {
    prenom: 'Cyril',
    sejour: '1 nuit en novembre',
    note: 5,
    texte: 'Superbe appartement en plein coeur du centre ville. […] Parfait pour mon court séjour. Théo très accueillant et disponible',
  },
];
