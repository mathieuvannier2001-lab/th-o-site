# Mise en ligne de Sud Signature

Le même code produit deux sites. Sans réglage, c'est la **maquette privée** : code d'accès, bandeau,
interdite aux moteurs de recherche. Avec la variable `LANCEMENT=1`, c'est le **site public** sur
`https://sudsignature.fr`.

**Site ouvert au public le 23 décembre 2026.** Pour publier une modification : déployer le projet
`conciergerie-sud-signature`, qui a déjà `LANCEMENT=1`.

## 1. Avant le jour J

- [x] Nom de la société confirmé (une « Conciergerie Signature » existe à Montpellier).
- [ ] SARL immatriculée : remplir `societe` dans `src/data/site.ts` (immatriculation, médiateur ; le capital y est).
      Tant qu'il en manque, le build de lancement affiche un avertissement et la page dit
      « SARL en cours d'immatriculation », éditée par ses deux associés.
- [x] Hébergeur : adresse et téléphone de Netlify dans les mentions légales.
- [x] Domaine sudsignature.fr acheté et relié, HTTPS actif. Si un autre domaine est choisi, changer l'adresse dans
      `astro.config.mjs` et dans `tests/lancement.spec.ts`.

## 2. Préparer les branchements (site encore verrouillé)

Le projet Netlify du vrai site existe : `conciergerie-sud-signature`, différent de celui de la maquette.
Sans la variable `LANCEMENT`, il sert la version verrouillée. Les aperçus restent réservés à l'équipe Netlify.

1. Ajouter le domaine sudsignature.fr au projet, comme domaine principal, avec www qui y renvoie.
   Netlify affiche les valeurs DNS à recopier chez OVH.
   Ne pas toucher aux lignes MX si une adresse e-mail utilise le domaine.
2. Ajouter une notification par e-mail vers l'adresse de la conciergerie pour les formulaires
   `etude-proprietaire` et `contact`. La personne qui gère le site peut en recevoir une copie :
   la page Confidentialité le prévoit.

## Le jour J

1. Ajouter au projet la variable d'environnement `LANCEMENT` avec la valeur `1`.
2. Lever la protection « connexion à l'équipe » sur le site de production (la garder pour les aperçus).
3. Déployer. Le quota mensuel est partagé entre tous les sites du compte : grouper les déploiements.

## 3. Contrôles juste après

- [x] https://sudsignature.fr s'ouvre sans code ni bandeau, avec le cadenas ; www y renvoie.
- [x] https://sudsignature.fr/robots.txt affiche `Allow: /`.
- [ ] Un envoi de test par formulaire arrive dans la boîte Gmail (regarder aussi les indésirables).
- [ ] Appel, WhatsApp, Airbnb et Booking s'ouvrent depuis un téléphone.
- [ ] Domaine ajouté à Google Search Console, avec `https://sudsignature.fr/sitemap-index.xml`.

## Essayer la version de lancement sur son ordinateur

```bash
LANCEMENT=1 npm run build
```

Le site est écrit dans `dist/`. Les tests (`npm test`) construisent et contrôlent les deux versions.

## Revenir en arrière

Mettre `LANCEMENT` à `0` et redéployer : le site redevient la maquette privée.

## Brancher le calendrier des disponibilités

Le calendrier des fiches logement reste invisible tant qu'aucun lien n'est réglé. Sud Signature n'a pas de channel
manager : il lit directement les liens iCal exportés par Airbnb et par Booking.com, deux par logement. Ces liens ne
donnent que des dates, ni montant ni nombre de voyageurs. À vérifier aussi : dans chaque plateforme, le calendrier de
l'autre est importé, sinon une même nuit peut être réservée deux fois.

1. Dans Netlify : Project configuration, Environment variables. Créer une variable secrète par logement, limitée
   aux fonctions : `CALENDRIER_APPARTEMENT_TRAVERTIN` et `CALENDRIER_STUDIO_ATELIER`.
   Valeur : le ou les liens iCal, séparés par un espace.
2. Redéployer, puis comparer quelques dates avec le planning réel.

Ces liens montrent les réservations : jamais dans le dépôt, dans un mail groupé ou dans une capture. Si un seul lien ne
répond pas, le calendrier disparaît au lieu d'afficher une nuit prise comme libre.

Sur la maquette, tant qu'aucun lien n'est réglé, le calendrier montre à sa place un planning **fictif**, annoncé comme
tel (`src/data/exemple.ts`). Le site public, lui, n'affiche rien et n'en contient aucune trace.

## Les espaces privés (site public)

Trois espaces derrière `https://sudsignature.fr/espace` : gestion (Théo et Kevin), ménage, propriétaire. On y entre avec un
lien personnel, sans mot de passe. Le lien vaut 14 jours, l'appareil reste connecté 90 jours.

**Pour Théo, dans l'ordre :**

