// Tailles des photos, partagées par ArchImage et par le chargement d'avance des portes de l'accueil :
// les deux doivent demander exactement les mêmes fichiers.

/** Place de la photo d'ouverture d'une page intérieure (src/components/PageHero.astro). */
export const SIZES_OUVERTURE = '(min-width: 960px) 34vw, 92vw';

// 1280 px couvre le plus grand affichage du site (92 % d’un téléphone à 3x, 40 % d’un grand écran à 2x).
// Une photo en pleine largeur (« 100vw ») demande plus.
export function largeursPhoto(src: ImageMetadata, sizes: string): number[] {
  const largeurs = [320, 480, 640, 960, 1280, ...(sizes === '100vw' ? [1920, 2400] : [])].filter((w) => w <= src.width);
  if (src.width < 1280 && !largeurs.includes(src.width)) largeurs.push(src.width);
  return largeurs;
}
