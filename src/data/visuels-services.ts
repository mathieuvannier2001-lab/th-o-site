// Une photo par service : la même sur l'accueil et sur la page Nos services.
import coinRepas from '../assets/logements/appartement/coin-repas.jpg';
import sejourTv from '../assets/logements/appartement/sejour-tv.jpg';
import cafe from '../assets/logements/appartement/detail-cafe.jpg';
import chambre from '../assets/logements/appartement/chambre.jpg';
import { ambiance } from './credits';

export type Visuel = { src: ImageMetadata; alt: string; position?: string };

export const visuelsServices: Record<string, Visuel> = {
  commercialisation: { src: coinRepas, alt: 'Coin repas mis en valeur pour une annonce : table en bois, chaises claires et bouquet de fleurs' },
  reservations: { src: sejourTv, alt: 'Salon prêt pour les voyageurs : table basse en pierre, pouf blanc et tapis', position: '50% 88%' },
  accueil: { src: cafe, alt: 'Machine à café et capsules mises à disposition des voyageurs' },
  entretien: { src: chambre, alt: 'Lit fait aux tons sable, plaid et serviettes roulées, prêt pour l’arrivée' },
  tarification: { src: ambiance.grandeMotte.src, alt: ambiance.grandeMotte.alt },
  conseil: { src: ambiance.comedie.src, alt: ambiance.comedie.alt, position: '50% 30%' },
};
