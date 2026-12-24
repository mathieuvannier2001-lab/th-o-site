// Tailles des photos, partagées par ArchImage et par le chargement d'avance des portes de l'accueil :
// les deux doivent demander exactement les mêmes fichiers.

/**
 * Une photo plus large que son cadre (paysage dans une arche) est agrandie jusqu'à le remplir en hauteur :
 * on demande d'autant plus de pixels, sinon elle s'affiche floue.
 */
export function sizesCadre(src: ImageMetadata, sizes: string, ratio: string): string {
  const [largeur, hauteur] = ratio.split('/').map(Number);
  const facteur = src.width / src.height / (largeur / hauteur);
  if (facteur < 1.1) return sizes;
  return sizes.split(',').map((part) => part.trim().replace(/^(\(.*\)\s+)?(.+)$/, (_, condition = '', place) => `${condition}calc(${place} * ${facteur.toFixed(2)})`)).join(', ');
}

/** Place de la photo d'ouverture d'une page intérieure (src/components/PageHero.astro). */
export const SIZES_OUVERTURE = '(min-width: 960px) 34vw, 92vw';

// 1280 px couvre le plus grand affichage du site (92 % d’un téléphone à 3x, 40 % d’un grand écran à 2x).
// Une photo en pleine largeur (« 100vw ») demande plus.
// Une photo bien plus large que son cadre (voir `sizesCadre`) aussi : elle est agrandie pour le remplir.
export function largeursPhoto(src: ImageMetadata, sizes: string): number[] {
  const grande = /100vw$/.test(sizes);
  const largeurs = [320, 480, 640, 960, 1280, ...(grande || sizes.includes('calc(') ? [1920] : []), ...(grande ? [2400] : [])].filter((w) => w <= src.width);
  if (src.width < 1280 && !largeurs.includes(src.width)) largeurs.push(src.width);
  return largeurs;
}
