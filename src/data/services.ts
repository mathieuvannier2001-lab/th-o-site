// Les cinq prestations du cahier des charges (§4.4), dans l'ordre, puis le conseil demandé par Théo.
import type { NomIcone } from '../components/icones';

export type Service = {
  slug: string;
  titre: string;
  icone: NomIcone;
  /** Résumé : le fond du cahier des charges, sans ses formules de contrat. */
  resume: string;
  details: string[];
};

export const services: Service[] = [
  {
    slug: 'commercialisation',
    titre: 'Commercialisation',
    icone: 'commercialisation',
    resume: 'Création et optimisation des annonces et présentation du logement.',
    details: [
      'Rédaction des annonces et mise en avant des points forts du logement',
      'Mise en valeur du logement : préparation, photos et description',
      'Publication sur Airbnb et Booking.com, puis ajustements réguliers',
    ],
  },
  {
    slug: 'reservations',
    titre: 'Gestion des réservations',
    icone: 'calendrier',
    resume: 'Les demandes et le calendrier suivis, de la réservation au départ.',
    details: [
      'Réponses aux demandes et aux questions des voyageurs',
      'Suivi du calendrier et des disponibilités',
      'Coordination de chaque séjour, de la réservation au départ',
    ],
  },
  {
    slug: 'accueil',
    titre: 'Accueil voyageurs',
    icone: 'accueil',
    resume: 'Des voyageurs informés avant leur arrivée, accueillis en personne ou en autonomie, et une personne joignable pendant le séjour.',
    details: [
      'Informations pratiques envoyées avant l’arrivée',
      'Arrivées et départs organisés avec vous, en personne ou en autonomie',
      'Une personne joignable pendant le séjour',
    ],
  },
  {
    slug: 'entretien',
    titre: 'Entretien',
    icone: 'menage',
    resume: 'Coordination du ménage, du linge et de la préparation du logement.',
    details: [
      'Ménage coordonné entre deux séjours',
      'Linge de lit et de toilette préparé pour chaque arrivée',
      'Vérification du logement avant l’arrivée des voyageurs',
    ],
  },
  {
    slug: 'tarification',
    titre: 'Optimisation tarifaire',
    icone: 'tarifs',
    resume: 'Des prix qui suivent la saison et la demande, avec l’outil PriceLabs si vous le souhaitez.',
    details: [
      'Prix ajustés selon la saison, la demande et les événements locaux',
      'Tarification dynamique avec PriceLabs, activée avec votre accord',
      'Stratégie de prix expliquée et définie avec vous',
    ],
  },
  {
    // Texte de Théo. « Informations » et non « conseils » fiscaux : le conseil fiscal personnalisé est réglementé.
    slug: 'conseil',
    titre: 'Conseil et accompagnement',
    icone: 'etude',
    resume: 'Vos démarches de propriétaire : déclaration en mairie, classement et rentabilité du logement.',
    details: [
      'Déclaration de votre logement en meublé de tourisme auprès de votre mairie',
      'Démarches de classement de votre meublé de tourisme',
      'Informations sur les avantages fiscaux liés au classement, selon votre situation',
      'Optimisation de votre logement et de sa rentabilité locative',
    ],
  },
];

export type Benefice = { icone: NomIcone; titre: string; texte: string };

// Bénéfices propriétaires listés au §4.2, sans promesse de revenus.
export const benefices: Benefice[] = [
  { icone: 'photo', titre: 'Un logement valorisé', texte: 'Une présentation soignée qui met en avant ce qui fait le charme de votre bien.' },
  { icone: 'commercialisation', titre: 'Une commercialisation travaillée', texte: 'Des annonces pensées pour attirer des voyageurs qui correspondent à votre logement.' },
  { icone: 'annonce', titre: 'Des annonces gérées pour vous', texte: 'Création, mises à jour et cohérence de vos annonces Airbnb et Booking.com.' },
  { icone: 'calendrier', titre: 'Des réservations suivies', texte: 'Demandes, calendrier et séjours suivis, de la réservation au départ.' },
  { icone: 'message', titre: 'Une communication soignée', texte: 'Des échanges courtois et précis avec vos voyageurs, avant, pendant et après le séjour.' },
  { icone: 'menage', titre: 'Ménage et linge coordonnés', texte: 'Un logement préparé avec soin avant chaque arrivée.' },
  { icone: 'tarifs', titre: 'Une tarification dynamique', texte: 'Des prix ajustés à la saison et à la demande, si vous choisissez cette option.' },
  { icone: 'etude', titre: 'Des démarches accompagnées', texte: 'Déclaration en mairie, classement du meublé de tourisme et avantages qui y sont liés.' },
];

export type Engagement = { icone: NomIcone; titre: string; texte: string };

export const engagements: Engagement[] = [
  { icone: 'soin', titre: 'Deux associés, un seul interlocuteur', texte: 'Vous échangez directement avec les associés de Sud Signature, qui connaissent votre logement.' },
  { icone: 'lieu', titre: 'Une présence locale', texte: 'Nous intervenons autour de Montpellier, Nîmes et Alès, au plus près de votre logement.' },
  { icone: 'linge', titre: 'Le soin du détail', texte: 'Propreté, linge, informations claires : chaque séjour est préparé comme pour nos propres hôtes.' },
  { icone: 'transparence', titre: 'Une gestion transparente', texte: 'Vous savez où en sont vos réservations et ce qui se passe dans votre logement.' },
];
