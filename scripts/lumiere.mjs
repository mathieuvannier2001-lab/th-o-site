// Lumière du site : blancs réchauffés, ombres relevées, couleurs un peu calmées.
// Couleur et lumière seulement : rien n'est ajouté, retiré ni redressé dans les photos.
/** @param {import('sharp').Sharp} image */
export const interieur = (image) =>
  image
    .recomb([[1.02, 0.02, 0], [0.01, 0.99, 0], [0, 0.03, 0.9]])
    .linear(1.14, -2)
    .modulate({ saturation: 0.92 })
    .sharpen({ sigma: 0.6 });

/** Bord de mer de l'accueil : assez clair pour naître du sable de l'ouverture. */
export const bordDeMer = (image) =>
  image.recomb([[1.02, 0.02, 0], [0.01, 1, 0], [0, 0.03, 0.95]]).linear(1.22, 14).modulate({ saturation: 0.85 });
