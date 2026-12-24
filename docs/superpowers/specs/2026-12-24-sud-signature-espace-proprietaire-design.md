# Planning d'exemple et espace propriétaire : design

Statut : demandé le 2026-12-24 (« prévois l'emplacement fictif du planning intégré pour montrer à Théo, prépares la partie
propriétaire »). Sur la **maquette privée seulement** : rien de fictif ne doit atteindre le site public.

## Intention

Que Théo voie et essaie deux choses avant qu'elles soient réelles : le calendrier à sa place sur une fiche logement, et
l'espace où un propriétaire suit son bien. Les deux partagent le même planning, pour montrer le lien entre eux : une date
que le propriétaire se réserve devient « occupée » sur la fiche.

Non-objectifs : connexion réelle, base de données, réservation directe, encaissement.
Ce qui serait un échec : une donnée fictive prise pour vraie, un revenu promis, un faux formulaire de connexion.

## Approches étudiées

1. **Captures ou page figée** : rapide, mais Théo ne peut rien essayer.
2. **Vrai espace avec connexion** : prématuré. Il dépend du logiciel de calendrier de Théo, qui a peut-être déjà le sien.
3. **Exemple qui fonctionne** (retenue) : vrais composants, données fictives calées sur la semaine en cours, rien d'envoyé.
   Le calendrier est le composant définitif ; seul son contenu changera.

## Règles

- `src/data/exemple.ts` porte toutes les données fictives. Il n'est lu que si `lancement` est faux (`src/lib/mode.ts`).
- Un vrai calendrier relié prend toujours la place de l'exemple.
- « Exemple, données fictives » reste visible près de chaque bloc concerné.
- Aucun montant de loyer : Airbnb et Booking.com paient le propriétaire directement, et on ne promet aucun revenu.
- Page hors des moteurs et du plan du site, absente du site public (404), sans lien public vers elle.

## Espace propriétaire (`/proprietaires/mon-espace`)

Un bonjour, une phrase qui dit où en est le logement, puis : planning (nuits des voyageurs, dates du propriétaire, choix de
ses propres dates), prochaines arrivées et départs, arcade des nuits réservées par mois, carnet du logement, accord à donner,
documents, contacts. À la fin, les points à décider avec Théo. Élément signature : **l'arcade des mois**, une arche par mois
qui se remplit avec les nuits réservées.

Sur `/proprietaires`, une section d'aperçu mène à l'exemple.

## À décider avec Théo

Logiciel de calendrier et espace propriétaire éventuel ; accès par lien reçu par e-mail ; affichage ou non des montants ;
qui remplit le carnet, et à partir de quelle somme l'accord du propriétaire est demandé.
