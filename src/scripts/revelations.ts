// Révélations au défilement : une arche s'ouvre, une signature s'écrit, une carte se dessine,
// la première fois que l'élément entre à l'écran (une seule fois). Les états cachés vivent dans
// src/styles/mouvement.css et ne s'appliquent qu'avec JavaScript et hors mouvement réduit.
const racine = document.documentElement;

// Une arche ne s'ouvre que sur sa photo : on attend qu'elle soit décodée, sans dépasser 0,7 s.
function photoPrete(cible: Element): Promise<unknown> {
  const image = cible.querySelector('img');
  if (!image || (image.complete && image.naturalWidth > 0)) return Promise.resolve();
  return Promise.race([image.decode().catch(() => undefined), new Promise((fin) => setTimeout(fin, 700))]);
}

function observer() {
  const cibles = [...document.querySelectorAll<HTMLElement>('[data-revele]:not(.est-revele)')];
  if (!('IntersectionObserver' in window)) {
    for (const cible of cibles) cible.classList.add('est-revele');
    return;
  }
  const observateur = new IntersectionObserver(
    (entrees) => {
      for (const entree of entrees) {
        if (!entree.isIntersecting) continue;
        const cible = entree.target;
        observateur.unobserve(cible);
        photoPrete(cible).then(() => cible.classList.add('est-revele'));
      }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.12 },
  );
  for (const cible of cibles) observateur.observe(cible);
}

// Chrome ne lance aucune transition avant le premier vrai rendu de la page : une arche déjà à l'écran
// s'afficherait d'un coup. On attend donc le premier affichage (avec un filet si l'information tarde).
let lance = false;
const demarrer = () => {
  if (lance) return;
  lance = true;
  observer();
};
const dejaAffiche = performance.getEntriesByType?.('paint').some((e) => e.name === 'first-contentful-paint');
if (dejaAffiche) {
  demarrer();
} else if (typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes?.includes('paint')) {
  new PerformanceObserver((liste, po) => {
    if (!liste.getEntries().some((e) => e.name === 'first-contentful-paint')) return;
    po.disconnect();
    demarrer();
  }).observe({ type: 'paint', buffered: true });
  setTimeout(demarrer, 600);
} else {
  setTimeout(demarrer, 150);
}

// Le script s'est lancé : le filet de sécurité posé dans <head> n'a plus lieu d'être.
racine.classList.add('revelations-pretes');
