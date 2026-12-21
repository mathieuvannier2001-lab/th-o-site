# Maquette Sud Signature — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** livrer une maquette Astro cliquable du site Sud Signature, déployée sur Netlify (lien + code d'accès), avec un brouillon Gmail pour Théo.

**Architecture:** site Astro 100 % statique (aucun rendu serveur), contenus provisoires centralisés dans `src/data/*.ts` (typés, prêts pour un futur CMS), composants `.astro` sans framework JS, quelques scripts vanilla en amélioration progressive (menu, formulaire en étapes, galerie, porte d'accès). Formulaires = Netlify Forms (notification e-mail configurée côté Netlify).

**Tech Stack:** Astro 5, `astro:assets` + sharp (AVIF/WebP), @astrojs/sitemap, polices @fontsource (auto-hébergées), @playwright/test 1.63.0 (même version que le Chromium préinstallé), @axe-core/playwright.

**Spec:** `docs/superpowers/specs/2026-12-21-sud-signature-maquette-design.md` (+ cahier des charges PDF).

## Global Constraints

- Sortie statique : `output: 'static'`, `trailingSlash: 'never'`, `build.format: 'file'` (URL sans slash final, ex. `/proprietaires`).
- Menu exact : Accueil · Propriétaires · Nos logements · Nos services · À propos · Contact.
- CTA d'en-tête toujours visibles, y compris à 320 px : « Confier mon logement » → `/proprietaires#etude`, « Réserver » → `/logements`.
- Accueil : H1 « L'excellence de la location courte durée dans le Sud. » ; sous-texte « Sud Signature accompagne propriétaires et voyageurs avec une gestion personnalisée de locations saisonnières à Montpellier et ses alentours. » ; boutons « Confier mon logement » → `/proprietaires`, « Découvrir nos logements » → `/logements`.
- Propriétaires : H1 « Votre bien immobilier mérite une gestion à la hauteur de son potentiel. » Signature de marque : « L'art de valoriser votre patrimoine. »
- Fiches logement : boutons « Réserver sur Airbnb » / « Réserver sur Booking.com ».
- Interdits : avis, chiffres, revenus, statuts ou garanties inventés ; calcul automatique de potentiel. Tout contenu provisoire porte la mention « provisoire » (balise `.is-provisional`).
- URL : `/`, `/proprietaires`, `/logements`, `/logements/<slug>`, `/services`, `/a-propos`, `/contact`, `/conciergerie-montpellier`, `/mentions-legales`, `/confidentialite`, `/cookies`, `/merci`, `/404`.
- Maquette non indexable : en-tête `X-Robots-Tag: noindex, nofollow` + `<meta name="robots" content="noindex">` + `robots.txt` `Disallow: /`.
- Instagram : `@sudsignature` → `https://www.instagram.com/sudsignature/`.
- Mobile d'abord ; aucune barre de défilement horizontale de 320 à 1920 px.

## Review Focus

1. Formulaire d'étude sans JavaScript (ou JS en échec) : les 3 étapes s'affichent ensemble et l'envoi natif POST fonctionne vers `/merci`.
2. Formulaire en étapes avec JS : un champ requis vide dans l'étape courante bloque « Continuer » avec un message visible ; jamais de blocage silencieux sur un champ masqué.
3. Écran de 320 px : en-tête lisible, deux CTA visibles, pas de débordement horizontal.
4. `prefers-reduced-motion` et JS désactivé : tout le contenu reste visible (aucune animation d'apparition qui masque le contenu par défaut).
5. Lien profond depuis l'e-mail (ex. `/logements/x?acces=CODE`) : déverrouille, retire le paramètre de l'URL et reste sur la page demandée ; code erroné → message d'erreur.

---

### Task 1 : socle Astro, Netlify et harnais de tests

**Files:** create `package.json`, `astro.config.mjs`, `tsconfig.json`, `netlify.toml`, `.gitignore`, `playwright.config.ts`, `tests/smoke.spec.ts`, `src/pages/index.astro` (temporaire).

- [ ] Test : `smoke.spec.ts › la page d'accueil répond` → `GET /` statut 200 et `<title>` contient « Sud Signature ».
- [ ] Lancer `npx playwright test` → échec (pas de serveur / page).
- [ ] Installer Astro, sitemap, sharp, fontsource, @playwright/test@1.63.0, @axe-core/playwright ; `playwright.config.ts` démarre `astro preview` (port 4321) après `astro build`.
- [ ] Relancer → PASS. Commit.

### Task 2 : photos et logo

**Files:** `scripts/prepare-photos.sh`, `src/assets/logements/{appartement,studio}/*.jpg`, `src/assets/ambiance/*.jpg`, `src/assets/brand/medaillon.png`, `public/favicon.svg`, `public/favicon.png`, `src/components/Wordmark.astro`, `public/brand/sud-signature-wordmark.svg`.

- [ ] Script : redresse (EXIF), retire les métadonnées, répartit les photos (2–13 → appartement, 14–19 → studio).
- [ ] 2–3 photos d'ambiance Unsplash (licence Unsplash, non premium), créditées dans `src/data/credits.ts`.
- [ ] Wordmark vectoriel « SUD Signature · CONCIERGERIE » (texte vectorisé) + médaillon détouré en cercle pour favicon et pied de page.
- [ ] Vérification visuelle des fichiers générés. Commit.

### Task 3 : design system et gabarit

**Files:** `src/styles/{tokens,base,utilities}.css`, `src/layouts/BaseLayout.astro`, `src/components/{Header,Footer,MockupBanner,WhatsAppButton,ArchImage,Button,SectionIntro,AccessGate}.astro`, `src/data/site.ts`.

**Interfaces:** `BaseLayout` props `{ title: string; description: string; path: string; jsonLd?: object[] }` ; `ArchImage` props `{ src: ImageMetadata; alt: string; sizes: string; variant?: 'arch'|'arch-soft'|'pill'; loading?: 'eager'|'lazy' }` ; `site.ts` exporte `site` (nom, signature, contacts provisoires, communes, réseaux).

- [ ] Tests : sur chaque URL, à 320 et 1440 px — 2 CTA d'en-tête visibles et bien liés ; `document.documentElement.scrollWidth <= innerWidth` ; un seul `h1` ; bandeau maquette présent.
- [ ] Implémenter tokens, typographies, en-tête (menu mobile accessible : `aria-expanded`, Échap, focus), pied de page commun (coordonnées, réseaux, légal, zone), porte d'accès (code `SUD2027`, paramètre `?acces=`, `localStorage`).
- [ ] Tests PASS. Commit.

### Task 4 : pages

**Files:** `src/pages/*.astro`, `src/pages/logements/[slug].astro`, `src/data/{logements,services,etapes,faq}.ts`, `src/components/{PropertyCard,Gallery,BookingBar,StudyForm,ContactForm,CoastMap,Testimonials,Steps,ServiceList}.astro`.

**Interfaces:** `logements.ts` exporte `type Logement = { slug; nom; provisoire: boolean; ville; quartier?; accroche; description; voyageurs; chambres; couchages; sallesDeBain; equipements: Equipement[]; infos: string[]; photos: { src: ImageMetadata; alt: string }[]; airbnbUrl?: string; bookingUrl?: string }` et `logements: Logement[]`.

- [ ] Tests : accueil (deux portes « Je suis propriétaire » / « Je cherche un logement », ordre des sections du §4.1), propriétaires (champs : nom, prénom, email, telephone, ville, type_logement, surface, chambres, capacite, message, consentement requis + lien `/confidentialite`, honeypot `bot-field`, `data-netlify`), fiches (boutons de réservation, galerie avec `alt`, barre fixe mobile), Review Focus 1, 2 et 5.
- [ ] Implémenter les pages et composants.
- [ ] Tests PASS. Commit.

### Task 5 : SEO

- [ ] Mots-clés locaux via Ubersuggest ; titres et méta uniques (≤ 60 / ≤ 155 caractères) ; JSON-LD `LocalBusiness` (accueil, contact), `BreadcrumbList` (pages internes), `Accommodation` (fiches) ; sitemap ; `robots.txt` maquette.
- [ ] Tests : titres et descriptions uniques sur toutes les URL ; chaque JSON-LD est un JSON valide ; `sitemap-index.xml` liste toutes les pages. Commit.

### Task 6 : qualité

- [ ] axe (aucune violation sérieuse ou critique), Lighthouse mobile (cible ≥ 90 partout, SEO hors noindex), captures 390 × 844 et 1440 × 900 relues, corrections. Commit.

### Task 7 : déploiement Netlify

- [ ] Créer le projet `sud-signature-maquette`, activer la détection des formulaires, déployer, vérifier le lien public (200, en-têtes noindex, formulaires détectés).

### Task 8 : brouillon Gmail pour Théo + push

- [ ] Brouillon HTML : lien avec code, aperçus intégrés, ce qu'il faut regarder, informations manquantes, questions ouvertes, variantes d'accroches. Sans destinataire (adresse inconnue).
- [ ] Push de la branche `claude/bold-newton-uogi2a`.
