// Guide du classement en meublé de tourisme. Chiffres vérifiés le 2026-12-23 sur les sources listées en bas
// de page ; à revoir à chaque loi de finances et à chaque changement de la grille.
import type { Etape } from './etapes';
import type { Question } from './faq';

export const guideClassement = {
  chemin: '/classement-meuble-tourisme',
  libelle: 'Guide du classement',
  title: 'Classement meublé de tourisme : simulateur et démarches',
  description: 'Étoiles possibles selon votre surface, impôts, prix et visite : le classement en meublé de tourisme expliqué aux propriétaires de l’Hérault et du Gard.',
  titre: 'Classer son meublé de tourisme : le guide du propriétaire',
  intro: 'Le classement attribue de une à cinq étoiles à votre logement, pour cinq ans, après la visite d’un organisme indépendant. Il est facultatif, mais il change votre imposition si vous êtes au micro-BIC.',
  verifieLe: '2026-12-23',
};

export const essentiel = [
  { nom: 'Facultatif', texte: 'Vous pouvez louer sans classement. En revanche, le classement ne remplace ni la déclaration en mairie, ni les règles de votre commune ou de votre copropriété.' },
  { nom: 'Cinq ans', texte: 'C’est la durée du classement. Ensuite, il faut une nouvelle visite pour garder ses étoiles.' },
  { nom: 'Une visite', texte: 'Un organisme accrédité ou agréé, que vous choisissez, contrôle le logement sur une grille nationale de 133 critères.' },
  { nom: 'Un effet fiscal', texte: 'Au micro-BIC, l’abattement passe de 30 % à 50 %, et le plafond de recettes est bien plus élevé.' },
];

/** Recettes de l'exemple chiffré : abattement de 30 % ou de 50 %. */
export const exemple = { recettes: 10000, nonClasse: 7000, classe: 5000 };

export const controle = [
  { nom: 'Équipements', texte: 'Surface, couchages, cuisine, sanitaires, chauffage, téléviseur, accès à internet : les exigences montent avec les étoiles.' },
  { nom: 'Services', texte: 'Accueil des voyageurs, informations sur le logement et la région, linge et ménage proposés.' },
  { nom: 'Accessibilité et environnement', texte: 'Informations sur l’accessibilité, économies d’eau et d’énergie, tri des déchets.' },
  { nom: 'Propreté et bon état', texte: 'Sanitaires, murs et sols, mobilier, literie, cuisine : aucun autre point ne peut compenser un manque ici. C’est à préparer en priorité.' },
];

export const demarches: Etape[] = [
  { titre: 'Déclarer le logement', texte: 'Faites la déclaration en mairie si ce n’est pas déjà fait, et gardez le récépissé.' },
  { titre: 'Choisir l’organisme', texte: 'La liste officielle est tenue par Atout France. Comparez le prix, le délai et la zone couverte.' },
  { titre: 'Préparer la visite', texte: 'Relisez la grille de la catégorie visée, complétez l’équipement et soignez la propreté.' },
  { titre: 'Passer la visite', texte: 'L’organisme contrôle le logement sur place, meublé et équipé comme pour vos voyageurs.' },
  { titre: 'Recevoir le certificat', texte: 'Il arrive sous un mois. Sans refus de votre part dans les 15 jours, le classement est acquis.' },
];

export const faqClassement: Question[] = [
  {
    question: 'Combien coûte le classement ?',
    reponse: 'Chaque organisme fixe son prix. À titre de repère, Hérault Tourisme affiche 180 € pour un logement allant du studio au trois-pièces et 210 € au-delà. Demandez un devis, et vérifiez ce qui se passe en cas d’avis défavorable : chez Hérault Tourisme, la visite reste due.',
  },
  {
    question: 'Un studio peut-il être classé ?',
    reponse: 'Oui. Pour deux voyageurs, il faut au moins 12 m² avec un coin cuisine, sans compter la salle de bains ni les toilettes. À partir de 18 m², la surface permet de viser trois étoiles, si l’équipement suit.',
  },
  {
    question: 'Le classement est-il utile si je suis au régime réel ?',
    reponse: 'L’abattement ne joue que pour le micro-BIC : au régime réel, vous déduisez vos charges et le classement ne change pas ce calcul. Il garde son intérêt pour informer les voyageurs. Votre comptable peut comparer les deux régimes avec vos chiffres.',
  },
  {
    question: 'Que se passe-t-il si la catégorie proposée ne me convient pas ?',
    reponse: 'Vous avez 15 jours après la réception du certificat pour refuser la proposition. Vous pouvez ensuite améliorer le logement et demander une nouvelle visite.',
  },
  {
    question: 'Le classement change-t-il la taxe de séjour ?',
    reponse: 'Oui, dans la façon de la calculer. Un logement classé suit un tarif fixe par personne et par nuit, voté selon les étoiles. Un logement non classé suit un pourcentage du prix de la nuit, entre 1 % et 5 %. Des taxes additionnelles peuvent s’y ajouter. C’est le voyageur qui la paie.',
  },
  {
    question: 'Pouvez-vous vous occuper du classement à ma place ?',
    reponse: 'Nous vous accompagnons dans les démarches : préparation du logement, dossier et visite. La décision revient toujours à l’organisme, et les questions d’impôt à votre comptable ou à l’administration fiscale.',
  },
];

export const sources = [
  { libelle: 'Ministère de l’Économie : règles et fiscalité de la location meublée de tourisme', href: 'https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mon-impot-sur-le-revenu/location-meublee-de-tourisme-quelles-sont-les-regles-respecter-pour-sa-residence' },
  { libelle: 'Légifrance : arrêté du 2 août 2010, normes et procédure de classement', href: 'https://www.legifrance.gouv.fr/loda/id/LEGITEXT000022719996' },
  { libelle: 'Atout France : questions fréquentes sur le classement des meublés', href: 'https://www.atout-france.fr/fr/classement/faq-meuble-de-tourisme' },
  { libelle: 'Direction générale des Entreprises : les meublés de tourisme', href: 'https://www.entreprises.gouv.fr/espace-entreprises/s-informer-sur-la-reglementation/les-meubles-de-tourisme' },
  { libelle: 'Ministère de l’Économie : la taxe de séjour', href: 'https://www.economie.gouv.fr/entreprises/gerer-sa-fiscalite-et-ses-impots/autres-impots-et-taxes/taxe-de-sejour-quelles-sont-les-obligations-des-hebergeurs' },
  { libelle: 'Hérault Tourisme : classement des meublés, tarifs et dossier', href: 'https://www.adt-herault.fr/accompagnements-je-cherche-a/s-engager-dans-une-demarche-qualite/mon-hebergement/meubles/' },
  { libelle: 'Hérault Tourisme : rapport d’activité 2025', href: 'https://www.adt-herault.fr/uploads/2026/04/ra-ht-2025-bat-final-compressed.pdf' },
];
