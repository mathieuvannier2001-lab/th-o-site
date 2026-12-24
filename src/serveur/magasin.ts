// Rangement de l'espace dans Netlify Blobs, à Francfort. Un document pour les données, un pour les accès.
// Chaque changement relit le document et ne l'écrit que si personne ne l'a changé entre-temps : deux saisies au même
// moment sont gardées toutes les deux. Une copie est mise de côté chaque jour (synchroniser.mts).
import { getStore } from '@netlify/blobs';
import { etatDepart } from '../data/gestion';
import type { Role } from '../lib/actions';
import { jourParis } from '../lib/calendrier';
import { etatVide, type Etat } from '../lib/gestion';
import { horloge } from './horloge';

// La région se répète à chaque appel : l'oublier une fois ouvrirait un autre magasin, vide.
export const magasin = () => getStore({ name: 'espace', region: 'eu-central-1', consistency: 'strong' });

/** `empreinte` : le lien lui-même n'est jamais enregistré. `version` change quand l'accès est coupé. */
export type Acces = { role: Role; qui: string; nom: string; version: number; lien: { empreinte: string; finLe: string } | null; creeLe: string; vuLe: string | null; coupe?: true };
type Documents = { etat: Etat; acces: Record<string, Acces> };

const neuf: { [K in keyof Documents]: () => Documents[K] } = { etat: () => etatDepart(jourParis(horloge.maintenant())), acces: () => ({}) };
/** Une donnée ajoutée au modèle après coup existe toujours, même dans un document ancien. */
const completer = <K extends keyof Documents>(nom: K, lu: Documents[K]): Documents[K] => (nom === 'etat' ? { ...etatVide((lu as Etat).debut), ...lu } : lu);

export async function lireDocument<K extends keyof Documents>(nom: K): Promise<{ valeur: Documents[K]; etag?: string }> {
  const lu = await magasin().getWithMetadata(nom, { type: 'json' });
  return lu ? { valeur: completer(nom, lu.data), etag: lu.etag } : { valeur: neuf[nom]() };
}

/** Relit, change, écrit ; recommence si quelqu'un d'autre a écrit entre-temps. `faire` peut refuser en levant une erreur. */
export async function changerDocument<K extends keyof Documents, R>(nom: K, faire: (valeur: Documents[K]) => { valeur: Documents[K]; retour: R }): Promise<{ valeur: Documents[K]; retour: R }> {
  for (let essai = 0; essai < 8; essai++) {
    const { valeur: avant, etag } = await lireDocument(nom);
    const { valeur, retour } = faire(avant);
    if (valeur === avant) return { valeur, retour };
    const { modified } = await magasin().setJSON(nom, valeur, etag ? { onlyIfMatch: etag } : { onlyIfNew: true });
    if (modified) return { valeur, retour };
    await new Promise((suite) => setTimeout(suite, 40 * 2 ** essai * Math.random() + 20));
  }
  throw new Error('trop de saisies en même temps');
}
