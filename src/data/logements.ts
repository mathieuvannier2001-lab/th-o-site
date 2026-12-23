// Logements accompagnés par Sud Signature. Situation, capacités, équipements, horaires et liens
// viennent du message de Théo du 2026-12-21 ; le reste est décrit d'après les photos.
// Structure prévue pour une future interface d'édition (CMS).
import type { NomIcone } from '../components/icones';

import apSejourCanape from '../assets/logements/appartement/sejour-canape.jpg';
import apSejourTv from '../assets/logements/appartement/sejour-tv.jpg';
import apSejourVue from '../assets/logements/appartement/sejour-vue-large.jpg';
import apCoinRepas from '../assets/logements/appartement/coin-repas.jpg';
import apCoinRepasSejour from '../assets/logements/appartement/coin-repas-sejour.jpg';
import apCuisine from '../assets/logements/appartement/cuisine.jpg';
import apCuisineLv from '../assets/logements/appartement/cuisine-lave-vaisselle.jpg';
import apCafe from '../assets/logements/appartement/detail-cafe.jpg';
import apChambre from '../assets/logements/appartement/chambre.jpg';
import apChambreNiche from '../assets/logements/appartement/chambre-niche.jpg';
import apVasque from '../assets/logements/appartement/salle-d-eau-vasque.jpg';
import apDouche from '../assets/logements/appartement/salle-d-eau-douche.jpg';

import stLitSuspensions from '../assets/logements/studio/lit-suspensions.jpg';
import stAmbiance from '../assets/logements/studio/ambiance.jpg';
import stLitTv from '../assets/logements/studio/lit-tv.jpg';
import stKitchenette from '../assets/logements/studio/kitchenette.jpg';
import stDouche from '../assets/logements/studio/douche.jpg';
import stVasque from '../assets/logements/studio/vasque.jpg';

export type Equipement = { icone: NomIcone; libelle: string };
/** Pièces de la visite, dans l'ordre où l'on se promène. */
export const pieces = ['Séjour', 'Coin repas', 'Cuisine', 'Chambre', 'Coin nuit', 'Salle d’eau'] as const;
export type Piece = (typeof pieces)[number];
export type Photo = { src: ImageMetadata; alt: string; piece: Piece; position?: string };

export type Logement = {
  slug: string;
  nom: string;
  type: 'Appartement' | 'Studio' | 'Maison';
  ville: string;
  quartier: string;
  accroche: string;
  /** Paragraphes de description. */
  description: string[];
  voyageurs: number;
  /** 0 pour un studio (pièce unique). */
  chambres: number;
  couchages: string;
  sallesDeBain: number;
  equipements: Equipement[];
  /** Règles et informations utiles. */
  infos: string[];
  photos: Photo[];
  airbnbUrl: string;
  bookingUrl: string;
};

const infosUtiles = [
  'Arrivée à partir de 16 h.',
  'Départ avant 11 h.',
  'Règlement intérieur : à lire sur l’annonce avant de réserver.',
  'Adresse exacte et instructions d’accès : communiquées avant le séjour.',
];

