// Référencement : chemins canoniques et données structurées schema.org (JSON-LD).
// Seules les informations confirmées par Théo y figurent.
import { partageDe } from '../data/partage';
import { getImage } from 'astro:assets';
import medaillon from '../assets/brand/medaillon.png';
import { communes, site } from '../data/site';
import { services } from '../data/services';
import type { Logement } from '../data/logements';
import type { Ville } from '../data/villes';

/** Étape du fil d'Ariane ; la dernière désigne la page courante. */
export type Maillon = { libelle: string; href?: string };

/** Chemin canonique d'une page : sans extension .html ni /index final. */
export function cheminCanonique(url: URL): string {
  return url.pathname.replace(/\.html$/, '').replace(/\/index$/, '/') || '/';
}

const adresse = (ville: string) => ({
  '@type': 'PostalAddress',
  addressLocality: ville,
  addressRegion: 'Occitanie',
  addressCountry: 'FR',
});

/** Fiche de l'entreprise, publiée sur l'accueil et la page contact. */
export async function entrepriseLocale(base: URL) {
  const logo = await getImage({ src: medaillon, width: 512, format: 'png' });
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': new URL('/#entreprise', base).href,
    name: site.raisonSociale,
    alternateName: site.nom,
    telephone: site.telephone.international,
    email: site.email.adresse,
    description: site.sousTexte,
    slogan: site.signature,
    url: new URL('/', base).href,
    logo: new URL(logo.src, base).href,
    image: new URL('/og-image.jpg', base).href,
    address: { ...adresse(site.adresse.ville), streetAddress: site.adresse.rue, postalCode: site.adresse.codePostal },
    areaServed: communes.map((commune) => ({ '@type': 'City', name: commune.nom })),
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Services de conciergerie',
      itemListElement: services.map((service) => ({
        '@type': 'Offer',
        itemOffered: { '@type': 'Service', name: service.titre, description: service.resume },
      })),
    },
  };
}

/** Service de conciergerie dans une commune, rattaché à la fiche de l'entreprise. */
export function serviceLocal(ville: Ville, base: URL) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: ville.titre,
    serviceType: 'Conciergerie de location saisonnière',
    description: ville.description,
    url: new URL(`/${ville.slug}`, base).href,
    areaServed: { '@type': 'City', name: ville.nom },
    provider: {
      '@type': 'LocalBusiness',
      '@id': new URL('/#entreprise', base).href,
      name: site.raisonSociale,
      telephone: site.telephone.international,
      url: new URL('/', base).href,
      address: { ...adresse(site.adresse.ville), streetAddress: site.adresse.rue, postalCode: site.adresse.codePostal },
    },
  };
}

/** Guide pratique, signé par l'entreprise et daté de sa dernière vérification. */
export function article(guide: { chemin: string; titre: string; description: string; verifieLe: string }, base: URL) {
  const auteur = { '@type': 'Organization', '@id': new URL('/#entreprise', base).href, name: site.raisonSociale, url: new URL('/', base).href };
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: guide.titre,
    description: guide.description,
    inLanguage: 'fr',
    datePublished: '2026-12-23',
    dateModified: guide.verifieLe,
    mainEntityOfPage: new URL(guide.chemin, base).href,
    image: new URL(partageDe(guide.chemin).chemin, base).href,
    author: auteur,
    publisher: auteur,
  };
}

/** Fil d'Ariane des pages intérieures, fidèle à celui affiché. */
export function filAriane(maillons: Maillon[], base: URL, chemin: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: maillons.map((maillon, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: maillon.libelle,
      item: new URL(i === maillons.length - 1 ? chemin : (maillon.href ?? chemin), base).href,
    })),
  };
}

/** Logement d'une fiche : capacité, équipements visibles et photos. */
export function hebergement(logement: Logement, base: URL, chemin: string, images: string[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Accommodation',
    name: logement.nom,
    description: [logement.accroche, ...logement.description].join(' '),
    url: new URL(chemin, base).href,
    accommodationCategory: logement.type,
    numberOfBedrooms: logement.chambres,
    numberOfBathroomsTotal: logement.sallesDeBain,
    occupancy: { '@type': 'QuantitativeValue', maxValue: logement.voyageurs },
    amenityFeature: logement.equipements.map((equipement) => ({
      '@type': 'LocationFeatureSpecification',
      name: equipement.libelle,
      value: true,
    })),
    image: images.map((src) => new URL(src, base).href),
    address: adresse(logement.ville),
  };
}
