// Génère le logotype vectoriel « SUD Signature · Conciergerie » (texte vectorisé),
// version claire et version sombre, d'après le logo d'origine.
// Usage : node scripts/build-wordmark.mjs [police-script]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import opentype from 'opentype.js';

const script = process.argv[2] ?? 'allura';
const fontFile = (pkg, file) => new URL(`../node_modules/@fontsource/${pkg}/files/${file}`, import.meta.url);
const load = async (url) => opentype.parse((await readFile(url)).buffer);

const serif = await load(fontFile('marcellus', 'marcellus-latin-400-normal.woff'));
const scriptFont = await load(fontFile(script, `${script}-latin-400-normal.woff`));

const palettes = {
  clair: { sud: '#1B1712', signature: '#9A7642', conciergerie: '#3A332B', filet: '#B79A6A' },
  sombre: { sud: '#F5EFE4', signature: '#D7B97F', conciergerie: '#E9E0D0', filet: '#C9AB74' },
};

function measure(font, text, size, tracking = 0) {
  const glyphs = font.stringToGlyphs(text);
  let w = 0;
  glyphs.forEach((g, i) => {
    w += (g.advanceWidth * size) / font.unitsPerEm;
    if (i < glyphs.length - 1) w += tracking * size + (font.getKerningValue(g, glyphs[i + 1]) * size) / font.unitsPerEm;
  });
  return w;
}

function textPath(font, text, x, y, size, tracking = 0) {
  const glyphs = font.stringToGlyphs(text);
  let cursor = x;
  const parts = [];
  glyphs.forEach((g, i) => {
    parts.push(g.getPath(cursor, y, size).toPathData(2));
    cursor += (g.advanceWidth * size) / font.unitsPerEm;
    if (i < glyphs.length - 1) cursor += tracking * size + (font.getKerningValue(g, glyphs[i + 1]) * size) / font.unitsPerEm;
  });
  return parts.join(' ');
}

const SUD = 92, SIG = 104, CONC = 19, TRACK = 0.42, GAP = 14;
const wSud = measure(serif, 'SUD', SUD, 0.04);
const wSig = measure(scriptFont, 'Signature', SIG);
const lineW = wSud + GAP + wSig;
const baseline = 104;
const concY = baseline + 52;
const wConc = measure(serif, 'CONCIERGERIE', CONC, TRACK);
const width = Math.ceil(lineW + 24);
const height = concY + 18;
const concX = (width - wConc) / 2;
const filetY = concY - CONC * 0.34;

function svg(p, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="t">
  <title id="t">${title}</title>
  <path fill="${p.sud}" d="${textPath(serif, 'SUD', 12, baseline, SUD, 0.04)}"/>
  <path fill="${p.signature}" d="${textPath(scriptFont, 'Signature', 12 + wSud + GAP, baseline, SIG)}"/>
  <path fill="${p.conciergerie}" d="${textPath(serif, 'CONCIERGERIE', concX, concY, CONC, TRACK)}"/>
  <path stroke="${p.filet}" stroke-width="1.4" stroke-linecap="round" d="M ${12} ${filetY.toFixed(1)} H ${(concX - 18).toFixed(1)} M ${(concX + wConc + 18).toFixed(1)} ${filetY.toFixed(1)} H ${width - 12}"/>
</svg>
`;
}

await mkdir(new URL('../public/brand/', import.meta.url), { recursive: true });
for (const [name, p] of Object.entries(palettes)) {
  await writeFile(new URL(`../public/brand/sud-signature-logotype-${name}.svg`, import.meta.url), svg(p, 'Sud Signature, conciergerie'));
}
console.log(`logotype ${width}×${height} (script : ${script})`);

// Monogramme pour l'icône d'onglet : « S » doré dans un médaillon noir cerclé d'or.
const S_SIZE = 44;
const sPath = serif.getPath('S', 0, 0, S_SIZE);
const box = sPath.getBoundingBox();
const sx = 32 - (box.x1 + box.x2) / 2;
const sy = 32 - (box.y1 + box.y2) / 2;
const monogram = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <circle cx="32" cy="32" r="31" fill="#000"/>
  <circle cx="32" cy="32" r="27.5" fill="none" stroke="#C9AB74" stroke-width="1.6"/>
  <path fill="#D7B97F" d="${serif.getPath('S', sx, sy, S_SIZE).toPathData(2)}"/>
</svg>
`;
await writeFile(new URL('../public/favicon.svg', import.meta.url), monogram);
console.log('favicon.svg écrit');
