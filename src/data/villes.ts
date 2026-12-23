// Pages locales. Faits vérifiés le 2026-12-23 : Insee (recensement 2023), villes de Lunel et de Nîmes,
// SNCF, Hérault Tourisme, offices de tourisme de Palavas et d'Uzès, plateformes de taxe de séjour des communes.
// Aucune promesse de revenus.
import apCoinRepasSejour from '../assets/logements/appartement/coin-repas-sejour.jpg';
import { ambiance } from './credits';
import type { Question } from './faq';
import { site } from './site';

type Bloc = { titre: string; lead: string };

export type Ville = {
  nom: string;
  slug: string;
  title: string;
  description: string;
  titre: string;
  intro: string;
  /** Sans image, la page s'ouvre sur la carte de la zone. */
  image?: { src: ImageMetadata; alt: string; position?: string; legende?: string };
  reperes: Bloc & { items: { nom: string; texte: string }[] };
  services: Bloc;
  zone: Bloc;
  faq: { titre: string; questions: Question[] };
  cta: { titre: string; texte: string };
};

export const montpellier: Ville = {
  nom: 'Montpellier',
  slug: 'conciergerie-montpellier',
  title: 'Conciergerie Airbnb à Montpellier | Sud Signature',
  description: 'Conciergerie Airbnb à Montpellier : annonces, accueil, ménage et linge. Et les règles 2026 : 90 jours, autorisation, numéro d’enregistrement.',
  titre: 'Conciergerie Airbnb à Montpellier',
  intro: 'Sud Signature accompagne les propriétaires montpelliérains dans la gestion de leur location courte et moyenne durée : annonces, réservations, accueil des voyageurs, ménage et linge.',
  image: { src: ambiance.comedie.src, alt: ambiance.comedie.alt, legende: `Photo d’ambiance : ${ambiance.comedie.auteur}, Unsplash` },
  reperes: {
    titre: 'Louer en courte durée à Montpellier',
    lead: 'Chaque quartier a ses atouts et ses voyageurs : nous en tenons compte pour présenter votre logement.',
    items: [
      { nom: 'L’Écusson', texte: 'Le centre historique, ses ruelles et ses hôtels particuliers, à deux pas de la place de la Comédie.' },
      { nom: 'Antigone', texte: 'Le quartier néoclassique dessiné par Ricardo Bofill, entre la Comédie et les berges du Lez.' },
      { nom: 'Port Marianne', texte: 'Un quartier contemporain au bord du Lez, avec son architecture signée et ses espaces verts.' },
      { nom: 'Les Arceaux', texte: 'Au pied de l’aqueduc Saint-Clément, un quartier vivant connu pour son marché.' },
      { nom: 'Hôpitaux et facultés', texte: 'Au nord de la ville, des séjours utiles plus que touristiques : proches de patients, étudiants, intervenants de passage.' },
    ],
  },
  services: { titre: 'Nos services à Montpellier', lead: 'Vous vivez dans le logement une partie de l’année, ou jamais : nous adaptons ce que nous prenons en charge.' },
  zone: { titre: 'Montpellier et ses alentours', lead: 'Notre siège est à Lunel, à un quart d’heure environ de Montpellier en train. Nous intervenons aussi à Mauguio, Palavas-les-Flots et La Grande-Motte.' },
  faq: {
    titre: 'Questions des propriétaires montpelliérains',
    questions: [
      {
        question: 'Intervenez-vous dans tout Montpellier ?',
        reponse: 'Oui, et dans les communes alentour, ainsi qu’autour de Nîmes et d’Alès. Indiquez la ville et le type de votre logement dans le formulaire d’étude : nous vous confirmons si nous pouvons l’accompagner.',
      },
      {
        question: 'Qui loue un logement en courte durée à Montpellier ?',
        reponse: 'Montpellier accueille des voyageurs toute l’année : séjours professionnels et congrès, familles en visite, étudiants et vacanciers qui profitent de la ville comme des plages voisines.',
      },
      {
        question: 'Combien de jours par an peut-on louer sa résidence principale à Montpellier ?',
        reponse: '90 jours par année civile au plus, depuis le 1er janvier 2026. Concentrer ces nuits sur vos vacances et sur les grands rendez-vous de la ville permet de mieux les utiliser.',
      },
      {
        question: 'Peut-on encore louer une résidence secondaire à des voyageurs ?',
        reponse: 'Oui, à condition d’obtenir une autorisation de changement d’usage avant la première location. Son type et sa durée dépendent du propriétaire et de l’adresse, avec un quota dans une partie de la ville. Renseignez-vous auprès de la Ville avant d’acheter ou de meubler un logement dans ce but.',
      },
      {
        question: 'Comment obtenir le numéro d’enregistrement ?',
        reponse: 'La demande se fait en ligne, sur le site de la taxe de séjour de la Métropole. À Montpellier, il est obligatoire pour une résidence principale comme pour une résidence secondaire. Le numéro doit figurer sur toutes vos annonces, quel que soit le site.',
      },
      {
        question: 'Et si mon logement ne peut pas être loué à la nuit ?',
        reponse: 'Une location de plusieurs mois peut être une autre piste. Le bail mobilité, par exemple, dure d’un à dix mois et s’adresse surtout aux étudiants, aux stagiaires et aux salariés en mission. Nous en parlons avec vous et, si un bail est nécessaire, nous vous orientons vers un professionnel habilité à le rédiger.',
      },
    ],
  },
  cta: { titre: 'Votre logement à Montpellier mérite le meilleur accueil.', texte: 'Présentez-nous votre bien : nous vous proposons un accompagnement adapté.' },
};

