// Surfaces du classement en meublé de tourisme : annexe I de l'arrêté du 2 août 2010, grille en vigueur
// depuis le 1er février 2022. Vérifiées le 2026-12-23 (guide de contrôle et FAQ d'Atout France).
// La tolérance de 10 % des catégories 3 à 5 étoiles n'est pas comptée : elle est signalée dans la page.

export type Categorie = {
  etoiles: number;
  /** Logement d'une pièce pour deux personnes, coin cuisine compris, hors sanitaires (m²). */
  base: number;
  /** Chaque pièce en plus : moyenne de 1 à 3 étoiles, minimum par pièce à 4 et 5 étoiles (m²). */
  piece: number;
  /** Nombre de voyageurs au plus par pièce. */
  voyageursParPiece: number;
};

export const categories: Categorie[] = [
  { etoiles: 1, base: 12, piece: 7, voyageursParPiece: 4 },
  { etoiles: 2, base: 14, piece: 8, voyageursParPiece: 4 },
  { etoiles: 3, base: 18, piece: 9, voyageursParPiece: 4 },
  { etoiles: 4, base: 20, piece: 10, voyageursParPiece: 4 },
  { etoiles: 5, base: 26, piece: 12, voyageursParPiece: 3 },
];

/** Surface ajoutée pour chaque voyageur au-delà de deux par pièce (m²). */
export const PAR_VOYAGEUR = 3;

export type Logement = { surface: number; pieces: number; voyageurs: number };
export type Estimation = {
  /** Catégorie la plus haute que permet la surface ; 0 si aucune. */
  etoiles: number;
  /** Catégorie juste au-dessus, si seule la surface manque. */
  suivante: { etoiles: number; surface: number; manque: number } | null;
  tropDeVoyageurs: boolean;
};

export function surfaceMinimale(categorie: Categorie, pieces: number, voyageurs: number): number {
  return categorie.base + (pieces - 1) * categorie.piece + PAR_VOYAGEUR * Math.max(0, voyageurs - 2 * pieces);
}

export function estimer({ surface, pieces, voyageurs }: Logement): Estimation {
  const possibles = categories.filter((c) => voyageurs <= c.voyageursParPiece * pieces);
  if (!possibles.length) return { etoiles: 0, suivante: null, tropDeVoyageurs: true };
  const atteintes = possibles.filter((c) => surface >= surfaceMinimale(c, pieces, voyageurs));
  const prochaine = possibles[atteintes.length];
  const requise = prochaine && surfaceMinimale(prochaine, pieces, voyageurs);
  return {
    etoiles: atteintes.at(-1)?.etoiles ?? 0,
    suivante: prochaine ? { etoiles: prochaine.etoiles, surface: requise, manque: Math.round((requise - surface) * 10) / 10 } : null,
    tropDeVoyageurs: false,
  };
}
