// Documents : aperçu à l'écran, puis impression ou PDF par le navigateur (src/components/Papier.astro).
import { poser } from './gabarit';
import type { Document } from './gestion-documents';

export function monterPapier() {
  const boite = document.querySelector<HTMLDialogElement>('dialog.apercu')!;
  let ouvert: Document;
  let bouton: HTMLElement | null = null;
  boite.addEventListener('close', () => bouton?.focus());
  boite.addEventListener('click', (e) => { if (e.target === boite || (e.target as HTMLElement).closest('[data-fermer]')) boite.close(); });
  const impression = document.createElement('div');
  impression.id = 'impression';
  document.body.append(impression);
  const titrePage = document.title;
  boite.querySelector('[data-imprimer]')!.addEventListener('click', () => {
    poser(impression, ouvert.contenu);
    document.body.classList.add('imprime');
    document.title = ouvert.fichier; // devient le nom du PDF
    print();
  });
  addEventListener('afterprint', () => { document.body.classList.remove('imprime'); document.title = titrePage; impression.replaceChildren(); });
  /** Montre la feuille ; à la fermeture, on retrouve le bouton d'où l'on vient. */
  return (feuille: Document, depuis: HTMLElement) => {
    [ouvert, bouton] = [feuille, depuis];
    poser(boite.querySelector('[data-document-ouvert]')!, feuille.contenu);
    boite.setAttribute('aria-label', feuille.titre);
    boite.showModal();
    boite.scrollTop = 0;
  };
}
