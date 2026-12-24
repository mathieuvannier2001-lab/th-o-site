// Des calendriers aux séjours. Airbnb dit ce qui est réservé et ce qui est fermé ; Booking.com écrit tout de la même
// façon (« CLOSED »). Quand les deux calendriers sont reliés entre eux, chacun recopie l'autre : une réservation ne doit
// compter qu'une fois. Tests : tests/sejours.spec.ts.
import { nuits, type Evenement, type Periode } from './calendrier';

export type Plateforme = 'Airbnb' | 'Booking.com' | 'Autre';
export type SejourLu = {
  logement: string; arrivee: string; depart: string; plateforme: Plateforme;
  uid?: string; lien?: string;
  /** Ajouté par l'équipe : aucun calendrier ne peut le retirer. */
  manuel?: true;
};
export type Flux = { plateforme: 'Airbnb' | 'Booking.com'; evenements: Evenement[] };

/** Au-delà, une fermeture sur Booking.com est une période fermée, pas un voyageur. */
const LONGUE = 28;
const reserve = (e: Evenement) => Boolean(e.lien) || /^r[ée]serv/i.test(e.resume);
const chevauche = (a: Periode, b: Periode) => a.du < b.au && b.du < a.au;
const periode = (s: SejourLu): Periode => ({ du: s.arrivee, au: s.depart });

/** Ce qui reste d'une période une fois retirées celles que l'autre plateforme a déjà. */
function retirer(p: Periode, prises: Periode[]): Periode[] {
  let restes = [p];
  for (const x of prises) restes = restes.flatMap((r) => (!chevauche(r, x) ? [r] : [{ du: r.du, au: x.du }, { du: x.au, au: r.au }].filter((m) => m.du < m.au)));
  return restes;
}

/**
 * Séjours à jour d'un logement. `flux` ne contient que les calendriers lus sans erreur : une plateforme absente ne fait
 * rien disparaître. `gardes` : séjours qui portent une saisie, jamais retirés. `proprietaire` : dates qu'il s'est gardées ;
 * fermées sur Booking.com, elles y ressemblent à une réservation, mais n'en sont pas une.
 */
export function rapprocher(logement: string, connus: Record<string, SejourLu>, flux: Flux[], aujourdhui: string, gardes: Set<string>, proprietaire: Periode[] = []): Record<string, SejourLu> {
  const suite: Record<string, SejourLu> = {};
  const siens = Object.entries(connus).filter(([id, s]) => s.logement === logement || (suite[id] = s, false));
  const pris = new Set<string>();

  /** Le séjour déjà connu derrière un événement : même identifiant, mêmes dates, ou séjour en cours raccourci à aujourd'hui. */
  const retrouver = (plateforme: Plateforme, e: Evenement) => {
    const libres = siens.filter(([id, s]) => !pris.has(id) && (s.plateforme === plateforme || (s.manuel && chevauche(periode(s), e))));
    return libres.find(([, s]) => e.uid !== '' && s.uid === e.uid)
      ?? libres.find(([, s]) => s.arrivee === e.du && s.depart === e.au)
      ?? libres.find(([, s]) => s.manuel)
      ?? libres.find(([, s]) => s.depart === e.au && s.arrivee < e.du && e.du <= aujourdhui);
  };
  const poser = (plateforme: Plateforme, e: Evenement) => {
    const connu = retrouver(plateforme, e);
    if (connu) {
      const [id, s] = connu;
      pris.add(id);
      const commence = s.arrivee < e.du && e.du <= aujourdhui;
      suite[id] = s.manuel ? s : { ...s, uid: e.uid, arrivee: commence ? s.arrivee : e.du, depart: e.au, ...(e.lien && { lien: e.lien }) };
      return;
    }
    let id = `${logement}|${e.du}`;
    for (let n = 2; id in connus || id in suite; n++) id = `${logement}|${e.du}|${n}`;
    pris.add(id);
    suite[id] = { logement, arrivee: e.du, depart: e.au, plateforme, uid: e.uid, ...(e.lien && { lien: e.lien }) };
  };

  const airbnb = flux.find((f) => f.plateforme === 'Airbnb')?.evenements;
  const booking = flux.find((f) => f.plateforme === 'Booking.com')?.evenements;
  airbnb?.filter(reserve).forEach((e) => poser('Airbnb', e));

  // Si Airbnb n'a pas répondu, ses séjours connus servent encore à reconnaître les copies.
  const chezAirbnb = airbnb ? Object.values(suite).filter((s) => s.logement === logement && s.plateforme === 'Airbnb').map(periode)
    : siens.filter(([, s]) => s.plateforme === 'Airbnb').map(([, s]) => periode(s));
  booking?.forEach((e) => {
    if (nuits(e.du, e.au) > LONGUE) return;
    retirer(e, [...chezAirbnb, ...proprietaire]).forEach((r) => poser('Booking.com', { ...e, ...r }));
  });

  // Ce qu'aucun calendrier ne dit plus : une réservation à venir est annulée, le reste a eu lieu.
  for (const [id, s] of siens) {
    if (pris.has(id)) continue;
    const lu = s.plateforme === 'Airbnb' ? airbnb : s.plateforme === 'Booking.com' ? booking : undefined;
    if (!lu || s.manuel || gardes.has(id) || s.arrivee <= aujourdhui) suite[id] = s;
  }
  return Object.fromEntries(Object.entries(suite).sort(([a, x], [b, y]) => x.arrivee.localeCompare(y.arrivee) || a.localeCompare(b)));
}