export const logements: Logement[] = [
  {
    slug: 'appartement-travertin',
    nom: 'Appartement Travertin',
    type: 'Appartement',
    ville: 'Lunel',
    quartier: 'centre historique',
    accroche: 'Un appartement élégant au cœur de Lunel, aux tons sable et bois blond, pour une à quatre personnes.',
    description: [
      'Le séjour réunit un canapé-lit clair, des tables basses aux plateaux de pierre et un coin repas lumineux, dans une décoration aux tons naturels.',
      'La cuisine est équipée d’un four, de plaques de cuisson, d’un réfrigérateur, d’un micro-ondes, d’un lave-vaisselle et d’une machine à café.',
      'Une chambre avec lit double et une salle d’eau avec douche complètent l’appartement, équipé d’une climatisation réversible et d’une machine à laver.',
    ],
    voyageurs: 4,
    chambres: 1,
    couchages: '1 lit double, 1 canapé-lit',
    sallesDeBain: 1,
    equipements: [
      { icone: 'climatisation', libelle: 'Climatisation réversible' },
      { icone: 'tv', libelle: 'Télévision connectée' },
      { icone: 'cuisine', libelle: 'Four et plaques de cuisson' },
      { icone: 'refrigerateur', libelle: 'Réfrigérateur' },
      { icone: 'microondes', libelle: 'Micro-ondes' },
      { icone: 'laveVaisselle', libelle: 'Lave-vaisselle' },
      { icone: 'laveLinge', libelle: 'Lave-linge' },
      { icone: 'cafe', libelle: 'Machine à café' },
      { icone: 'couverts', libelle: 'Coin repas' },
      { icone: 'canape', libelle: 'Salon avec canapé-lit' },
      { icone: 'douche', libelle: 'Salle d’eau avec douche' },
      { icone: 'linge', libelle: 'Serviettes et linge de lit' },
    ],
    infos: infosUtiles,
    airbnbUrl: 'https://www.airbnb.fr/rooms/1843575112025179633',
    bookingUrl: 'https://www.booking.com/Share-Ag7hjL',
    photos: [
      // La première photo est la couverture : cartes, partage et ouverture de la fiche.
      { src: apCoinRepasSejour, piece: 'Coin repas', alt: 'Vue du coin repas vers le séjour, avec table dressée et miroir arrondi', position: '50% 62%' },
      { src: apSejourCanape, piece: 'Séjour', alt: 'Séjour avec canapé clair, coussins, tables basses en pierre et bois et tableaux aux tons naturels' },
      { src: apChambre, piece: 'Chambre', alt: 'Chambre avec lit double, coussins sombres, plaid gris et tapis' },
      { src: apCuisine, piece: 'Cuisine', alt: 'Cuisine équipée aux façades beiges avec four, plaques de cuisson et réfrigérateur' },
      { src: apVasque, piece: 'Salle d’eau', alt: 'Salle d’eau avec meuble vasque en bois, grand miroir et sèche-serviettes' },
      { src: apSejourTv, piece: 'Séjour', alt: 'Coin salon avec télévision sur meuble en bois, table basse et pouf blanc' },
      { src: apCoinRepas, piece: 'Coin repas', alt: 'Coin repas avec table en bois, chaises transparentes et bouquet de fleurs, face à la cuisine' },
      { src: apSejourVue, piece: 'Séjour', alt: 'Vue d’ensemble du séjour avec canapé, tables basses et coin repas' },
      { src: apCuisineLv, piece: 'Cuisine', alt: 'Plan de travail avec micro-ondes, machine à café et lave-vaisselle intégré' },
      { src: apCafe, piece: 'Cuisine', alt: 'Machine à café à capsules et coffret de capsules sur le plan de travail' },
      { src: apChambreNiche, piece: 'Chambre', alt: 'Chambre avec lit double, table de chevet, lampe et niche décorée' },
      { src: apDouche, piece: 'Salle d’eau', alt: 'Douche carrelée de la salle d’eau, avec sèche-serviettes et serviettes' },
    ],
  },
  {
    slug: 'studio-atelier',
    nom: 'Studio Atelier',
    type: 'Studio',
    ville: 'Lunel',
    quartier: 'centre historique',
    accroche: 'Un studio cosy au cœur de Lunel, sous poutres apparentes, pour une ou deux personnes.',
    description: [
      'La pièce de vie, sous poutres apparentes, accueille un lit double, des suspensions en rotin et une décoration aux tons naturels.',
      'Le coin cuisine dispose d’un évier, d’une plaque de cuisson et d’une machine à café ; une télévision murale fait face au lit.',
      'La salle d’eau comprend une cabine de douche, un meuble vasque et un sèche-serviettes. Le studio dispose d’une climatisation réversible.',
    ],
    voyageurs: 2,
    chambres: 0,
    couchages: '1 lit double',
    sallesDeBain: 1,
    equipements: [
      { icone: 'tv', libelle: 'Télévision connectée' },
      { icone: 'climatisation', libelle: 'Climatisation réversible' },
      { icone: 'wifi', libelle: 'Wifi' },
      { icone: 'cuisine', libelle: 'Plaque de cuisson' },
      { icone: 'cafe', libelle: 'Machine à café' },
      { icone: 'lampe', libelle: 'Suspensions en rotin' },
      { icone: 'douche', libelle: 'Salle d’eau avec cabine de douche' },
      { icone: 'linge', libelle: 'Serviettes et linge de lit' },
    ],
    infos: infosUtiles,
    airbnbUrl: 'https://www.airbnb.fr/rooms/1596893330031603386',
    bookingUrl: 'https://www.booking.com/Share-wNXuiz',
    photos: [
      { src: stLitSuspensions, piece: 'Coin nuit', position: '50% 55%', alt: 'Lit double avec serviettes roulées, suspensions en rotin et poutres apparentes au plafond' },
      { src: stAmbiance, piece: 'Coin nuit', alt: 'Pièce de vie du studio avec lit double, tapis et lampes, sous les poutres' },
      { src: stLitTv, piece: 'Coin nuit', alt: 'Lit double face à la télévision murale, près de la fenêtre aux rideaux kaki' },
      { src: stKitchenette, piece: 'Cuisine', alt: 'Coin cuisine avec évier en inox, plaque de cuisson et machine à café' },
      { src: stDouche, piece: 'Salle d’eau', alt: 'Cabine de douche vitrée et carrelage beige de la salle d’eau' },
      { src: stVasque, piece: 'Salle d’eau', alt: 'Meuble vasque gris, miroir et sèche-serviettes dans la salle d’eau' },
    ],
  },
];

export function trouverLogement(slug: string): Logement | undefined {
  return logements.find((logement) => logement.slug === slug);
}

/** Libellé court de la configuration, ex. « 1 chambre » ou « Studio ». */
export function libelleChambres(logement: Logement): string {
  if (logement.chambres === 0) return 'Studio, pièce unique';
  return `${logement.chambres} chambre${logement.chambres > 1 ? 's' : ''}`;
}
