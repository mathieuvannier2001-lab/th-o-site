// Données de la marque. Tout ce qui est marqué `provisoire: true` doit être
// confirmé par Sud Signature avant la mise en ligne (cf. e-mail à Théo).

export const site = {
  nom: 'Sud Signature',
  activite: 'Conciergerie',
  signature: 'L’art de valoriser votre patrimoine.',
  accroche: 'L’excellence de la location courte durée dans le Sud.',
  sousTexte:
    'Sud Signature accompagne propriétaires et voyageurs avec une gestion personnalisée de locations saisonnières à Montpellier et ses alentours.',
  /** Code de la porte d'accès de la maquette (protection légère). */
  codeAcces: 'SUD2027',
  // Numéro de la plage 06 39 98, réservée par l’Arcep aux fictions : un clic ne joint personne.
  telephone: { affichage: '06 39 98 00 00', lien: 'tel:+33639980000', provisoire: true },
  email: { adresse: 'contact@sudsignature.fr', provisoire: true },
  whatsapp: {
    lien: 'https://wa.me/33639980000?text=' + encodeURIComponent('Bonjour Sud Signature, '),
    provisoire: true,
  },
  instagram: { compte: '@sudsignature', lien: 'https://www.instagram.com/sudsignature/' },
  adresse: { ville: 'Montpellier', region: 'Hérault, Occitanie', publiee: false },
} as const;

/**
 * Lien de l'adresse e-mail. Tant qu'elle est provisoire, il mène au formulaire de contact :
 * sans JavaScript, un `mailto:` écrirait à un domaine dont le titulaire n'est pas vérifié.
 */
export const lienEmail: string = site.email.provisoire ? '/contact#ecrire' : `mailto:${site.email.adresse}`;

export const navigation = [
  { libelle: 'Accueil', href: '/' },
  { libelle: 'Propriétaires', href: '/proprietaires' },
  { libelle: 'Nos logements', href: '/logements' },
  { libelle: 'Nos services', href: '/services' },
  { libelle: 'À propos', href: '/a-propos' },
  { libelle: 'Contact', href: '/contact' },
] as const;

export const liensLegaux = [
  { libelle: 'Mentions légales', href: '/mentions-legales' },
  { libelle: 'Confidentialité', href: '/confidentialite' },
  { libelle: 'Cookies', href: '/cookies' },
] as const;

export type Commune = {
  nom: string;
  slug?: string;
  /** Coordonnées réelles, projetées sur la carte stylisée. */
  lat: number;
  lon: number;
  provisoire: boolean;
};

// Zone de départ indiquée dans le cahier des charges, à confirmer.
export const communes: Commune[] = [
  { nom: 'Montpellier', slug: 'conciergerie-montpellier', lat: 43.6109, lon: 3.8772, provisoire: false },
  { nom: 'Lunel', lat: 43.6753, lon: 4.1361, provisoire: true },
  { nom: 'Mauguio', lat: 43.6164, lon: 4.0083, provisoire: true },
  { nom: 'La Grande-Motte', lat: 43.5614, lon: 4.085, provisoire: true },
  { nom: 'Palavas-les-Flots', lat: 43.5286, lon: 3.9286, provisoire: true },
];
