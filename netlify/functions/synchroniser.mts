// Toutes les heures : relève les calendriers et garde une copie du jour, deux mois durant.
import { jourParis, ajouter } from '../../src/lib/calendrier';
import { synchroniser } from '../../src/serveur/calendriers';
import { configure } from '../../src/serveur/acces';
import { horloge } from '../../src/serveur/horloge';
import { magasin } from '../../src/serveur/magasin';

export default async function relever() {
  if (!configure()) return new Response(null, { status: 204 });
  const { valeur } = await synchroniser();
  const jour = jourParis(horloge.maintenant());
  const m = magasin();
  const { blobs } = await m.list({ prefix: 'sauvegardes/' });
  if (!blobs.some((b) => b.key === `sauvegardes/${jour}`)) await m.setJSON(`sauvegardes/${jour}`, valeur);
  await Promise.all(blobs.filter((b) => b.key.split('/')[1] < ajouter(jour, -62)).map((b) => m.delete(b.key)));
  return new Response(null, { status: 204 });
}

export const config = { schedule: '23 * * * *' };
