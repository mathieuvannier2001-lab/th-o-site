// Dépenses et temps notés : leur ligne dans une liste, et la photo du ticket.
import { duree } from '../../lib/bilan';
import type { Depense, Temps } from '../../lib/gestion';
import { html } from '../gabarit';
import { argent } from '../gestion-documents';
import { app, demander, jours } from './noyau';

export const MONTANT_FAUX = 'Écrivez un montant, par exemple 12,90.';

/** Photo réduite avant l'envoi : un ticket reste lisible, et part même avec peu de réseau. */
export async function alleger(f: File): Promise<File> {
  if (!f.type.startsWith('image/') || f.size < 600_000) return f;
  try {
    const image = await createImageBitmap(f);
    const echelle = Math.min(1, 1800 / Math.max(image.width, image.height));
    const toile = Object.assign(document.createElement('canvas'), { width: Math.round(image.width * echelle), height: Math.round(image.height * echelle) });
    toile.getContext('2d')!.drawImage(image, 0, 0, toile.width, toile.height);
    const petit = await new Promise<Blob | null>((fait) => toile.toBlob(fait, 'image/jpeg', 0.82));
    return petit ? new File([petit], f.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : f;
  } catch { return f; }
}
/** Ticket joint à une dépense. `{}` : pas de ticket ; `null` : l'envoi n'a pas marché, la dépense attend. */
export async function ajouterTicket(form: HTMLFormElement, bouton: HTMLElement): Promise<{ ticket?: string; fichier?: string } | null> {
  const f = form.querySelector<HTMLInputElement>('input[type=file]')?.files?.[0];
  if (!f) return {};
  const recu = await demander(bouton, async () => app.source.deposer(await alleger(f), 'ticket'));
  return recu && 'id' in recu ? { ticket: recu.nom, fichier: recu.id } : null;
}


export const ligneDepense = (cle: string, d: Depense, fige = false) => html`<li class="ligne"><p><strong>${d.libelle}, ${argent(d.ttc)}</strong><span>${app.c.nom(d.logement)}, ${jours(d.date, true)}, ${d.refacturee ? 'refacturé au même prix' : 'à notre charge'}${d.ticket ? `, ticket ${d.ticket}` : ', sans ticket'}</span></p>
  <div class="gestion__gestes">${d.fichier && !app.source.exemple && html`<a class="gestion__geste" href="/api/espace/fichier/${d.fichier}" target="_blank" rel="noopener">Ticket<span class="sr-only"> ${d.libelle}</span></a>`}${!fige && html`<button class="gestion__geste" type="button" data-retirer="depenses|${cle}">Supprimer<span class="sr-only"> ${d.libelle}</span></button>`}</div></li>`;
export const ligneTemps = (cle: string, t: Temps, fige = false) => html`<li class="ligne"><p><strong>${t.detail || (t.quoi === 'accueil' ? 'Accueil et messages' : 'Entretien')}, ${duree(t.minutes)}</strong><span>${app.c.nom(t.logement)}, ${jours(t.date, true)}, ${app.c.nomDe(t.qui)}</span></p>
  ${!fige && html`<button class="gestion__geste" type="button" data-retirer="temps|${cle}">Supprimer<span class="sr-only"> ${duree(t.minutes)}</span></button>`}</li>`;
