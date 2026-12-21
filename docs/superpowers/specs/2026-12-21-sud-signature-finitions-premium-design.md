# Finitions premium et interactivité — design

Date : 2026-12-21 · Statut : demandé par l'utilisateur (« améliores le ! », « Corriges l'étape 3 oui »)
Source : audit UI/UX de la maquette (captures 390, 768, 1024, 1440 px) et *Cahier des charges* §2–3.

## Intention

Rendre la maquette plus premium et plus vivante **sans changer son identité** : mêmes couleurs (chaux, pierre, sable,
encre, champagne), mêmes polices (Marcellus, Jost, Allura), même mise en page, même motif d'arche. L'utilisateur a
écarté les trois pistes de refonte : on affine, on ne redessine pas.

Principe directeur : **l'arche s'ouvre**. Le mouvement raconte une seule idée, déjà présente dans l'ouverture de
l'accueil (les deux portes) : une arche se dessine, puis la lumière la remplit. On l'étend avec mesure au reste du site,
au lieu d'ajouter des fondus génériques sur chaque section.

## Corrections (étape 3 et audit)

| Défaut constaté | Correction |
|---|---|
| 700–1099 px : boutons d'en-tête étirés sur toute la largeur (2 rangées, 119 px) | En-tête sur une rangée : logo, boutons à leur taille, menu |
| La page défile derrière la visionneuse (molette : 21 → 621 px ; iPhone au doigt) | Défilement bloqué tant qu'une visionneuse ou le menu est ouvert |
| E-mail provisoire : sans JavaScript, `mailto:` vers un domaine non vérifié | Tant qu'il est provisoire, le lien mène au formulaire `/contact#ecrire` |
| Le bouton WhatsApp recouvre « Continuer », « Découvrir nos logements », le pied de page | Il s'efface quand un formulaire, l'appel final ou le pied de page est à l'écran, et sous le menu ou la visionneuse |
| « ? » et « : » rejetés seuls en début de ligne | Espaces insécables du français ajoutées au rendu (texte des pages et messages) |
| 768 px : « Pourquoi choisir » laisse un grand vide à droite de la photo | Intro en deux colonnes sur tablette |
| Emplacements d'avis en pointillés, d'aspect « fil de fer » | Cartes finies (filet plein), toujours signalées « à venir » |

Contrainte du cahier §3 : « Confier mon logement » et « Réserver » **restent visibles dans l'en-tête**. L'en-tête ne se
cache donc jamais au défilement. Sur téléphone, il se **compacte** : la rangée du logo glisse hors de l'écran, les deux
boutons et le menu restent (119 → 62 px).

## Effets et interactions

1. **Transitions entre pages** (View Transitions natives, sans bibliothèque) : fondu enchaîné de la page ; l'en-tête
   reste en place ; la photo d'une carte logement se déploie jusqu'à la première photo de sa fiche.
2. **Ouverture de l'accueil** : le logo s'écrit à l'encre (première page de la visite seulement), le titre apparaît
   dans un balayage de lumière, une arche champagne se trace autour de chaque porte puis la photo s'ouvre.
3. **Arches au défilement** : chaque photo en arche s'ouvre comme une porte la première fois qu'elle entre à l'écran ;
   à l'intérieur, la photo glisse légèrement plus lentement que la page (profondeur de fenêtre).
4. **Signature manuscrite** : « L'art de valoriser votre patrimoine. » s'écrit quand on l'atteint.
5. **Menu mobile** : une arche de nuit monte de bas en haut et couvre l'écran ; liens en Marcellus qui arrivent un à un ;
   raccourcis téléphone, WhatsApp, Instagram ; page bloquée derrière ; Échap et focus gérés.
6. **Carte du littoral** : le trait de côte et le Lez se dessinent, les communes apparaissent une à une ; survoler ou
   toucher une commune de la liste l'allume sur la carte (et inversement).
7. **Logements sur téléphone** : carrousel à faire glisser (la carte suivante dépasse), avec boutons précédent et suivant.
8. **Micro-interactions** : boutons remplis par une arche qui monte au survol, pression visible au toucher ;
   soulignés qui se tracent ; FAQ qui s'ouvre en douceur ; message bref qui glisse.
9. **Formulaire d'étude** : passage d'étape en glissé, barre de progression qui se remplit, coche qui se trace,
   état « Envoi en cours… » ; page Merci : l'arche se trace et la coche s'écrit (moment final du parcours).
10. **Visionneuse** : ouverture en fondu, photo qui suit le doigt, fondu entre deux photos.

## Garde-fous

- `prefers-reduced-motion: reduce` : aucun de ces mouvements (contenu immédiatement visible, transitions coupées).
- Sans JavaScript : tout le contenu reste visible (aucun état caché sans le script) ; si le script ne se charge pas
  dans les 3 s, les arches s'affichent quand même.
- Aucune nouvelle dépendance ; JavaScript léger, en amélioration progressive.
- Accessibilité : aucune violation axe sérieuse ou critique ; focus visible ; gestes doublés de boutons.
- Performance : pas de régression Lighthouse mobile notable (LCP, CLS).
- Le mouvement ne bloque jamais une action : liens et boutons utilisables pendant les animations.