1. Ouvrir son lien, puis « Réglages » : tarifs et coûts par logement, régime de TVA, personne au ménage.
2. « Propriétaires » : ajouter la personne, cocher ses logements, « Créer son lien », le lui envoyer (WhatsApp ou e-mail).
3. Au quotidien, « À faire » : dire qui, puis toucher le temps passé. Les départs viennent des calendriers. Un prestataire s’ajoute depuis la carte, avec un prix fixe ou un prix de l’heure pour ce ménage seulement ; ni le propriétaire ni la personne au ménage ne voient ces prix.
4. Le mois fini, « Le mois » : recopier ce qu'Airbnb et Booking.com ont versé, valider. Le propriétaire le voit alors.
5. « Comptabilité » : factures, relevés et fichiers pour le comptable.

Tout ce qui est noté se supprime : « Supprimer » à côté de chaque ligne, ou « Réglages », « Historique », où la dernière
saisie de chaque endroit se défait. Dans un mois déjà validé, il faut d'abord le rouvrir. L'historique garde la trace.

Théo possède aussi des logements : son lien de propriétaire s'ouvre sur le même téléphone, un lien en haut de page passe
d'un espace à l'autre.

Quand un propriétaire demande des dates, les fermer sur Airbnb **et** Booking.com, puis toucher « C'est fermé ».
Pour couper un accès : « Propriétaires » ou « Réglages », « Couper l'accès ». C'est immédiat, sur tous ses appareils.

**Réglages Netlify, secrets, sur le projet du vrai site :**

- `ESPACE_SECRET` : 32 caractères au hasard au moins. Le changer déconnecte tout le monde et coupe les liens d'agenda.
- `ESPACE_ACTIVATION` : liens de départ de l'équipe, `qui:empreinte SHA-256 du jeton:AAAA-MM-JJ`, séparés par un espace.
  `qui` vaut `theo`, `kevin` ou `site` (assistance). Un accès coupé dans l'espace ne se rouvre pas ainsi.
- `CALENDRIER_…` : voir plus haut.

Un changement de variable ne vaut qu'au déploiement suivant.

**Où sont les données :** Netlify Blobs, magasin `espace`, région `eu-central-1`. Une copie par jour, gardée 62 jours
(`netlify/functions/synchroniser.mts`, qui relève aussi les calendriers toutes les heures).

**Code :** règles et droits dans `src/lib/actions.ts`, ce que chacun reçoit dans `src/serveur/voir.ts`, accès dans
`src/serveur/acces.ts`. Tests : `tests/espace-serveur.spec.ts` (droits) et `tests/espace-navigateur.spec.ts` (parcours).

**La vidéo de présentation** (3 min 38 s, sans voix, données fictives) se refilme après un changement d'écran, pas à la main :
`LANCEMENT=1 npx astro build --outDir dist-lancement`, puis `TUTORIEL=<dossier> npx playwright test -c scripts/tutoriel`,
puis `TUTORIEL=<dossier> node scripts/tutoriel/monter.mjs` (ajouter `--apercu` pour une image par étape). Il faut ffmpeg.
La vidéo sort dans `<dossier>/tutoriel.mp4` ; elle n'est pas gardée dans le dépôt.

À valider avec le comptable avant d'envoyer une facture : régime de TVA et mention de la franchise, numéros de compte
proposés, format attendu par son logiciel, numérotation, facturation électronique.

## Les exemples de la maquette

`/proprietaires/mon-espace` et `/equipe/gestion` sont les mêmes espaces avec des données **fictives**, dans l'onglet
seulement (`src/data/exemple.ts`, `src/data/exemple-gestion.ts`). Ils ne sont pas construits avec `LANCEMENT=1`.
Seule exception : le tableau de bord de la page Propriétaires, annoncé « Exemple, chiffres fictifs ».

## Ouvrir un livret d'accueil

Compléter `src/data/livrets.ts`, relire, puis passer `pret: true` : la page `/sejour/<logement>` est alors servie,
hors des moteurs de recherche. N'y mettre ni code d'entrée ni mot de passe du wifi : l'adresse peut circuler.

## Transférer le site à Sud Signature

Le domaine est acheté chez OVH par la personne qui gère le site. Le titulaire déclaré doit être Sud Signature
(ou Théo en attendant l'immatriculation) ; sinon, faire un changement de titulaire chez OVH :
https://docs.ovhcloud.com/fr/guides/web-cloud/domains/trade-domain

1. Sud Signature crée son compte Netlify et invite la personne qui gère le site dans son équipe
   (rôle Owner ou Developer). Sans membre commun aux deux équipes, il faut passer par le support de Netlify.
2. Dans le projet : Project configuration, General, Project information, Transfer project.
   Doc : https://docs.netlify.com/manage/projects/transfer-project/
3. Contrôler ensuite les variables, le domaine, les espaces privés (les données suivent le projet, à vérifier avant et après)
   et les notifications des formulaires, avec un envoi de test.

Si l'invitation n'est pas possible, déployer le même code dans un projet neuf du compte de Sud Signature
(« Le jour J »), puis y déplacer le domaine.
