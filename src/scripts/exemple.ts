// Planning d'exemple de la maquette : séjours fictifs calés sur la semaine en cours, et dates que l'on se réserve
// dans l'espace propriétaire (gardées le temps de la visite, dans ce navigateur seulement).
import { ajouter, jourParis, lundiDe, type Periode } from '../lib/calendrier';

export type Sejour = Periode & { plateforme: string; voyageurs: number };

const lundi = () => lundiDe(jourParis(new Date()));
export const jourRelatif = ([semaine, jour]: [number, number]) => ajouter(lundi(), semaine * 7 + jour);

export const lireSejours = (texte: string): Sejour[] =>
  (JSON.parse(texte) as [number, number, number, string, number][])
    .map(([semaine, jour, n, plateforme, voyageurs]) => {
      const du = jourRelatif([semaine, jour]);
      return { du, au: ajouter(du, n), plateforme, voyageurs };
    });

const cle = (logement: string) => `ss-dates-${logement}`;
export const lireMesDates = (logement: string): Periode[] => {
  try { return JSON.parse(sessionStorage.getItem(cle(logement)) ?? '[]'); } catch { return []; }
};
export const ecrireMesDates = (logement: string, dates: Periode[]) => {
  try { sessionStorage.setItem(cle(logement), JSON.stringify(dates)); } catch { /* navigation privée : l'exemple vit sur la page */ }
};
