// Données de la marque. Tout ce qui est marqué `provisoire: true` doit être
// confirmé par Sud Signature avant la mise en ligne (cf. e-mail à Théo).

export const site = {
  nom: 'Sud Signature',
  /** Nom officiel de l'entreprise, communiqué par Théo le 2026-12-22. */
  raisonSociale: 'Conciergerie Sud Signature',
  activite: 'Conciergerie',
  signature: 'L’art de valoriser votre patrimoine.',
  accroche: 'L’excellence de la location courte durée dans le Sud.',
  sousTexte:
    'Sud Signature accompagne propriétaires et voyageurs avec une gestion personnalisée de locations saisonnières à Montpellier et ses alentours.',
  /** Code de la porte d'accès de la maquette (protection légère). */
  codeAcces: 'SUD2027',
  // Coordonnées communiquées par Théo le 2026-12-22 : sa ligne est le numéro principal et celui de WhatsApp.
  telephone: { affichage: '07 69 47 38 01', lien: 'tel:+33769473801', international: '+33 7 69 47 38 01' },
  /** Lignes directes des deux associés, données sur la page Contact. */
  associes: [
    { prenom: 'Théo', affichage: '07 69 47 38 01', lien: 'tel:+33769473801' },
    { prenom: 'Kevin', affichage: '06 35 37 01 85', lien: 'tel:+33635370185' },
  ],
  email: { adresse: 'conciergeriesudsignature@gmail.com' },
  whatsapp: { lien: 'https://wa.me/33769473801?text=' + encodeURIComponent('Bonjour Sud Signature, ') },
  instagram: { compte: '@sudsignature', lien: 'https://www.instagram.com/sudsignature/' },
  adresse: { ville: 'Montpellier', region: 'Hérault, Occitanie', publiee: false },
} as const;

/** Lien de l'adresse e-mail de Sud Signature. */
export const lienEmail = `mailto:${site.email.adresse}`;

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
