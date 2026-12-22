# Mise en ligne de Sud Signature

Le même code produit deux sites. Sans réglage, c'est la **maquette privée** : code d'accès, bandeau,
interdite aux moteurs de recherche. Avec la variable `LANCEMENT=1`, c'est le **site public** sur
`https://sudsignature.fr`.

## 1. Avant le jour J

- [ ] Nom de la société confirmé (une « Conciergerie Signature » existe à Montpellier).
- [ ] SARL immatriculée : remplir `societe` dans `src/data/site.ts` (capital, immatriculation, médiateur).
      Tant qu'il en manque, le build de lancement affiche un avertissement et la page dit
      « SARL en cours d'immatriculation ».
- [ ] Hébergeur : ajouter l'adresse postale et le téléphone de Netlify dans `src/pages/mentions-legales.astro`,
      recopiés depuis les pages légales de netlify.com.
- [ ] Domaine sudsignature.fr acheté. Si un autre domaine est choisi, changer l'adresse dans
      `astro.config.mjs` et dans `tests/lancement.spec.ts`.
- [ ] Compte Netlify de Sud Signature créé.

## 2. Le jour J

1. Dans le compte Netlify de Sud Signature, créer un nouveau projet. Ne pas réutiliser celui de la maquette.
2. Dans les variables d'environnement du projet, ajouter `LANCEMENT` avec la valeur `1`, avant le déploiement.
3. Déployer.
4. Ajouter le domaine sudsignature.fr au projet, comme domaine principal, avec www qui y renvoie.
   Netlify affiche les valeurs DNS à recopier chez OVH.
   Ne pas toucher aux lignes MX si une adresse e-mail utilise le domaine.
5. Vérifier que la détection des formulaires est active, puis ajouter une notification par e-mail vers
   l'adresse de la conciergerie pour `etude-proprietaire` et `contact`. Redéployer si elle vient d'être activée.

## 3. Contrôles juste après

- [ ] https://sudsignature.fr s'ouvre sans code ni bandeau, avec le cadenas ; www y renvoie.
- [ ] https://sudsignature.fr/robots.txt affiche `Allow: /`.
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
