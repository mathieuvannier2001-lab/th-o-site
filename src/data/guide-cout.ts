// Guide du coût d'une conciergerie. Prix du marché relevés le 2026-12-23 sur les sources listées en bas de page.
// Aucun tarif de Sud Signature ici : il est donné au propriétaire après l'étude.
import type { Question } from './faq';

export const guideCout = {
  chemin: '/tarif-conciergerie-airbnb',
  libelle: 'Guide des tarifs',
  title: 'Tarif conciergerie Airbnb : commission et calculateur',
  description: 'Commission, TVA, ménage, frais de plateforme : calculez ce qu’il vous reste vraiment et comparez les tarifs de conciergerie Airbnb sans mauvaise surprise.',
  titre: 'Combien coûte une conciergerie Airbnb ?',
  intro: 'Le plus souvent, entre 15 et 30 % des loyers. Mais deux commissions de 20 % peuvent coûter un prix très différent. Voici comment lire un tarif, le calculer et le comparer.',
  verifieLe: '2026-12-23',
};

export const essentiel = [
  { nom: '15 à 30 %', texte: 'C’est la commission courante en France pour une gestion complète, le plus souvent entre 20 et 25 %. Autour de Montpellier, des conciergeries affichent de 15 % hors taxes à 25 %.' },
  { nom: 'La base', texte: 'Le taux s’applique au prix payé par le voyageur ou à la somme versée par la plateforme. La seconde base est plus petite : à taux égal, vous payez moins.' },
  { nom: 'La TVA', texte: '20 % hors taxes, c’est 24 % à payer. Une conciergerie qui ne facture pas de TVA doit aussi vous le dire.' },
  { nom: 'La plateforme', texte: 'Ses frais s’ajoutent à ceux de la conciergerie. Airbnb prélève 15,5 % à la plupart des hôtes, TVA en plus. Chez Booking.com, le taux va de 10 à 25 % selon le logement et sa situation.' },
];

/** Exemple du tableau et valeurs de départ du calculateur. */
export const exemple = { loyers: 1000, taux: 20, plateforme: 18.6 };

export const postes = [
  { poste: 'Annonce, calendrier et messages', usage: 'Dans la commission' },
  { poste: 'Arrivées et départs', usage: 'Dans la commission, parfois en option pour un accueil en personne' },
  { poste: 'Ménage et linge', usage: 'Le plus souvent à part, payés par le voyageur avec les frais de ménage' },
  { poste: 'Mise en service : photos, création de l’annonce', usage: 'Offerte ou facturée une fois, souvent de 200 à 600 €' },
  { poste: 'Produits d’accueil et consommables', usage: 'Variable : à faire préciser' },
  { poste: 'Réparations et remplacements', usage: 'À votre charge, avec votre accord au-delà d’un montant à fixer' },
];

export const questionsASigner = [
  { nom: 'La base', texte: 'La commission porte-t-elle sur le prix payé par le voyageur ou sur la somme versée ? Les frais de ménage sont-ils compris dedans ?' },
  { nom: 'Les taxes', texte: 'Le prix est-il hors taxes ou TVA comprise ?' },
  { nom: 'Le ménage', texte: 'Qui paie le ménage et le linge, et combien par séjour ? Que se passe-t-il si vous utilisez vous-même le logement ?' },
  { nom: 'Les frais fixes', texte: 'Y a-t-il des frais d’entrée, un abonnement ou un minimum à payer les mois sans réservation ?' },
  { nom: 'Les loyers', texte: 'Qui les encaisse ? Une conciergerie qui reçoit les loyers à votre place doit avoir une carte professionnelle.' },
  { nom: 'Les dépenses', texte: 'À partir de quel montant votre accord est-il demandé avant une réparation ?' },
  { nom: 'La sortie', texte: 'Quelle est la durée du contrat, quel est le préavis et à qui appartiennent l’annonce et ses avis ?' },
];

export const faqCout: Question[] = [
  {
    question: 'Quel est le tarif de Sud Signature ?',
    reponse: 'Il dépend du logement et des services que vous retenez. Nous vous le donnons par écrit après l’étude et la visite, avec sa base de calcul et ce qui reste à votre charge. Vous décidez ensuite.',
  },
  {
    question: 'Commission ou forfait mensuel : que choisir ?',
    reponse: 'La commission suit vos réservations : un mois calme coûte peu. Le forfait est dû même sans voyageur, mais il peut être avantageux pour un logement très occupé. Comparez les deux sur une année entière, mois creux compris.',
  },
  {
    question: 'Une conciergerie est-elle rentable ?',
    reponse: 'Cela dépend de vos loyers, de vos charges et du temps que vous y passez aujourd’hui. Partez de vos chiffres réels, retirez les frais de la plateforme et la commission, puis comparez avec ce que vous coûte la gestion en direct. Méfiez-vous d’un revenu annoncé sans avoir vu le logement.',
  },
  {
    question: 'La commission est-elle déductible des impôts ?',
    reponse: 'Au régime réel, les frais de gestion font partie des charges, avec une limite si vous occupez aussi le logement. Au micro-BIC, rien ne se déduit en plus : l’abattement est réputé couvrir vos frais. Votre comptable ou l’administration fiscale vous confirme ce qui s’applique à votre cas.',
  },
  {
    question: 'Qui paie les frais de ménage ?',
    reponse: 'En général le voyageur, car ils figurent sur l’annonce en plus du prix des nuits. Vérifiez que le montant couvre bien le ménage et le linge, sinon la différence est pour vous.',
  },
  {
    question: 'Les loyers passent-ils par la conciergerie ?',
    reponse: 'Pas chez nous : Airbnb et Booking.com vous les versent directement. Notre commission et le ménage sont réglés par la plateforme ou vous sont facturés, selon ce que nous convenons ensemble.',
  },
];

export const sources = [
  { libelle: 'Airbnb : les frais de service des hôtes (en anglais)', href: 'https://www.airbnb.com/resources/hosting-homes/a/how-much-does-airbnb-charge-hosts-288' },
  { libelle: 'Booking.com : la commission des hébergements (en anglais)', href: 'https://partnerhelp.booking.com/hc/en-us/articles/212708929-How-much-commission-do-I-pay-' },
  { libelle: 'Lodgify : combien coûte une conciergerie Airbnb', href: 'https://www.lodgify.com/blog/fr/tarifs-conciergerie-airbnb/' },
  { libelle: 'JeDéclareMonMeublé : les tarifs des conciergeries', href: 'https://www.jedeclaremonmeuble.com/conciergerie-airbnb/' },
  { libelle: 'Administration fiscale : loueurs en meublé non professionnels', href: 'https://www.impots.gouv.fr/sites/default/files/media/3_Documentation/depliants/nid_4011_gp_178.pdf' },
  { libelle: 'Administration fiscale : les régimes d’imposition', href: 'https://www.impots.gouv.fr/particulier/les-regimes-dimposition' },
];
