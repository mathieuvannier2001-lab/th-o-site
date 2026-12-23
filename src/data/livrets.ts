// Livrets d'accueil des logements, ouverts par les voyageurs depuis un QR code ou un message.
// RÈGLE : aucun code d'entrée, aucun mot de passe ici. Une adresse web se partage : ces informations restent
// dans le message d'arrivée ou affichées dans le logement.
// Un livret passe sur le site public quand Sud Signature l'a complété et relu : `pret: true`.
// Faits sur Lunel : repris de src/data/villes.ts ; halles et tri relevés par recherche web le 2026-12-23.

export type Entree = { nom: string; texte: string; lien?: { libelle: string; href: string } };
export type Livret = {
  pret: boolean;
  /** Arrivée, stationnement, boîte à clés (sans son code). */
  arrivee: Entree[];
  /** Mode d'emploi : climatisation, télévision, plaques, eau chaude. */
  modeEmploi: Entree[];
  /** À faire avant de partir. */
  depart: string[];
  /** Adresses préférées de Théo et Kevin. */
  adresses: Entree[];
};

const vide = { pret: false, arrivee: [], modeEmploi: [], depart: [], adresses: [] };

export const livrets: Record<string, Livret> = {
  'appartement-travertin': { ...vide },
  'studio-atelier': { ...vide },
};

/** Ce que Sud Signature doit encore fournir, montré seulement sur la maquette. */
export const aCompleter: Record<'arrivee' | 'modeEmploi' | 'depart' | 'adresses', string> = {
  arrivee: 'Comment entrer, où se garer, où trouver les clés (sans le code).',
  modeEmploi: 'Climatisation, télévision, plaques, lave-linge, wifi : ce que les voyageurs demandent le plus.',
  depart: 'Les trois ou quatre gestes attendus avant de partir.',
  adresses: 'Vos adresses préférées : boulangerie, restaurants, café, supermarché.',
};

export const autour: Entree[] = [
  { nom: 'Les halles', texte: 'Le marché couvert se tient cours Gabriel-Péri, le matin du mardi au dimanche. Venez avant midi.' },
  { nom: 'Le centre historique', texte: 'À pied : le passage des Caladons, la tour des Prisons, l’église Notre-Dame-du-Lac et le musée Médard.' },
  { nom: 'Les arènes', texte: 'On y voit des courses camarguaises et, en juillet, la fête de la Pescalune.' },
  { nom: 'Montpellier et Nîmes', texte: 'Chacune à un quart d’heure environ en TER depuis la gare de Lunel.', lien: { libelle: 'Horaires des trains', href: 'https://www.sncf-connect.com' } },
  { nom: 'La mer', texte: 'La Grande-Motte et ses plages sont à 16 km par la route.' },
  { nom: 'Ambrussum', texte: 'À Villetelle, tout près : un site archéologique gaulois et romain, avec sa voie pavée et son pont.' },
];

export const tri: Entree = {
  nom: 'Tri des déchets',
  texte: 'Le verre se dépose vide, sans bouchon ni couvercle, dans une colonne à verre.',
  lien: { libelle: 'Consignes de tri de Lunel Agglo', href: 'https://www.lunelagglo.fr/vivre-ici/gerer-mes-dechets/mes-consignes-de-tri/' },
};

export const urgences = [
  { numero: '112', usage: 'Toutes les urgences, dans toute l’Europe' },
  { numero: '15', usage: 'Samu' },
  { numero: '17', usage: 'Police' },
  { numero: '18', usage: 'Pompiers' },
  { numero: '114', usage: 'Par SMS, pour les personnes sourdes ou malentendantes', sms: true },
];