export const lunel: Ville = {
  nom: 'Lunel',
  slug: 'conciergerie-lunel',
  title: 'Conciergerie à Lunel : location saisonnière | Sud Signature',
  description: 'Conciergerie basée à Lunel : Sud Signature gère votre location saisonnière, des annonces au ménage, comme elle le fait déjà dans le centre historique.',
  titre: 'Conciergerie de location saisonnière à Lunel',
  intro: 'Sud Signature a son siège à Lunel et y gère déjà deux logements dans le centre historique. Confiez-nous le vôtre : annonces, réservations, accueil des voyageurs, ménage et linge.',
  image: { src: apCoinRepasSejour, alt: 'Coin repas et séjour de l’Appartement Travertin, dans le centre historique de Lunel', legende: 'L’Appartement Travertin, à Lunel' },
  reperes: {
    titre: 'Pourquoi les voyageurs s’arrêtent à Lunel',
    lead: 'Entre Montpellier, Nîmes et la mer, la ville est à la fois une étape et un point de départ.',
    items: [
      { nom: 'Le centre historique', texte: 'Un cœur de ville piéton : le passage des Caladons, la tour des Prisons, l’église Notre-Dame-du-Lac et, juste en face, le musée Médard et ses livres anciens.' },
      { nom: 'Les arènes', texte: 'Des courses camarguaises et, chaque mois de juillet, la Pescalune : la grande fête de Lunel, avec ses abrivados et ses bandidos.' },
      { nom: 'La gare', texte: 'Montpellier et Nîmes sont chacune à un quart d’heure environ en TER : pratique pour un déplacement professionnel ou un séjour sans voiture.' },
      { nom: 'La mer et les environs', texte: 'La Grande-Motte est à 16 km par la route. Tout près, à Villetelle, se visite le site archéologique d’Ambrussum.' },
    ],
  },
  services: { titre: 'Ce que nous prenons en charge à Lunel', lead: 'Tout ou partie de la gestion, selon ce que vous souhaitez garder.' },
  zone: { titre: 'Des voisins, au sens propre', lead: `Notre siège est au ${site.adresse.affichage}. De là, nous rejoignons aussi bien Montpellier et Nîmes que le bord de mer.` },
  faq: {
    titre: 'Questions des propriétaires lunellois',
    questions: [
      {
        question: 'Venez-vous voir le logement avant de vous engager ?',
        reponse: 'Oui, toujours. Après votre demande, nous vous recontactons sous 24 à 48 h, puis nous fixons une visite. Nous ne recevons pas au siège : c’est nous qui venons chez vous.',
      },
      {
        question: 'Un studio ou un petit appartement peut-il convenir ?',
        reponse: 'Oui. Nous gérons à Lunel un studio pour deux personnes et un appartement d’une chambre. L’emplacement, l’état du logement et sa facilité d’accès comptent autant que sa surface.',
      },
      {
        question: 'Qui séjourne à Lunel ?',
        reponse: 'Des visiteurs de passage pour une ou deux nuits, des vacanciers qui rayonnent entre Montpellier, Nîmes et la Camargue, des professionnels en déplacement et, en juillet, le public de la Pescalune.',
      },
      {
        question: 'Quelles démarches pour louer un meublé de tourisme à Lunel ?',
        reponse: 'Le logement se déclare à la mairie de Lunel. Si un numéro d’enregistrement vous est délivré, il doit figurer sur chaque annonce. En copropriété, relisez aussi le règlement de l’immeuble. Nous faisons le point avec vous lors de l’étude.',
      },
    ],
  },
  cta: { titre: 'Un logement à Lunel ? Parlons-en entre voisins.', texte: 'Décrivez-nous votre bien en quelques lignes : nous vous répondons sous 24 à 48 h.' },
};

