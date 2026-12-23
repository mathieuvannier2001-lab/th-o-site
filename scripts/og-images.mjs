// Génère les images de partage (Open Graph, 1200 × 630) à partir du site construit :
//   public/og-image.jpg      image par défaut (accueil et pages sans image propre) ;
//   public/og/<nom>.jpg      une carte par page (textes et photos dans src/data/partage.ts) ;
//   public/og/<slug>.jpg     une carte par fiche logement (nom et première photo de la fiche).
// Usage : npm run build && node scripts/og-images.mjs, puis relancer npm run build.
// À relancer quand le nom ou la première photo d'un logement change.
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { partages } from '../src/data/partage.ts';

const racine = new URL('../', import.meta.url);
const fichier = (chemin) => new URL(chemin, racine);
const base64 = async (chemin) => (await readFile(fichier(chemin))).toString('base64');

const polices = {
  Marcellus: await base64('node_modules/@fontsource/marcellus/files/marcellus-latin-400-normal.woff2'),
  Jost: await base64('node_modules/@fontsource-variable/jost/files/jost-latin-wght-normal.woff2'),
  Allura: await base64('node_modules/@fontsource/allura/files/allura-latin-400-normal.woff2'),
};
const logotype = await readFile(fichier('public/brand/sud-signature-logotype-clair.svg'), 'utf8');

// Pas de coupure avant une ponctuation double, ni après « à » ou « La ».
const echapper = (texte) => texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/ ([:;?!])/g, '\u00a0$1').replace(/(?<=^|\s)(à|La) /g, '$1\u00a0');

/** Carte 1200 × 630 : logotype et texte à gauche, photo dans une arche à droite. */
function carte({ photo, position = 'center', titre, sousTitre, signature }) {
  const fontes = Object.entries(polices)
    .map(([nom, donnees]) => `@font-face { font-family: '${nom}'; src: url(data:font/woff2;base64,${donnees}) format('woff2'); font-weight: 100 900; }`)
    .join('\n');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
    ${fontes}
    * { box-sizing: border-box; margin: 0; }
    body { width: 1200px; height: 630px; overflow: hidden; position: relative; background: #f8f4ee; color: #221d18; }
    .texte { position: absolute; left: 88px; top: 0; bottom: 0; width: 600px; display: flex; flex-direction: column; justify-content: center; gap: 26px; }
    .logo svg { display: block; width: ${titre ? 300 : 400}px; height: auto; }
    .filet { width: 72px; height: 1px; background: #c6a56e; }
    h1 { font: 400 ${titre && titre.length > 24 ? 60 : 66}px/1.08 'Marcellus', serif; letter-spacing: -0.01em; max-width: 540px; text-wrap: balance; }
    .signature { font: 400 58px/1.1 'Allura', cursive; color: #7e5f2e; }
    p { font: 400 28px/1.35 'Jost', sans-serif; color: #4a4239; max-width: 540px; text-wrap: balance; }
    .contour { position: absolute; right: 64px; bottom: 0; width: 448px; height: 578px; border: 1.5px solid #c6a56e; border-bottom: 0; border-radius: 999px 999px 0 0; }
    .arche { position: absolute; right: 88px; bottom: 0; width: 400px; height: 554px; border-radius: 999px 999px 0 0; overflow: hidden; background: #eee6da url(${photo}) ${position} / cover no-repeat; }
  </style></head><body>
    <div class="texte">
      <div class="logo">${logotype}</div>
      <div class="filet"></div>
      ${titre ? `<h1>${echapper(titre)}</h1>` : ''}
      ${signature ? `<div class="signature">${echapper(signature)}</div>` : ''}
      <p>${echapper(sousTitre)}</p>
    </div>
    <div class="contour"></div>
    <div class="arche"></div>
  </body></html>`;
}

const cartes = [{
  sortie: 'public/og-image.jpg',
  photo: `data:image/jpeg;base64,${await base64('src/assets/logements/appartement/sejour-canape.jpg')}`,
  signature: 'L’art de valoriser votre patrimoine.',
  sousTitre: 'Conciergerie de location courte et moyenne durée à Montpellier et alentours',
}];

for (const nom of (await readdir(fichier('dist/logements/'))).filter((n) => n.endsWith('.html'))) {
  const html = await readFile(fichier(`dist/logements/${nom}`), 'utf8');
  const titre = html.match(/<h1[^>]*>([^<]+)<\/h1>/)?.[1]?.trim();
  const grande = html.match(/data-grand="([^"]+)"/)?.[1];
  if (!titre || !grande) throw new Error(`Fiche incomplète : ${nom}`);
  cartes.push({
    sortie: `public/og/${nom.replace(/\.html$/, '')}.jpg`,
    photo: `data:image/webp;base64,${await base64(`dist${grande}`)}`,
    titre,
    sousTitre: 'Location courte durée à Lunel, à réserver sur Airbnb ou Booking.com',
  });
}

await mkdir(fichier('public/og/'), { recursive: true });
const navigateur = await chromium.launch();

/** Carte de la zone, prise sur la page construite : le site est servi depuis dist, sans serveur. */
async function carteDeLaPage(chemin) {
  const contexte = await navigateur.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  await contexte.addInitScript(() => localStorage.setItem('ss-acces', 'ok'));
  await contexte.route('**/*', async (route) => {
    const { pathname } = new URL(route.request().url());
    const cible = fichier(`dist${/\.\w+$/.test(pathname) ? pathname : `${pathname}.html`}`);
    await route.fulfill({ path: fileURLToPath(cible) }).catch(() => route.abort());
  });
  const vue = await contexte.newPage();
  await vue.goto(`http://sud-signature.test${chemin}`);
  await vue.evaluate(() => document.fonts.ready);
  await vue.waitForTimeout(600);
  const image = await vue.locator('.carte__fenetre').first().screenshot({ type: 'png' });
  await contexte.close();
  return `data:image/png;base64,${image.toString('base64')}`;
}

for (const [chemin, { nom, photo, ...textes }] of Object.entries(partages)) {
  const source = photo === 'carte' ? await carteDeLaPage(chemin) : `data:image/jpeg;base64,${await base64(`src/assets/${photo}`)}`;
  cartes.push({ sortie: `public/og/${nom}.jpg`, photo: source, ...textes });
}

const page = await navigateur.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
for (const { sortie, ...contenu } of cartes) {
  await page.setContent(carte(contenu), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const png = await page.screenshot({ type: 'png' });
  await writeFile(fichier(sortie), await sharp(png).jpeg({ quality: 86, mozjpeg: true }).toBuffer());
  console.log(sortie);
}
await navigateur.close();
