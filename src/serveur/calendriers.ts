// Relevé des calendriers Airbnb et Booking.com : les réservations deviennent des séjours dans l'espace.
import { baseReelle } from '../data/gestion';
import { jourParis } from '../lib/calendrier';
import { rapprocher, type Flux, type SejourLu } from '../lib/sejours';
import { liensDe, plateformeDe as plateforme, telecharger } from './flux';
import { horloge } from './horloge';
import { changerDocument } from './magasin';

const court = (s: SejourLu) => [s.arrivee, s.depart].map((d) => d.split('-').reverse().slice(0, 2).join('/')).join(' au ');

/** Relève tous les logements, puis range ce qui a changé. Une plateforme muette ne fait rien disparaître. */
export async function synchroniser() {
  const lus = await Promise.all(baseReelle.logements.map(async ({ id }) => {
    const liens = liensDe(id);
    const essais = await Promise.allSettled(liens.map(telecharger));
    const muets = liens.filter((_, i) => essais[i].status === 'rejected').map(plateforme);
    if (muets.length) console.error('calendriers muets', id, muets.join(', '));
    const flux: Flux[] = essais.flatMap((e, i) => (e.status === 'fulfilled' ? [{ plateforme: plateforme(liens[i]), evenements: e.value }] : []));
    return { id, flux, muets, relie: liens.length > 0 };
  }));
  const maintenant = horloge.maintenant();
  const aujourdhui = jourParis(maintenant);
  return changerDocument('etat', (avant) => {
    const etat = structuredClone(avant);
    const raconter = (texte: string) => etat.historique.unshift({ le: maintenant.toISOString(), par: 'Calendriers', texte });
    for (const { id, flux, muets, relie } of lus) {
      if (!relie) continue;
      const gardes = new Set([etat.menages, etat.montants, etat.chronos, etat.ecartes].flatMap(Object.keys));
      const siennes = Object.values(etat.demandes).filter((d) => d.logement === id && d.etat === 'faite');
      const suite = rapprocher(id, etat.sejours, flux, aujourdhui, gardes, siennes);
      const nom = baseReelle.logements.find((l) => l.id === id)!.nom;
      for (const [cle, s] of Object.entries(suite)) {
        const connu = etat.sejours[cle];
        if (!connu) raconter(`Nouvelle réservation : ${nom}, ${court(s)}, ${s.plateforme}`);
        else if (connu.arrivee !== s.arrivee || connu.depart !== s.depart) raconter(`Dates changées : ${nom}, ${court(s)}, ${s.plateforme}`);
      }
      for (const [cle, s] of Object.entries(etat.sejours)) if (!(cle in suite)) raconter(`Réservation annulée : ${nom}, ${court(s)}, ${s.plateforme}`);
      etat.sejours = suite;
      etat.releves[id] = { le: maintenant.toISOString(), muets };
    }
    etat.historique.length = Math.min(etat.historique.length, 100);
    return { valeur: etat, retour: null };
  });
}