export const grandeMotte: Ville = {
  nom: 'La Grande-Motte',
  slug: 'conciergerie-la-grande-motte',
  title: 'Conciergerie à La Grande-Motte | Sud Signature',
  description: 'Conciergerie à La Grande-Motte : Sud Signature loue et entretient votre appartement entre vos séjours, des annonces à l’accueil, du ménage au linge.',
  titre: 'Conciergerie Airbnb à La Grande-Motte',
  intro: 'Un studio près de la plage, un appartement avec vue sur le port : Sud Signature s’occupe de votre location saisonnière à La Grande-Motte, même quand vous êtes loin.',
  image: { src: ambiance.grandeMotte.src, alt: ambiance.grandeMotte.alt, legende: `Photo d’ambiance : ${ambiance.grandeMotte.auteur}, Unsplash` },
  reperes: {
    titre: 'Une station, plusieurs façons d’y séjourner',
    lead: 'La Grande-Motte a été imaginée par l’architecte Jean Balladur. Depuis 2010, toute la ville porte le label Patrimoine du XXe siècle.',
    items: [
      { nom: 'Le Levant', texte: 'Le quartier des célèbres pyramides, où les premiers estivants se sont installés en 1968.' },
      { nom: 'Le Couchant', texte: 'Des immeubles aux lignes courbes, construits à partir de 1979, dans un quartier plus résidentiel.' },
      { nom: 'Le port', texte: 'Les quais et les terrasses, pour les plaisanciers comme pour les promeneurs du soir.' },
      { nom: 'L’étang du Ponant', texte: 'Un plan d’eau creusé en 1966, apprécié des amateurs de sports nautiques.' },
    ],
  },
  services: { titre: 'De la première photo au dernier drap', lead: 'Six savoir-faire pour que votre appartement soit prêt à chaque arrivée, sans que vous ayez à faire la route.' },
  zone: { titre: 'Le littoral, autour de la station', lead: 'Notre siège est à Lunel, à 16 km. Nous intervenons aussi à Palavas-les-Flots, Mauguio et Aigues-Mortes.' },
  faq: {
    titre: 'Questions des propriétaires grand-mottois',
    questions: [
      {
        question: 'J’habite loin : comment cela se passe-t-il ?',
        reponse: 'Le premier échange se fait par téléphone ou par e-mail, puis nous convenons ensemble d’une visite de l’appartement. Ensuite, vous suivez vos réservations à distance et gardez un seul interlocuteur.',
      },
      {
        question: 'Peut-on louer à La Grande-Motte hors saison ?',
        reponse: 'La demande est la plus forte l’été, mais la station vit aussi le reste de l’année : week-ends, événements du palais des congrès Jean Balladur, séjours près de Montpellier, à moins de 20 km. Après la visite, nous vous dirons franchement ce qu’il est raisonnable d’en attendre.',
      },
      {
        question: 'Ma résidence est en copropriété : est-ce un problème ?',
        reponse: 'Pas forcément, mais il faut vérifier avant de publier une annonce. Le règlement de copropriété peut encadrer ou interdire la location touristique : gardez-le à portée de main pour notre premier échange.',
      },
      {
        question: 'Quelles démarches pour louer un meublé à La Grande-Motte ?',
        reponse: 'Tout meublé de tourisme se déclare en mairie. Fin 2026, la commune n’appliquait pas encore le numéro d’enregistrement, qu’un service national doit étendre à toute la France en 2027. Nous vérifions avec vous la règle en vigueur au moment de votre projet.',
      },
    ],
  },
  cta: { titre: 'Votre appartement à La Grande-Motte, entre de bonnes mains.', texte: 'Dites-nous quand vous l’occupez et quand il est libre : nous vous proposons une organisation.' },
};

