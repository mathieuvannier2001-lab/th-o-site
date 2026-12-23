// Données de la marque, communiquées par Théo les 2026-12-21 et 2026-12-22.

export const site = {
  nom: 'Sud Signature',
  /** Nom officiel de l'entreprise, communiqué par Théo le 2026-12-22. */
  raisonSociale: 'Conciergerie Sud Signature',
  activite: 'Conciergerie',
  signature: 'L’art de valoriser votre patrimoine.',
  accroche: 'L’excellence de la location courte et moyenne durée dans le Sud.',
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
  /**
   * Capital communiqué le 2026-12-23. À remplir dès que la SARL est immatriculée, par exemple
   * immatriculation 'RCS Montpellier 123 456 789' : les mentions légales suivent.
   * mediateur : nom, adresse postale et site du médiateur de la consommation choisi par la société.
   */
  societe: { capital: '7\u202f500\u00a0€', immatriculation: '', mediateur: '' },
  /** Siège de la société, publié à la demande de Sud Signature. */
  adresse: {
    rue: '47 cours Gabriel Péri',
    codePostal: '34400',
    ville: 'Lunel',
    affichage: '47 cours Gabriel Péri, 34400 Lunel',
    plan: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('47 cours Gabriel Péri, 34400 Lunel'),
  },
  /** SARL en cours d'immatriculation au 2026-12-23 : voir `societe`. */
  gerants: ['Théo Garidel', 'Kevin Boyer'],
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

export type Secteur = 'Montpellier' | 'Nîmes' | 'Alès';

export type Commune = {
  nom: string;
  slug?: string;
  secteur: Secteur;
  /** Coordonnées réelles, projetées sur la carte stylisée. */
  lat: number;
  lon: number;
};

/** Zone confirmée le 2026-12-22 : autour de Montpellier, de Nîmes et d'Alès. */
export const secteurs: { ville: Secteur; titre: string }[] = [
  { ville: 'Montpellier', titre: 'Autour de Montpellier' },
  { ville: 'Nîmes', titre: 'Autour de Nîmes' },
  { ville: 'Alès', titre: 'Autour d’Alès' },
];

export const communes: Commune[] = [
  { nom: 'Montpellier', slug: 'conciergerie-montpellier', secteur: 'Montpellier', lat: 43.6109, lon: 3.8772 },
  { nom: 'Palavas-les-Flots', slug: 'conciergerie-palavas-les-flots', secteur: 'Montpellier', lat: 43.5286, lon: 3.9286 },
  { nom: 'La Grande-Motte', slug: 'conciergerie-la-grande-motte', secteur: 'Montpellier', lat: 43.5614, lon: 4.085 },
  { nom: 'Mauguio', secteur: 'Montpellier', lat: 43.6164, lon: 4.0083 },
  { nom: 'Lunel', slug: 'conciergerie-lunel', secteur: 'Montpellier', lat: 43.6753, lon: 4.1361 },
  { nom: 'Nîmes', slug: 'conciergerie-nimes', secteur: 'Nîmes', lat: 43.8367, lon: 4.3601 },
  { nom: 'Sommières', secteur: 'Nîmes', lat: 43.7836, lon: 4.0897 },
  { nom: 'Uzès', slug: 'conciergerie-uzes', secteur: 'Nîmes', lat: 44.0121, lon: 4.4197 },
  { nom: 'Aigues-Mortes', secteur: 'Nîmes', lat: 43.5668, lon: 4.1909 },
  { nom: 'Alès', secteur: 'Alès', lat: 44.1249, lon: 4.0808 },
  { nom: 'Anduze', secteur: 'Alès', lat: 44.0536, lon: 3.9857 },
];
