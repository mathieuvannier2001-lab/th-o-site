// L'espace réel, servi sur place et rempli de données fictives : celui que la vidéo montre.
import { exemples } from '../../src/data/exemple';
import { etatExemple } from '../../src/data/exemple-gestion';
import { ajouter } from '../../src/lib/calendrier';
import { changerDocument } from '../../src/serveur/magasin';
import { ouvrirServeur, type ServeurEspace } from '../../tests/serveur-espace';

export const JOUR = '2027-01-13';
export const HEURE = `${JOUR}T10:12:00Z`;

export async function ouvrirFictif() {
  const s = await ouvrirServeur();
  s.vider(HEURE);
  const etat = etatExemple(JOUR);
  for (const id of Object.keys(exemples)) etat.releves[id] = { le: `${JOUR}T10:08:00Z`, muets: [] };
  etat.demandes = { d1: { logement: 'appartement-travertin', du: '2027-02-15', au: '2027-02-20', note: 'Vacances en famille', etat: 'attente', le: `${ajouter(JOUR, -1)}T18:40:00Z`, par: 'Camille' } };
  etat.historique = [];
  await changerDocument('etat', () => ({ valeur: etat, retour: null }));
  const theo = await s.connecter(s.jetons.theo);
  const lien = async (role: string, qui: string) => (await s.appeler('POST', 'acces', { cookie: theo, corps: { quoi: 'creer', role, qui } })).corps.jeton as string;
  return { s, lien, liens: { theo: s.jetons.theo, sonia: await lien('menage', 'prestataire') } };
}
export type { ServeurEspace };
