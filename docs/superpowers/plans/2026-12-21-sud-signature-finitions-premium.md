# Finitions premium et interactivité — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Corriger l'étape 3 et les défauts de l'audit, puis ajouter les effets premium du design, sans changer l'identité.

**Architecture:** CSS d'abord (View Transitions, animations liées au défilement, `:has()`), petits scripts d'amélioration
progressive par composant, un état caché seulement sous `html.js` et hors `prefers-reduced-motion`.

**Tech Stack:** Astro 7 statique, Playwright + axe, sans nouvelle dépendance.

**Spec:** `docs/superpowers/specs/2026-12-21-sud-signature-finitions-premium-design.md`

## Global Constraints

- Identité inchangée : jetons de `src/styles/tokens.css`, Marcellus / Jost / Allura, arches.
- Aucune dépendance npm ajoutée.
- Mouvement réduit : rien ne bouge ; sans JS : tout est visible.
- Les deux boutons d'en-tête restent visibles à toutes les tailles et au défilement (cahier §3).
- Suite Playwright verte, axe sans violation sérieuse ou critique.

## Review Focus

- Script principal qui ne se charge pas : les arches doivent s'afficher (filet de sécurité de 3 s).
- Menu ouvert puis passage en largeur ordinateur : page débloquée, menu refermé.
- Retour arrière du navigateur (cache) après ouverture du menu ou de la visionneuse : page non bloquée.
- Ancre `#etude` depuis une autre page avec l'en-tête compact : le formulaire n'est pas masqué.
- Zoom texte 200 % sur téléphone : l'en-tête compact garde ses boutons lisibles.

---

### Task 1 : corrections de l'étape 3 et de l'audit

**Files:** `Header.astro`, `Gallery.astro`, `WhatsAppButton.astro`, `Footer.astro`, `contact.astro`, `site.ts`,
`ContactForm.astro`, `index.astro`, `Testimonials.astro`, `integrations/typographie.mjs`, `astro.config.mjs`;
tests `tests/finitions.spec.ts`, `tests/layout.spec.ts`.

- Tests (rouges d'abord) : à 768 et 1024 px, en-tête sur une rangée (boutons < 260 px de large, hauteur < 80 px) ;
  visionneuse ouverte, la molette ne fait pas défiler la page ; aucun `mailto:` vers sudsignature.fr tant que l'adresse
  est provisoire, le lien mène à `/contact#ecrire` ; bouton WhatsApp masqué quand le formulaire d'étude est à l'écran,
  visible au milieu d'une longue page, ne recouvrant pas « Découvrir nos logements » à 1024 px ; aucun « ? », « ! »,
  « ; » ou « : » précédé d'une espace ordinaire dans le texte des pages.
- `lienEmail` exporté par `site.ts` ; formulaire de contact ancré `#ecrire`.
- Typographie : intégration `astro:build:done` qui remplace l'espace avant `?!;:»` et après `«` dans les nœuds texte
  (hors `script`, `style`) et dans `data-demo`.

### Task 2 : socle du mouvement

**Files:** `tokens.css` (durées, courbes), `src/styles/mouvement.css` (importé par `base.css`),
`src/scripts/revelations.ts`, `BaseLayout.astro` (script de tête : `premiere-visite`, filet de 3 s), `ArchImage.astro`
(props `revele`, `parallaxe`, `nomTransition`).

- Tests : un élément `[data-revele]` reçoit `est-revele` une fois à l'écran ; mouvement réduit : rien de caché ;
  sans JS : opacité 1 et `clip-path` nul (test existant étendu).

### Task 3 : transitions entre pages

- `@view-transition { navigation: auto; }` hors mouvement réduit ; en-tête nommé `entete` ;
  photo de carte et première photo de fiche nommées `photo-<slug>`.
- Test : noms identiques entre carte et fiche, uniques sur chaque page.

### Task 4 : ouverture de l'accueil, signature manuscrite, arches au défilement

- Portes : arche champagne tracée (`.porte-entree__trait`), puis photo ouverte ; titre en balayage de lumière ;
  logo écrit à l'encre sous `.premiere-visite`.
- Signature, photos en arche, carte : `data-revele`. Parallaxe en `animation-timeline: view()` sous `@supports`.

### Task 5 : en-tête compact et menu mobile

- Sous 700 px : classe `est-compact` après 160 px de défilement (retour sous 100 px) ; boutons et menu visibles.
- Menu : panneau de nuit plein écran, ouverture en arche montante, liens échelonnés, raccourcis de contact,
  `inert` sur le reste, défilement bloqué, fermeture à Échap, au clic d'un lien et au passage à 1100 px.
- Tests : en-tête compact à 390 px avec boutons visibles ; menu ouvert, `main` inerte et page bloquée ; Échap rend le focus.

### Task 6 : carte interactive et carrousel de logements

- Carte : `data-commune` sur la liste et les points ; survol ou focus d'une commune de la liste → point allumé.
- Carrousel sous 760 px : défilement aimanté, boutons précédent et suivant, compteur annoncé.
- Tests : liaison liste → carte ; carrousel défilable et boutons fonctionnels à 390 px, grille à 1440 px.

### Task 7 : micro-interactions, formulaire, Merci, visionneuse

- Boutons (arche qui monte au survol, pression), soulignés tracés, FAQ animée, message glissé.
- Formulaire : étape entrante glissée selon le sens, progression remplie, coche tracée, « Envoi en cours… ».
- Merci : arche et coche tracées. Visionneuse : fondu d'ouverture, photo qui suit le doigt.
- Tests existants des formulaires et de la visionneuse inchangés et verts ; bouton d'envoi en `aria-busy` à l'envoi.

### Task 8 : contrôle et livraison

- `npm test` complet, axe, Lighthouse mobile (accueil, fiche), captures avant/après 390 / 768 / 1440.
- Commit, push sur `claude/bold-newton-uogi2a`, redéploiement Netlify par le connecteur.
