// Logements de la maquette. Noms, descriptions et capacités sont PROVISOIRES :
// rédigés d'après les photos fournies, à valider par Sud Signature et les propriétaires.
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
export type Photo = { src: ImageMetadata; alt: string; position?: string };

export type Logement = {
  slug: string;
  nom: string;
  /** Nom et contenus à confirmer avant publication. */
  provisoire: boolean;
  type: 'Appartement' | 'Studio' | 'Maison';
  ville: string;
  quartier?: string;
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
  airbnbUrl?: string;
  bookingUrl?: string;
};

const infosAPreciser = [
  'Horaires d’arrivée et de départ : à préciser.',
  'Règlement intérieur (animaux, tabac, fêtes) : à préciser.',
  'Adresse exacte et instructions d’accès : communiquées avant le séjour.',
];

export const logements: Logement[] = [
  {
    slug: 'appartement-travertin',
    nom: 'Appartement Travertin',
    provisoire: true,
    type: 'Appartement',
    ville: 'Montpellier',
    accroche: 'Un appartement aux tons sable et bois blond, pensé pour un séjour à deux.',
    description: [
      'Le séjour réunit un canapé clair, des tables basses aux plateaux de pierre et un coin repas lumineux, dans une décoration aux tons naturels.',
      'La cuisine est équipée d’un four, de plaques de cuisson, d’un réfrigérateur, d’un micro-ondes, d’un lave-vaisselle et d’une machine à café.',
      'Une chambre avec lit double et une salle d’eau avec douche complètent l’appartement, climatisé.',
    ],
    voyageurs: 2,
    chambres: 1,
    couchages: '1 lit double',
    sallesDeBain: 1,
    equipements: [
      { icone: 'climatisation', libelle: 'Climatisation' },
      { icone: 'tv', libelle: 'Télévision' },
      { icone: 'cuisine', libelle: 'Four et plaques de cuisson' },
      { icone: 'refrigerateur', libelle: 'Réfrigérateur' },
      { icone: 'microondes', libelle: 'Micro-ondes' },
      { icone: 'laveVaisselle', libelle: 'Lave-vaisselle' },
      { icone: 'cafe', libelle: 'Machine à café' },
      { icone: 'couverts', libelle: 'Coin repas' },
      { icone: 'canape', libelle: 'Salon avec canapé' },
      { icone: 'douche', libelle: 'Salle d’eau avec douche' },
      { icone: 'linge', libelle: 'Serviettes et linge de lit' },
    ],
    infos: infosAPreciser,
    photos: [
      { src: apSejourCanape, alt: 'Séjour avec canapé clair, coussins, tables basses en pierre et bois et tableaux aux tons naturels' },
      { src: apCoinRepas, alt: 'Coin repas avec table en bois, chaises transparentes et bouquet de fleurs, face à la cuisine' },
      { src: apChambre, alt: 'Chambre avec lit double, coussins sombres, plaid gris et tapis' },
      { src: apSejourTv, alt: 'Coin salon avec télévision sur meuble en bois, table basse et pouf blanc' },
      { src: apCuisine, alt: 'Cuisine équipée aux façades beiges avec four, plaques de cuisson et réfrigérateur' },
      { src: apCoinRepasSejour, alt: 'Vue du coin repas vers le séjour, avec table dressée et miroir arrondi' },
      { src: apSejourVue, alt: 'Vue d’ensemble du séjour avec canapé, tables basses et coin repas' },
      { src: apCuisineLv, alt: 'Plan de travail avec micro-ondes, machine à café et lave-vaisselle intégré' },
      { src: apCafe, alt: 'Machine à café à capsules et coffret de capsules sur le plan de travail' },
      { src: apChambreNiche, alt: 'Chambre avec lit double, table de chevet, lampe et niche décorée' },
      { src: apVasque, alt: 'Salle d’eau avec meuble vasque en bois, grand miroir et sèche-serviettes' },
      { src: apDouche, alt: 'Douche carrelée de la salle d’eau, avec sèche-serviettes et serviettes' },
    ],
  },
  {
    slug: 'studio-atelier',
    nom: 'Studio Atelier',
    provisoire: true,
    type: 'Studio',
    ville: 'Montpellier',
    accroche: 'Un studio sous poutres apparentes, chaleureux et soigné, pour une ou deux personnes.',
    description: [
      'La pièce de vie, sous poutres apparentes, accueille un lit double, des suspensions en rotin et une décoration aux tons naturels.',
      'Le coin cuisine dispose d’un évier, d’une plaque de cuisson et d’une machine à café ; une télévision murale fait face au lit.',
      'La salle d’eau comprend une cabine de douche, un meuble vasque et un sèche-serviettes.',
    ],
    voyageurs: 2,
    chambres: 0,
    couchages: '1 lit double',
    sallesDeBain: 1,
    equipements: [
      { icone: 'tv', libelle: 'Télévision' },
      { icone: 'cuisine', libelle: 'Plaque de cuisson' },
      { icone: 'cafe', libelle: 'Machine à café' },
      { icone: 'lampe', libelle: 'Suspensions en rotin' },
      { icone: 'douche', libelle: 'Salle d’eau avec cabine de douche' },
      { icone: 'linge', libelle: 'Serviettes et linge de lit' },
    ],
    infos: infosAPreciser,
    photos: [
      { src: stLitSuspensions, alt: 'Lit double avec serviettes roulées, suspensions en rotin et poutres apparentes au plafond' },
      { src: stAmbiance, alt: 'Pièce de vie du studio avec lit double, tapis et lampes, sous les poutres' },
      { src: stLitTv, alt: 'Lit double face à la télévision murale, près de la fenêtre aux rideaux kaki' },
      { src: stKitchenette, alt: 'Coin cuisine avec évier en inox, plaque de cuisson et machine à café' },
      { src: stDouche, alt: 'Cabine de douche vitrée et carrelage beige de la salle d’eau' },
      { src: stVasque, alt: 'Meuble vasque gris, miroir et sèche-serviettes dans la salle d’eau' },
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
