// Photos d'ambiance libres de droits (licence Unsplash : usage
// commercial autorisé, sans attribution obligatoire — créditées par courtoisie).
// À remplacer par des photos propres à Sud Signature dès qu'elles existent.
import grandeMotte from '../assets/ambiance/grande-motte.jpg';
import comedie from '../assets/ambiance/comedie-trois-graces.jpg';
import palavasPlage from '../assets/ambiance/palavas-plage.jpg';
import palavasMer from '../assets/ambiance/palavas-mer.jpg';
import palavasCouchant from '../assets/ambiance/palavas-couchant.jpg';

export type Ambiance = {
  src: ImageMetadata;
  alt: string;
  auteur: string;
  url: string;
};

export const ambiance = {
  grandeMotte: {
    src: grandeMotte,
    alt: 'Façade blanche aux balcons arrondis et stores rayés bleus à La Grande-Motte, devant un palmier',
    auteur: 'Etienne Girardet',
    url: 'https://unsplash.com/photos/PsXLP-BxXnI',
  },
  comedie: {
    src: comedie,
    alt: 'Statue des Trois Grâces sur la place de la Comédie à Montpellier, sous un ciel bleu',
    auteur: 'Nathan Cima',
    url: 'https://unsplash.com/photos/TXpUwpCIY2g',
  },
  palavasPlage: {
    src: palavasPlage,
    alt: 'Plage de Palavas-les-Flots en fin de journée, vagues douces et lumière dorée',
    auteur: 'Céline Druguet',
    url: 'https://unsplash.com/photos/-OWiUzk8lPk',
  },
  palavasCouchant: {
    src: palavasCouchant,
    alt: 'Coucher de soleil sur l’étang à Palavas-les-Flots, pontons de pêcheurs en silhouette',
    auteur: 'Carole Hachet',
    url: 'https://unsplash.com/photos/ir9U9vUJzsw',
  },
} satisfies Record<string, Ambiance>;

/** Bord de mer de l'accueil : la photo « palavasPlage » recadrée et éclaircie (même crédit). */
export const bordDeMer = { src: palavasMer, alt: 'Le bord de mer à Palavas-les-Flots, vagues douces et ciel clair' };
