// Méthode de travail proposée pour la page Propriétaires (à valider par Sud Signature).
export type Etape = { titre: string; texte: string };

export const etapes: Etape[] = [
  { titre: 'Premier échange', texte: 'Vous nous présentez votre logement et vos attentes, par téléphone ou avec le formulaire d’étude.' },
  { titre: 'Visite et étude personnalisée', texte: 'Nous visitons le logement et vous présentons une étude adaptée : positionnement, présentation, organisation.' },
  { titre: 'Mise en valeur', texte: 'Préparation du logement, photos, rédaction puis mise en ligne des annonces.' },
  { titre: 'Gestion au quotidien', texte: 'Réservations, accueil des voyageurs, ménage et linge : nous coordonnons chaque séjour.' },
  { titre: 'Suivi régulier', texte: 'Nous faisons le point avec vous et ajustons ce qui doit l’être.' },
];
