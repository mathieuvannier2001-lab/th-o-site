// Questions fréquentes. Encaissement des loyers et délai de réponse : précisés par Théo le 2026-12-21.
export type Question = { question: string; reponse: string };

export const faqProprietaires: Question[] = [
  {
    question: 'Comment se déroule l’étude personnalisée ?',
    reponse: 'Vous nous présentez votre logement avec le formulaire. Nous vous recontactons sous 24 à 48 h pour en parler, puis nous organisons une visite afin de vous proposer un accompagnement adapté. Aucun chiffre n’est avancé avant d’avoir vu le logement.',
  },
  {
    question: 'Qui encaisse les loyers ?',
    reponse: 'Vous, directement. Airbnb et Booking.com vous versent les loyers, nous ne les encaissons jamais à votre place. Notre commission et les frais de ménage sont réglés par la plateforme ou vous sont facturés, selon ce que nous convenons ensemble.',
  },
  {
    question: 'Pourquoi faire classer mon meublé de tourisme ?',
    reponse: 'Le classement, de une à cinq étoiles, renseigne les voyageurs sur le niveau de confort et peut ouvrir droit à des avantages fiscaux selon votre situation. Nous vous accompagnons dans les démarches ; votre comptable ou l’administration fiscale vous confirme ce qui s’applique à votre cas.',
  },
  {
    question: 'Puis-je continuer à profiter de mon logement ?',
    reponse: 'Oui. Vous indiquez les dates que vous souhaitez garder pour vous et nous en tenons compte dans le calendrier.',
  },
  {
    question: 'Qui s’occupe de l’arrivée des voyageurs ?',
    reponse: 'Nous organisons les arrivées et les départs selon les modalités convenues avec vous : accueil en personne ou arrivée autonome.',
  },
  {
    question: 'Quelles démarches avant de louer mon logement ?',
    reponse: 'La location de meublés de tourisme est encadrée : déclaration, numéro d’enregistrement obligatoire dans toutes les communes depuis mai 2026, règles différentes pour une résidence principale ou secondaire. Lors de l’étude, nous faisons le point avec vous sur les démarches qui concernent votre logement.',
  },
];

export const faqMontpellier: Question[] = [
  {
    question: 'Intervenez-vous dans tout Montpellier ?',
    reponse: 'Oui, et dans les communes alentour, ainsi qu’autour de Nîmes et d’Alès. Indiquez la ville et le type de votre logement dans le formulaire d’étude : nous vous confirmons si nous pouvons l’accompagner.',
  },
  {
    question: 'Qui loue un logement en courte durée à Montpellier ?',
    reponse: 'Montpellier accueille des voyageurs toute l’année : séjours professionnels et congrès, familles en visite, étudiants et vacanciers qui profitent de la ville comme des plages voisines.',
  },
  {
    question: 'Quelles démarches pour louer un meublé de tourisme à Montpellier ?',
    reponse: 'Les règles dépendent de votre situation (résidence principale ou secondaire) et de la réglementation locale en vigueur. Lors de l’étude, nous faisons le point avec vous sur les démarches à effectuer auprès de la Ville.',
  },
];