export const nimes: Ville = {
  nom: 'Nîmes',
  slug: 'conciergerie-nimes',
  title: 'Conciergerie Airbnb à Nîmes | Sud Signature',
  description: 'Conciergerie Airbnb à Nîmes : Sud Signature gère votre location courte ou moyenne durée, de l’Écusson aux Jardins de la Fontaine, toute l’année.',
  titre: 'Conciergerie Airbnb à Nîmes',
  intro: 'Un appartement dans l’Écusson, un pied-à-terre près des Jardins de la Fontaine : Sud Signature gère votre location courte ou moyenne durée à Nîmes, de l’annonce au départ des voyageurs.',
  reperes: {
    titre: 'Louer en courte durée à Nîmes',
    lead: 'Le centre se découvre à pied : l’adresse compte, et chaque quartier a son public.',
    items: [
      { nom: 'L’Écusson', texte: 'Le centre ancien, autour des arènes et de la Maison Carrée. Idéal pour tout faire à pied, et animé le soir.' },
      { nom: 'Les Jardins de la Fontaine', texte: 'Un quartier calme et recherché, au pied de la tour Magne et de jardins aménagés au XVIIIe siècle.' },
      { nom: 'Gambetta et Richelieu', texte: 'Aux portes de l’Écusson, des quartiers vivants, avec leurs commerces et de nombreuses petites surfaces.' },
      { nom: 'Jean-Jaurès', texte: 'Un secteur central et plus tranquille, pratique pour les familles.' },
    ],
  },
  services: { titre: 'Nos services pour votre logement nîmois', lead: 'Vous choisissez ce que vous nous confiez, nous coordonnons le reste.' },
  zone: { titre: 'Nîmes et les villes voisines', lead: 'Notre siège est à Lunel, à un quart d’heure environ de Nîmes en train. Nous intervenons aussi à Sommières, Uzès et Aigues-Mortes.' },
  faq: {
    titre: 'Questions des propriétaires nîmois',
    questions: [
      {
        question: 'Votre siège est à Lunel : intervenez-vous vraiment à Nîmes ?',
        reponse: 'Oui, Nîmes fait partie de notre zone. Nous organisons les arrivées, le ménage et le linge selon ce que nous convenons ensemble : accueil en personne ou arrivée autonome.',
      },
      {
        question: 'Vaut-il mieux louer seulement pendant les ferias ?',
        reponse: 'C’est possible, mais les ferias ne durent que quelques jours par an. La ville attire aussi pour son patrimoine et les déplacements professionnels. Nous préparons avec vous un calendrier et des prix différents selon les périodes.',
      },
      {
        question: 'Location de quelques nuits ou de plusieurs semaines ?',
        reponse: 'Nous gérons la courte et la moyenne durée. Le bon équilibre dépend de votre logement, des dates que vous gardez pour vous et des règles qui s’appliquent à votre situation.',
      },
      {
        question: 'Quelles démarches pour louer un meublé de tourisme à Nîmes ?',
        reponse: 'La Ville de Nîmes propose une déclaration en ligne, qui donne un numéro à faire figurer sur vos annonces. Une résidence principale ne peut pas être louée plus de 120 jours par an, plafond qu’une commune peut abaisser à 90. Nous vérifions avec vous la règle en vigueur.',
      },
    ],
  },
  cta: { titre: 'Un logement à Nîmes à faire vivre toute l’année ?', texte: 'Présentez-le-nous : nous revenons vers vous sous 24 à 48 h pour en parler.' },
};

