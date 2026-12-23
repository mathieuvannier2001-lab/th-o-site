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
    reponse: 'La location de meublés de tourisme est encadrée : déclaration en mairie, numéro d’enregistrement à afficher sur les annonces lorsque la commune en délivre un, règles différentes pour une résidence principale ou secondaire. Lors de l’étude, nous faisons le point avec vous sur les démarches qui concernent votre logement.',
  },
];
