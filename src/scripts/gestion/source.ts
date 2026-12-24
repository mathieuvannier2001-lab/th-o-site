// D'où viennent les données de l'espace, et où vont les saisies : le serveur, ou la mémoire de l'onglet pour l'exemple.
// Sans réseau (cage d'escalier, sous-sol), une saisie est gardée sur le téléphone et part toute seule au retour.
import { appliquer, Refus, type Action, type Contexte, type Role } from '../../lib/actions';
import type { Base, Etat, Plateforme } from '../../lib/gestion';

export type AccesVu = { cle: string; role: Role; qui: string; nom: string; vuLe: string | null; lienJusquau: string | null };
export type Vue = {
  role: Role; qui: string; nom: string; aujourdhui: string; base: Base; etat: Etat;
  /** Autres espaces ouverts sur le même appareil. */
  autres?: Role[];
  agenda?: string; acces?: AccesVu[]; calendriers?: Record<string, Plateforme[]>; copies?: string | null;
};
export type Lien = { cle: string; jeton: string; finLe: string };
export type Source = {
  exemple: boolean;
  lire: () => Promise<Vue>;
  /** Rend l'espace à jour, ou lève Refus (saisie refusée) ou SansReseau (à renvoyer). */
  agir: (actions: Action[]) => Promise<Vue>;
  creerLien: (role: Role, qui: string) => Promise<Vue & Lien>;
  couper: (cle: string) => Promise<Vue>;
  deposer: (fichier: File, genre: 'ticket' | 'document', logement?: string) => Promise<{ id: string; nom: string } | Vue>;
  synchroniser: () => Promise<Vue>;
  sortir: () => Promise<void>;
};
export const ADRESSES: Record<Role, string> = { equipe: '/espace/gestion', menage: '/espace/menage', proprietaire: '/espace/proprietaire' };
export const NOMS_ESPACES: Record<Role, string> = { equipe: 'Espace de gestion', menage: 'Espace ménage', proprietaire: 'Votre espace propriétaire' };
export class SansReseau extends Error {}

export const contexteDe = (v: Vue): Contexte => ({
  base: v.base, aujourdhui: v.aujourdhui, maintenant: new Date().toISOString(), qui: v.qui, nom: v.nom, role: v.role, logements: v.base.logements.map((l) => l.id),
});

async function appeler<T>(chemin: string, options: RequestInit = {}): Promise<T> {
  let reponse: Response;
  // Deux espaces peuvent être ouverts sur l'appareil : la page dit toujours dans lequel elle est.
  const adresse = `/api/espace/${chemin}${chemin.includes('?') ? '&' : '?'}espace=${document.querySelector<HTMLElement>('[data-espace]')!.dataset.espace}`;
  try { reponse = await fetch(adresse, { ...options, signal: AbortSignal.timeout(30_000) }); } catch { throw new SansReseau('Pas de réseau.'); }
  if (reponse.status === 401) { location.replace('/espace'); return new Promise(() => {}); }
  const corps = await reponse.json().catch(() => ({})) as T & { erreur?: string };
  if (reponse.ok) return corps;
  // Une saisie refusée ne passera pas mieux plus tard ; une panne du serveur, si.
  throw reponse.status < 500 && reponse.status !== 429 ? new Refus(corps.erreur ?? 'Demande refusée.') : new SansReseau('Le serveur ne répond pas.');
}
const poster = <T>(chemin: string, corps: object = {}) => appeler<T>(chemin, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });

export const reelle: Source = {
  exemple: false,
  lire: () => appeler('etat'),
  agir: (actions) => poster('agir', { actions }),
  creerLien: (role, qui) => poster('acces', { quoi: 'creer', role, qui }),
  couper: (cle) => poster('acces', { quoi: 'couper', cle }),
  deposer: (fichier, genre, logement = '') => appeler(`fichier?${new URLSearchParams({ genre, logement, nom: fichier.name })}`, { method: 'POST', headers: { 'Content-Type': fichier.type || 'application/octet-stream' }, body: fichier }),
  synchroniser: () => poster('synchroniser'),
  sortir: async () => { await poster('sortir'); },
};

/** Exemple : rien ne sort de l'onglet. */
export function exemple(depart: () => Vue, cle: string): Source & { effacer: () => Promise<Vue> } {
  const lire = (): Vue => {
    try { const v = JSON.parse(sessionStorage.getItem(cle) ?? 'null') as Vue | null; return v?.aujourdhui === depart().aujourdhui ? v : depart(); } catch { return depart(); }
  };
  let vue = lire();
  const garder = (suite: Vue) => {
    vue = suite;
    try { sessionStorage.setItem(cle, JSON.stringify(vue)); } catch { /* navigation privée : l'exemple vit sur la page */ }
    return structuredClone(vue);
  };
  const hasard = () => Math.random().toString(36).slice(2).padEnd(20, '0');
  return {
    exemple: true,
    lire: async () => structuredClone(vue),
    agir: async (actions) => garder({ ...vue, etat: appliquer(vue.etat, actions, contexteDe(vue)).etat }),
    creerLien: async (role, qui) => {
      const lien = { cle: `${role}-${qui}`, jeton: 'exemple', finLe: new Date(Date.now() + 14 * 86_400_000).toISOString() };
      const nom = (role === 'proprietaire' ? vue.etat.proprietaires[qui] : vue.etat.equipe[qui]).nom;
      return { ...garder({ ...vue, acces: [...vue.acces!.filter((a) => a.cle !== lien.cle), { cle: lien.cle, role, qui, nom, vuLe: null, lienJusquau: lien.finLe }] }), ...lien };
    },
    couper: async (qui) => garder({ ...vue, acces: vue.acces!.filter((a) => a.cle !== qui) }),
    deposer: async (fichier, genre, logement) => {
      if (genre === 'ticket') return { id: hasard(), nom: fichier.name };
      const suite = structuredClone(vue);
      suite.etat.documents[hasard()] = { logement: logement!, nom: fichier.name, type: fichier.type, taille: fichier.size, par: vue.nom, le: new Date().toISOString() };
      return garder(suite);
    },
    synchroniser: async () => structuredClone(vue),
    sortir: async () => {},
    effacer: async () => garder(depart()),
  };
}