export const palavas: Ville = {
  nom: 'Palavas-les-Flots',
  slug: 'conciergerie-palavas-les-flots',
  title: 'Conciergerie à Palavas-les-Flots | Sud Signature',
  description: 'Conciergerie à Palavas-les-Flots : Sud Signature prépare, loue et entretient votre studio ou appartement de bord de mer, en saison et hors saison.',
  titre: 'Conciergerie Airbnb à Palavas-les-Flots',
  intro: 'Un studio à deux pas du sable, un appartement sur le canal : Sud Signature prend en charge votre location saisonnière à Palavas, de l’annonce au dernier coup de balai.',
  image: { src: ambiance.palavasCouchant.src, alt: ambiance.palavasCouchant.alt, legende: `Photo d’ambiance : ${ambiance.palavasCouchant.auteur}, Unsplash` },
  reperes: {
    titre: 'Deux rives, un canal et la mer',
    lead: 'À Palavas-les-Flots, un logement sur deux est une résidence secondaire (Insee, recensement 2023). Tous n’offrent pas le même séjour.',
    items: [
      { nom: 'Rive gauche', texte: 'Le cœur du village : ses ruelles, ses boutiques et les terrasses des quais. On y vient pour l’ambiance et pour tout faire à pied.' },
      { nom: 'Rive droite', texte: 'Le port de plaisance et le phare de la Méditerranée, un ancien château d’eau devenu belvédère, avec vue à 360 degrés.' },
      { nom: 'Les plages', texte: 'Environ 7 km de sable fin de part et d’autre du canal, des Roquilles au Prévost.' },
      { nom: 'Les étangs', texte: 'Derrière la station, des zones naturelles protégées, pour les promeneurs et les amateurs d’oiseaux.' },
    ],
  },
  services: { titre: 'Votre logement prêt, même un samedi d’août', lead: 'Quand les départs et les arrivées se suivent le même jour, l’organisation fait tout.' },
  zone: { titre: 'Palavas et les communes voisines', lead: 'Notre siège est à Lunel. Notre zone couvre aussi Mauguio, Montpellier, La Grande-Motte et Aigues-Mortes.' },
  faq: {
    titre: 'Questions des propriétaires palavasiens',
    questions: [
      {
        question: 'Je veux garder mon logement en août : est-ce possible ?',
        reponse: 'Oui. Vous réservez vos semaines avant l’ouverture du calendrier. Sachez seulement que juillet et août sont les mois les plus demandés : nous regardons avec vous ce que cela change pour le reste de l’année.',
      },
      {
        question: 'Mon studio est petit : est-ce un frein ?',
        reponse: 'Pas en bord de mer, où l’on vit beaucoup dehors. Un bon couchage, des rangements et une description honnête de la surface comptent davantage que quelques mètres carrés.',
      },
      {
        question: 'Les voyageurs peuvent-ils venir sans voiture ?',
        reponse: 'Oui. La ligne 3 du tramway relie Montpellier à Pérols, puis un bus rejoint Palavas. Nous conseillons d’expliquer ce trajet dans l’annonce : il rassure ceux qui arrivent en train.',
      },
      {
        question: 'Quelles démarches pour louer un meublé à Palavas-les-Flots ?',
        reponse: 'Le logement se déclare auprès de la commune, dont le service de la taxe de séjour se trouve à l’office de tourisme. Si un numéro d’enregistrement vous est remis, il doit apparaître sur vos annonces. Pour une résidence secondaire, demandez aussi en mairie si une autorisation est nécessaire.',
      },
    ],
  },
  cta: { titre: 'Et si votre logement de Palavas servait aussi quand vous n’y êtes pas ?', texte: 'Donnez-nous l’adresse et les semaines que vous gardez : nous revenons vers vous sous 24 à 48 h.' },
};

