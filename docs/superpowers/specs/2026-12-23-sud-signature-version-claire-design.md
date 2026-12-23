# Sud Signature, version claire : design

Statut : direction « Tons clairs » choisie par le client sur maquette le 2026-12-23. Tout le site passe dans ce style,
avec l'interactivité poussée au maximum. Validation par Théo sur la maquette privée avant toute mise en ligne publique.

## Intention

Que le site paraisse premium, classe et professionnel, et qu'il réponde sous la main. Une seule idée porte tout :
**la lumière du Sud traverse une arche**. Elle suit la souris, le doigt et le défilement ; elle n'est jamais un décor gratuit.

Non-objectifs : nouvelle identité, nouveaux textes commerciaux, nouvelle dépendance, mise en ligne publique.
Ce qui serait un échec : lourdeur sur téléphone, effets qui cachent le texte, promesse de revenus, photos retouchées sur le fond.

## Approches étudiées

1. **Habiller l'existant** : couleurs et photos seulement. Rapide, mais ne répond pas à « pousser l'interactivité ».
2. **Bibliothèque d'animation (GSAP, Lenis)** : effets riches, mais poids, défilement détourné et nouvelle dépendance.
3. **CSS moderne et petits scripts** (retenue) : `animation-timeline`, transitions entre pages, `position: sticky`,
   un script commun pour la lumière. Sans prise en charge, sans JavaScript ou en mouvement réduit, tout reste lisible.

## Socle commun

- **Fond d'ouverture** : chaux vers sable, même dégradé sur toutes les pages, fondu vers la section suivante (`#f0e6d7`).
  L'espace de fondu de l'accueil est conservé tel quel : c'est une demande du client.
- **Photos** : lumière relevée et blancs réchauffés avec sharp, à la préparation. Couleur et lumière seulement.
- **Rayon** : tache de lumière inclinée derrière une arche. Son angle suit la souris, ou le défilement au doigt.
- **Lumière sous la main** : `data-lumiere` pose `--x` et `--y` ; arcades, cartes et bloc de nuit s'éclairent là où l'on pointe.
- **Fil de lecture** : filet champagne sous l'en-tête, qui avance avec la page.
- **Disque « Voir »** : suit la souris sur les grandes photos cliquables (ordinateur seulement, décoratif).
- **Texte qui s'encre** : les grandes phrases passent du sable à l'encre au défilement.

## Pages

| Page | Ce qui répond à la main |
|---|---|
| Accueil | Deux portes : l'une s'éclaire, l'autre s'efface ; la photo de la porte se déploie dans la page ouverte. Services : un signe plus/moins dit que chaque titre s'ouvre ; sur ordinateur la photo suit le service choisi, sur téléphone elle s'ouvre dans la ligne (rien de collé à l'écran). Logements en grand. Raisons : arcade éclairée. Carte : zoom par secteur. Avis : un à la fois, à faire glisser. |
| Services | Les photos s'empilent en arche au défilement ; chaque service s'ajoute à son étude, une barre récapitule et mène au formulaire prérempli. |
| Propriétaires | Méthode : le trait se remplit, l'étape atteinte s'allume. Étude : services choisis déjà cochés. |
| Logements | « Combien êtes-vous ? » éclaire les logements qui conviennent. |
| Fiche | Visite par pièce : un bouton par pièce, la visionneuse s'ouvre au bon endroit et dit où l'on est. |
| À propos | Portraits en arche éclairés, vision qui s'encre. |
| Contact, villes | Carte par secteur, repères éclairés. |
| Guides, légal | Même ouverture, mêmes composants ; les simulateurs restent tels quels. |

## Règles

- Le contenu reste dans le HTML, visible sans JavaScript ; ordre des sections du cahier inchangé.
- Mouvement réduit : états finaux d'emblée. Clavier : tout ce qui se survole se prend aussi au focus.
- Cibles de 44 px, contraste AA, aucun débordement de 320 à 1440 px.
- Une photo n'apparaît pas deux fois dans une page, ni sur plus de trois pages (hors cartes de logement).

## Choix faits seul

- Porte Propriétaires : séjour au canapé, comme sur la maquette ; la couverture de l'Appartement Travertin devient le coin repas.
- Formulaire d'étude : une question facultative de plus, « Ce que vous aimeriez nous confier ».
