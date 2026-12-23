// Images de partage : ce qu'affichent WhatsApp, Facebook, Messenger ou LinkedIn quand on envoie un lien.
// Une entrée par page ; l'image est public/og/<nom>.jpg. Après une modification, relancer :
//   npm run build && node scripts/og-images.mjs && npm run build
// Les fiches logement sont ajoutées par le script, à partir de leur nom et de leur première photo.
// Fichier lu aussi par Node (scripts/og-images.mjs) : pas d'import ici.
export type Partage = {
  nom: string;
  titre: string;
  sousTitre: string;
  /** Photo dans src/assets, ou « carte » : la carte de la page. */
  photo: string;
  /** Cadrage de la photo dans l'arche (background-position). */
  position?: string;
};

const appartement = 'logements/appartement';
const studio = 'logements/studio';

export const partages: Record<string, Partage> = {
  '/proprietaires': { nom: 'proprietaires', titre: 'Confiez-nous votre logement', sousTitre: 'Étude personnalisée, réponse sous 24 à 48 h', photo: `${appartement}/sejour-vue-large.jpg` },
  '/logements': { nom: 'logements', titre: 'Nos logements', sousTitre: 'Un appartement et un studio à Lunel, entre Montpellier et Nîmes', photo: `${studio}/ambiance.jpg` },
  '/services': { nom: 'services', titre: 'Nos services', sousTitre: 'De l’annonce au départ des voyageurs', photo: `${appartement}/chambre.jpg` },
  '/a-propos': { nom: 'a-propos', titre: 'Deux associés, à votre écoute', sousTitre: 'Théo et Kevin, conciergerie Sud Signature', photo: 'ambiance/palavas-plage.jpg' },
  '/contact': { nom: 'contact', titre: 'Parlons de votre logement', sousTitre: 'Par téléphone, WhatsApp ou e-mail', photo: `${appartement}/detail-cafe.jpg` },
  '/conciergerie-montpellier': { nom: 'conciergerie-montpellier', titre: 'Conciergerie Airbnb à Montpellier', sousTitre: 'Annonces, accueil, ménage et linge. Et les règles 2026 expliquées.', photo: 'ambiance/comedie-trois-graces.jpg' },
  '/conciergerie-lunel': { nom: 'conciergerie-lunel', titre: 'Conciergerie à Lunel', sousTitre: 'Votre location saisonnière, gérée par des voisins', photo: `${appartement}/coin-repas-sejour.jpg` },
  '/conciergerie-la-grande-motte': { nom: 'conciergerie-la-grande-motte', titre: 'Conciergerie à La Grande-Motte', sousTitre: 'Votre appartement prêt à chaque arrivée, sans faire la route', photo: 'ambiance/grande-motte.jpg' },
  '/conciergerie-nimes': { nom: 'conciergerie-nimes', titre: 'Conciergerie Airbnb à Nîmes', sousTitre: 'Annonces, accueil, ménage et linge', photo: 'carte' },
  '/conciergerie-palavas-les-flots': { nom: 'conciergerie-palavas-les-flots', titre: 'Conciergerie à Palavas-les-Flots', sousTitre: 'Votre logement de bord de mer, en saison et hors saison', photo: 'ambiance/palavas-couchant.jpg' },
  '/conciergerie-uzes': { nom: 'conciergerie-uzes', titre: 'Conciergerie à Uzès', sousTitre: 'Appartements, maisons de village et gîtes', photo: 'carte' },
  '/classement-meuble-tourisme': { nom: 'classement-meuble-tourisme', titre: 'Combien d’étoiles pour votre logement ?', sousTitre: 'Le guide du classement en meublé de tourisme, avec simulateur', photo: `${appartement}/cuisine.jpg` },
  '/tarif-conciergerie-airbnb': { nom: 'tarif-conciergerie-airbnb', titre: 'Combien coûte une conciergerie ?', sousTitre: 'Le guide des tarifs, avec calculateur', photo: `${appartement}/coin-repas.jpg` },
};

export const imageParDefaut = { chemin: '/og-image.jpg', alt: 'Conciergerie Sud Signature : l’art de valoriser votre patrimoine.' };

/** Image de partage d'une page et sa description. */
export function partageDe(chemin: string) {
  const partage = partages[chemin];
  return partage ? { chemin: `/og/${partage.nom}.jpg`, alt: `Sud Signature : ${partage.titre}` } : imageParDefaut;
}
