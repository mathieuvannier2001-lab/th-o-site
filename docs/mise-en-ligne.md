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

## Espace propriétaire (exemple, maquette seulement)

`/proprietaires/mon-espace` est un exemple de démonstration : tableau de bord mensuel (revenus, dépenses, ménages, temps passé),
planning, arrivées, accord, carnet et documents. Le même tableau de bord s'essaie sur la page Propriétaires
(`TableauDeBord.astro`, chiffres dans `src/data/exemple.ts`). Les données viennent de `src/data/exemple.ts`, rien n'est envoyé ni enregistré ailleurs que dans l'onglet.
La page n'est pas construite avec `LANCEMENT=1`. L'espace réel : accès par lien reçu par e-mail, planning lu dans les
calendriers Airbnb et Booking.com, revenus ajoutés chaque mois à partir des relevés, dépenses,
ménages et temps notés par Théo et Kevin. Ce qui reste à décider est en bas
de la page.

## Espace de gestion de l'équipe (exemple, maquette seulement)

`/equipe/gestion` montre le côté de Théo et Kevin : ménages à noter, dépenses et temps, montants du mois à valider,
marges, documents comptables, accès des propriétaires. Rien n'est envoyé : l'essai reste dans l'onglet (`sessionStorage`).
La page n'est pas construite avec `LANCEMENT=1` et le plan du site l'ignore.

- Chiffres d'exemple : `src/data/exemple-gestion.ts`. Tarifs, coûts et frais communs sont fictifs, à remplacer par les vrais.
- Calculs : `src/lib/gestion.ts`, en centimes. Exports : `src/lib/gestion-exports.ts` (CSV, colonnes du FEC) et `src/lib/zip.ts`.
- Documents à imprimer : `src/scripts/gestion-documents.ts`, tous marqués « Exemple fictif, sans valeur comptable ».

À valider avec le comptable avant tout usage réel : régime de TVA et mention de la franchise, numéros de compte proposés,
format attendu par son logiciel, numérotation des factures, facturation électronique.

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
3. Contrôler ensuite la variable `LANCEMENT`, le domaine et les notifications des formulaires, avec un envoi de test.

Si l'invitation n'est pas possible, déployer le même code dans un projet neuf du compte de Sud Signature
(« Le jour J »), puis y déplacer le domaine.
