// Services choisis pour l'étude : gardés le temps de la visite (cet onglet seulement), de la page
// Nos services jusqu'au formulaire. Rien n'est envoyé tant que la personne n'envoie pas sa demande.
const CLE = 'ss-services';

export function lireChoix(): string[] {
  try {
    const valeur: unknown = JSON.parse(sessionStorage.getItem(CLE) ?? '[]');
    return Array.isArray(valeur) ? valeur.filter((slug): slug is string => typeof slug === 'string') : [];
  } catch {
    return [];
  }
}

export function ecrireChoix(slugs: string[]) {
  try {
    sessionStorage.setItem(CLE, JSON.stringify(slugs));
  } catch {
    // Stockage refusé : le choix vaut pour la page en cours, sans plus.
  }
}