export const uzes: Ville = {
  nom: 'Uzès',
  slug: 'conciergerie-uzes',
  title: 'Conciergerie à Uzès : gîtes et maisons | Sud Signature',
  description: 'Conciergerie à Uzès : Sud Signature gère votre appartement, maison de village ou gîte en location saisonnière, de l’accueil au ménage et au linge.',
  titre: 'Conciergerie de location saisonnière à Uzès',
  intro: 'Un appartement près de la place aux Herbes, une maison de village, un gîte dans la campagne : Sud Signature vous aide à recevoir des voyageurs à Uzès sans tout porter seul.',
  reperes: {
    titre: 'Ce que l’on vient chercher à Uzès',
    lead: 'Une ville d’art et d’histoire à taille humaine, que l’on parcourt à pied et où l’on aime prendre son temps.',
    items: [
      { nom: 'La place aux Herbes', texte: 'Ses arcades, ses terrasses et ses marchés : le cœur de la ville, et l’adresse que les voyageurs regardent en premier.' },
      { nom: 'Le Duché', texte: 'Le château des ducs d’Uzès, qui se visite. En 1565, la ville est devenue le premier duché de France.' },
      { nom: 'La tour Fenestrelle', texte: 'Le clocher rond de la cathédrale, seul de son genre connu en France pour l’époque romane.' },
      { nom: 'La vallée de l’Eure', texte: 'En contrebas du parc du Duché, une promenade au vert à deux pas des rues anciennes.' },
      { nom: 'Le pont du Gard', texte: 'Relié à Uzès par les bus régionaux liO : un but d’excursion tout trouvé.' },
    ],
  },
  services: { titre: 'Ce que nous pouvons gérer pour vous à Uzès', lead: 'Une maison demande plus qu’un studio. Nous définissons ensemble la liste des tâches, puis qui fait quoi.' },
  zone: { titre: 'Entre Nîmes, Alès et le pont du Gard', lead: 'Notre siège est à Lunel et notre zone s’étend dans le Gard : Nîmes, Sommières, Alès, Anduze et Uzès.' },
  faq: {
    titre: 'Questions des propriétaires uzétiens',
    questions: [
      {
        question: 'Uzès est loin de votre siège : comment vous organisez-vous ?',
        reponse: 'C’est le premier point que nous abordons. Selon le logement et le nombre de séjours prévus, nous vous disons dès le premier échange si nous pouvons assurer les arrivées, le ménage et le linge dans de bonnes conditions.',
      },
      {
        question: 'Gérez-vous aussi les gîtes et les maisons à la campagne ?',
        reponse: 'Nous étudions chaque demande. Indiquez-nous la surface, le nombre de couchages, la présence d’un jardin ou d’une piscine et les personnes qui s’en occupent déjà : l’étude part de là.',
      },
      {
        question: 'Faut-il louer à la nuit ou à la semaine ?',
        reponse: 'Un appartement du centre se prête aux séjours de deux ou trois nuits. Une grande maison se loue souvent plus longtemps, avec moins de ménages et moins d’allées et venues. La durée minimale peut changer selon la saison.',
      },
      {
        question: 'Quelles démarches pour louer un meublé de tourisme à Uzès ?',
        reponse: 'Le logement se déclare en mairie, et la taxe de séjour dépend de la communauté de communes Pays d’Uzès. Fin 2026, sa plateforme indiquait que le numéro d’enregistrement ne s’appliquait pas encore à la commune. Un service national doit changer cela en 2027.',
      },
    ],
  },
  cta: { titre: 'Une maison à Uzès, et trop peu de temps pour elle ?', texte: 'Racontez-nous le lieu et ce que vous aimeriez déléguer : nous vous répondons sous 24 à 48 h.' },
};
