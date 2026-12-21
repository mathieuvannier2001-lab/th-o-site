# Maquette du site Sud Signature — design

Date : 2026-12-21 · Statut : validé (« go ») · Source : *Cahier des charges du site internet Sud Signature* (9 p.)

## Intention

Produire une maquette cliquable et responsive du site de la conciergerie Sud Signature (Montpellier et alentours),
à envoyer par e-mail à Théo (Sud Signature) pour valider l'accueil et les pages types (cahier §10).
La maquette est construite avec la technologie du futur site (Astro) : une fois validée, elle devient le site, elle n'est pas jetée.

Deux parcours à ne jamais confondre (cahier §5) :
- **Propriétaire** : comprendre l'offre en moins de 10 secondes, puis demander une étude.
- **Voyageur** : trouver un logement, puis atteindre le bon lien de réservation (Airbnb / Booking).

## Objectifs

- Respect du cahier : arborescence (§3), contenus (§4), liens (§5), SEO de base (§7), exigences techniques (§8).
- Pensé mobile d'abord, rapide (images optimisées, polices auto-hébergées, peu de JavaScript).
- Rendu premium « Lumière du Sud » : élégant, épuré, lumineux.
- Formulaires réellement fonctionnels (Netlify Forms, notification par e-mail).

## Non-objectifs (phase 2)

Réservation directe et paiement, espace propriétaire, CRM, interface d'édition (CMS), version anglaise (structure prête seulement),
textes légaux définitifs.

## Anti-objectifs (ce qui ferait échouer la maquette même si elle « marche »)

- Inventer des avis, des annonces, des revenus, un statut, une autorisation ou une garantie (cahier §1, §4.3, §8).
- Afficher un calcul automatique du potentiel locatif (cahier §5).
- Un rendu « bling » sombre et doré qui contredit la direction lumineuse du cahier.
- Faire passer un contenu provisoire pour un contenu réel : tout provisoire est signalé.

## Contraintes constatées

- 18 photos de 2 logements, toutes verticales, en 480 × 640 px (orientation EXIF à appliquer).
- Logo raster 640 × 427 sur fond noir, sans transparence.
- Figma inaccessible depuis cette session (réseau) ; maquette codée.
- Coordonnées, noms des logements, liens de réservation, associés, avis : inconnus à ce jour.

## Approches envisagées

| Approche | Pour | Contre |
|---|---|---|
| **A. Site Astro statique sur Netlify** (retenue) | Cliquable sur téléphone depuis un mail, formulaires réels, devient le site final, SEO et performance natifs | Plus long à produire qu'une planche |
| B. Planche de design (artefact) | Rapide, commentable | Ni réelle sur mobile, ni réutilisable |
| C. Figma | Standard des graphistes | Inaccessible ici, non réutilisable en code |

L'utilisateur a confirmé Astro.

## Décisions de l'utilisateur

1. Brouillon Gmail pour Théo : lien de la maquette + informations manquantes + questions ouvertes.
2. Astro conservé pour le site.
3. Formulaires : notification par e-mail (pas de Google Sheet).
4. Tout le reste : choix par défaut proposés (ci-dessous).

## Choix par défaut (proposés puis validés)

- Lien Netlify non indexé (`X-Robots-Tag: noindex`, robots.txt) + accès par code (protection légère). Pas de version Figma.
- Logements : noms provisoires signalés, équipements visibles sur les photos uniquement, boutons de réservation sans lien.
- Photos verticales mises en valeur dans des cadres en arche ; 2 ou 3 photos d'ambiance libres de droits (Unsplash), marquées « provisoire ».
- Logo : version typographique vectorielle pour fond clair ; médaillon d'origine pour favicon, pied de page, réseaux.
- Ambiance claire (blanc cassé, sable), sections noires ponctuelles, doré champagne adouci.
- Offre : « Demander une étude personnalisée », sans prix ni délai affiché.
- Services : les 5 du cahier (§4.4).
- Avis : emplacements signalés « vos avis réels ici ».
- Zone : Montpellier, Lunel, Mauguio, La Grande-Motte, Palavas-les-Flots, « à confirmer ».
- Français seul ; anglais prévu plus tard. Textes neutres sur l'encaissement des fonds. Liens Airbnb / Booking au lancement.
- Accroches du cahier conservées ; variantes proposées dans l'e-mail.

## Design

**Palette** : blanc cassé, sable, lin ; noir profond ; doré champagne en filets et détails ; texte brun-noir chaud.
**Typographie** : serif élégante pour les titres, une touche manuscrite (écho au « Signature » du logo) très ponctuelle,
sans-serif très lisible pour les textes.
**Motif signature** : l'arche méditerranéenne (cadres photo, boutons secondaires, séparateurs).

**Pages** : Accueil, Propriétaires, Nos logements, 2 fiches logement, Nos services, À propos, Contact,
page locale « Conciergerie Airbnb Montpellier », Mentions légales / Confidentialité / Cookies (en attente), merci, 404.

**Éléments clés**
- En-tête : logo (retour accueil), menu du cahier, CTA « Confier mon logement » et « Réserver » toujours visibles.
- Accueil : deux portes d'entrée (propriétaire / voyageur) dès le premier écran, puis les sections du cahier §4.1 dans l'ordre.
- Propriétaires : bénéfices, méthode en étapes, formulaire d'étude en 3 étapes (le bien → vous → rappel), consentement, confirmation.
- Fiche logement : galerie plein écran tactile, caractéristiques, équipements en icônes, informations utiles,
  barre de réservation fixe en bas d'écran sur mobile.
- Carte stylisée du littoral (SVG) avec les communes desservies.
- Bouton WhatsApp sur toutes les pages ; pied de page commun (coordonnées, réseaux, légal, zone).
- Bandeau discret « Maquette — contenus provisoires ».

## Laissé au constructeur

Choix exacts des polices et nuances, micro-animations (respect de `prefers-reduced-motion`), icônes, découpage des composants,
structure des données de logements (fichier de contenu typé pour une future interface d'édition).
