// Prépare les photos d'origine envoyées par Sud Signature (archive iCloud « Images.zip »).
// Redressement, lumière du site (scripts/lumiere.mjs), couleurs en sRGB, 1600 × 2133 px, métadonnées retirées
// (date, appareil, géolocalisation), nom explicite par logement ; médaillon détouré depuis le logo.
// Usage : node scripts/prepare-photos.mjs <dossier contenant image0.png et image1.jpeg … image19.jpeg>
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { interieur } from './lumiere.mjs';

const source = process.argv[2];
if (!source) throw new Error('Indiquer le dossier des photos reçues.');
const assets = fileURLToPath(new URL('../src/assets/', import.meta.url));

const noms = {
  1: 'appartement/sejour-tv', 2: 'appartement/sejour-canape', 3: 'appartement/coin-repas',
  4: 'appartement/coin-repas-sejour', 5: 'appartement/detail-cafe', 6: 'appartement/cuisine-lave-vaisselle',
  7: 'appartement/salle-d-eau-vasque', 8: 'appartement/salle-d-eau-douche', 9: 'appartement/sejour-vue-large',
  11: 'appartement/chambre', 12: 'appartement/chambre-niche', 13: 'appartement/cuisine',
  14: 'studio/lit-tv', 15: 'studio/lit-suspensions', 16: 'studio/ambiance',
  17: 'studio/kitchenette', 18: 'studio/douche', 19: 'studio/vasque',
};

for (const dossier of ['logements/appartement', 'logements/studio', 'brand']) {
  await mkdir(join(assets, dossier), { recursive: true });
}
await Promise.all(
  Object.entries(noms).map(([n, nom]) =>
    interieur(
      sharp(join(source, `image${n}.jpeg`))
        .rotate()
        .resize({ width: 1600, height: 2134, fit: 'inside', withoutEnlargement: true }),
    )
      .jpeg({ quality: 84, mozjpeg: true })
      .toFile(join(assets, 'logements', `${nom}.jpg`)),
  ),
);

// Médaillon : découpe circulaire sur fond transparent, puis réduction.
const cote = 963;
const cercle = Buffer.from(`<svg width="${cote}" height="${cote}"><circle cx="${cote / 2}" cy="${cote / 2}" r="${cote / 2 - 1}"/></svg>`);
const decoupe = await sharp(join(source, 'image0.png'))
  .extract({ left: 275, top: 22, width: cote, height: cote })
  .ensureAlpha()
  .composite([{ input: cercle, blend: 'dest-in' }])
  .png()
  .toBuffer();
await sharp(decoupe).resize(808).png({ compressionLevel: 9 }).toFile(join(assets, 'brand/medaillon.png'));
await sharp(join(source, 'image0.png')).png({ compressionLevel: 9 }).toFile(join(assets, 'brand/logo-original.png'));
console.log(`Photos et logo préparés dans ${assets}`);
