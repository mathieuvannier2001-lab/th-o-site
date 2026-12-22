/**
 * Maquette privée par défaut ; site public quand la variable LANCEMENT vaut 1 au moment du build.
 * Tout ce qui sépare les deux passe par ici (et par astro.config.mjs) : voir docs/mise-en-ligne.md.
 */
export const lancement = process.env.LANCEMENT === '1';
