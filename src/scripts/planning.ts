// Planning d'un logement, tel que le lit son propriétaire : une phrase, et les prochaines venues. Sert à l'exemple et au vrai espace.
import { nuits, type Periode } from '../lib/calendrier';
import { compter, ecrire, enClair, phraseSejour } from './calendrier';

/** Sans plateforme, ce sont les dates du propriétaire. */
export type Venue = Periode & { plateforme?: string };
const creer = <K extends keyof HTMLElementTagNameMap>(nom: K, proprietes: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(nom), proprietes);
const parDate = (a: Venue, b: Venue) => (a.du < b.du ? -1 : 1);
export const venueDe = (nuit: string, venues: Venue[]) => venues.find((p) => nuit >= p.du && nuit < p.au);
const reservee = (p: Venue) => (p.plateforme === 'Autre' ? 'Réservé en direct.' : `Réservé sur ${p.plateforme}.`);

/** « Des voyageurs sont chez vous jusqu'au jeudi 14 janvier. Prochaine arrivée le… » */
export function situer(venues: Venue[], aujourdhui: string): string {
  const ici = venueDe(aujourdhui, venues);
  const suivante = [...venues].sort(parDate).find((p) => p.du > aujourdhui || (p.du === aujourdhui && p !== ici));
  const debut = !ici ? 'Votre logement est libre ce soir.' : ici.plateforme ? `Des voyageurs sont chez vous jusqu’au ${enClair(ici.au)}.` : `Vous êtes chez vous jusqu’au ${enClair(ici.au)}.`;
  return suivante ? `${debut} Prochaine arrivée le ${enClair(suivante.du)}.` : debut;
}
/** Phrase affichée quand on touche une nuit prise. */
export const expliquer = (p: Venue, siennes = 'Vos dates, fermées aux voyageurs.') => `${phraseSejour(p.du, p.au)} ${p.plateforme ? reservee(p) : siennes}`;

/** Changer de logement change tout l'espace. */
export function choisirLogement() {
  const choix = [...document.querySelectorAll<HTMLInputElement>('input[name="logement"]')];
  const montrer = () => {
    const logement = choix.find((c) => c.checked)?.value ?? choix[0].value;
    for (const el of document.querySelectorAll<HTMLElement>('[data-panneau], [data-situation], [data-photo], [data-attend]')) {
      el.hidden = (el.dataset.panneau ?? el.dataset.situation ?? el.dataset.photo ?? el.dataset.attend) !== logement;
    }
  };
  for (const c of choix) c.addEventListener('change', montrer);
  montrer();
}

export function listerVenues(ou: Element, venues: Venue[], aujourdhui: string) {
  const evenements = venues.flatMap((p) => [{ sens: 'depart', jour: p.au, p }, { sens: 'arrivee', jour: p.du, p }])
    .filter((e) => e.jour >= aujourdhui)
    .sort((a, b) => a.jour.localeCompare(b.jour) || b.sens.localeCompare(a.sens))
    .slice(0, 4);
  ou.replaceChildren(...evenements.map(({ sens, jour, p }) => {
    const li = creer('li');
    li.dataset.sens = sens;
    const quand = creer('time', { dateTime: jour });
    quand.append(
      creer('span', { textContent: ecrire(jour, { weekday: 'short' }), ariaHidden: 'true' }),
      creer('strong', { textContent: ecrire(jour, { day: 'numeric' }), ariaHidden: 'true' }),
      creer('span', { textContent: ecrire(jour, { month: 'short' }), ariaHidden: 'true' }),
      creer('span', { textContent: enClair(jour), className: 'sr-only' }),
    );
    const arrive = sens === 'arrivee';
    const origine = p.plateforme === 'Autre' ? 'réservé en direct' : `réservé sur ${p.plateforme}`;
    const detail = !p.plateforme ? (arrive ? 'Le logement est prêt pour vous.' : 'Ménage et linge dans la foulée.')
      : arrive ? `Séjour de ${compter(nuits(p.du, p.au), 'nuit')}, ${origine}.` : `Séjour ${p.plateforme === 'Autre' ? 'en direct' : p.plateforme}. Ménage et linge dans la foulée.`;
    const texte = creer('div');
    texte.append(
      creer('p', { className: 'a-venir__quoi', textContent: `${p.plateforme ? (arrive ? 'Arrivée' : 'Départ') : arrive ? 'Votre arrivée' : 'Votre départ'}${arrive ? '' : ' avant 11\u00a0h'}` }),
      creer('p', { className: 'a-venir__detail', textContent: detail }),
    );
    li.append(quand, texte);
    return li;
  }));
}
