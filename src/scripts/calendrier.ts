// Calendrier au mois : disponibilités d'une fiche logement et planning du propriétaire (src/components/Calendrier.astro).
// On choisit une arrivée puis un départ, à la souris, au doigt ou au clavier. Les nuits prises se lisent sans se choisir.
import { ajouter, dernierDepart, estOccupee, jourParis, nuits, type Periode } from '../lib/calendrier';

export type Reglages = {
  racine: HTMLElement;
  periodes: Periode[];
  /** Mot lu pour une nuit prise (« occupé » par défaut). */
  mot?: (nuit: string) => string;
  /** Nature d'une nuit prise : les cases dessinent alors des bandes, du soir d'arrivée au matin du départ. */
  nature?: (nuit: string) => string;
  /** Phrase affichée quand on touche une nuit prise. */
  expliquer?: (nuit: string) => string;
  auChoix?: (arrivee: string, depart: string) => void;
  /** Consigne affichée tant que rien n'est choisi. */
  consigne?: string;
};

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const MOIS_MAX = 12;
const date = (jour: string) => new Date(`${jour}T00:00:00Z`);
export const ecrire = (jour: string, options: Intl.DateTimeFormatOptions) => date(jour).toLocaleDateString('fr-FR', { timeZone: 'UTC', ...options });
/** « jeudi 14 janvier » */
export const enClair = (jour: string) => ecrire(jour, { weekday: 'long', day: 'numeric', month: 'long' });
export const compter = (n: number, mot: string) => `${n}\u00a0${mot}${n > 1 ? 's' : ''}`;
export const phraseSejour = (du: string, au: string) => `Du ${enClair(du)} au ${enClair(au)}\u00a0: ${compter(nuits(du, au), 'nuit')}.`;

const moisDe = (jour: string) => jour.slice(0, 7);
/** Même jour, n mois plus loin, ramené à la fin du mois si besoin. */
export const decalerMois = (jour: string, n: number) => {
  const premier = date(`${moisDe(jour)}-01`);
  premier.setUTCMonth(premier.getUTCMonth() + n);
  const debut = premier.toISOString().slice(0, 10);
  const taille = new Date(Date.UTC(premier.getUTCFullYear(), premier.getUTCMonth() + 1, 0)).getUTCDate();
  return `${moisDe(debut)}-${String(Math.min(Number(jour.slice(8)), taille)).padStart(2, '0')}`;
};

export function monterCalendrier({ racine, periodes, mot = () => 'occupé', nature, expliquer, auChoix, consigne = 'Choisissez votre jour d’arrivée.' }: Reglages) {
  const zone = racine.querySelector<HTMLElement>('.cal__mois')!;
  const statut = racine.querySelector<HTMLElement>('[role="status"]')!;
  const effacer = racine.querySelector<HTMLButtonElement>('.cal__effacer')!;
  const fleches = [...racine.querySelectorAll<HTMLButtonElement>('[data-sens]')];

  const aujourdhui = jourParis(new Date());
  const premierMois = `${moisDe(aujourdhui)}-01`;
  const finCalendrier = ajouter(decalerMois(premierMois, MOIS_MAX), -1);
  let occupe = periodes;
  let affiche = premierMois;
  let actif = aujourdhui;
  let arrivee = '';
  let depart = '';
  let colonnes = 1;

  const choisitDepart = () => arrivee !== '' && depart === '';
  const departPossible = (jour: string) => {
    const limite = dernierDepart(arrivee, occupe);
    return jour > arrivee && (limite === null || jour <= limite);
  };
  const arriveePossible = (jour: string) => jour >= aujourdhui && !estOccupee(jour, occupe);
  const choisissable = (jour: string) => (choisitDepart() && departPossible(jour)) || (arriveePossible(jour) && !(choisitDepart() && jour > arrivee));

  const etiquette = (jour: string) => {
    const nom = ecrire(jour, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    if (jour === arrivee) return `${nom}, arrivée`;
    if (jour === depart) return `${nom}, départ`;
    if (jour < aujourdhui) return `${nom}, passé`;
    if (choisitDepart() && departPossible(jour)) return `${nom}, départ possible`;
    return `${nom}, ${estOccupee(jour, occupe) ? mot(jour) : 'libre'}`;
  };

  const caseJour = (jour: string) => {
    const td = document.createElement('td');
    const bouton = document.createElement('button');
    const pris = estOccupee(jour, occupe);
    bouton.type = 'button';
    bouton.dataset.jour = jour;
    bouton.textContent = String(Number(jour.slice(8)));
    bouton.setAttribute('aria-label', etiquette(jour));
    bouton.tabIndex = jour === actif ? 0 : -1;
    if (!choisissable(jour) && !(expliquer && pris)) bouton.setAttribute('aria-disabled', 'true');
    if (nature) {
      const veille = ajouter(jour, -1);
      if (estOccupee(veille, occupe)) td.dataset.matin = nature(veille);
      if (pris) td.dataset.soir = nature(jour);
      // Même séjour la veille et le soir : la bande ne s'interrompt pas.
      if (occupe.some((p) => veille >= p.du && jour < p.au)) td.dataset.suite = nature(jour);
    } else if (jour >= aujourdhui && pris) bouton.dataset.occupe = '';
    if (jour === aujourdhui) bouton.setAttribute('aria-current', 'date');
    if (jour === arrivee || jour === depart) bouton.setAttribute('aria-pressed', 'true');
    if (depart && jour >= arrivee && jour <= depart) td.dataset.sejour = jour === arrivee ? 'arrivee' : jour === depart ? 'depart' : 'nuit';
    td.append(bouton);
    return td;
  };

  const tableau = (premier: string) => {
    const table = document.createElement('table');
    const legende = table.createCaption();
    legende.textContent = ecrire(premier, { month: 'long', year: 'numeric' });
    const entete = table.createTHead().insertRow();
    for (const nom of JOURS) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.abbr = nom;
      th.textContent = nom.slice(0, 2);
      entete.append(th);
    }
    const corps = table.createTBody();
    const decalage = (date(premier).getUTCDay() + 6) % 7;
    let ligne = corps.insertRow();
    for (let i = 0; i < decalage; i++) ligne.insertCell();
    for (let jour = premier; moisDe(jour) === moisDe(premier); jour = ajouter(jour, 1)) {
      if (ligne.cells.length === 7) ligne = corps.insertRow();
      ligne.append(caseJour(jour));
    }
    while (ligne.cells.length < 7) ligne.insertCell();
    return table;
  };

  const annoncer = () => {
    statut.textContent = depart
      ? phraseSejour(arrivee, depart)
      : arrivee ? `Arrivée le ${enClair(arrivee)}. Choisissez votre jour de départ.` : consigne;
    effacer.hidden = !arrivee;
    auChoix?.(arrivee, depart);
  };

  const dessiner = (focus = false) => {
    const dernier = decalerMois(affiche, colonnes - 1);
    if (moisDe(actif) < moisDe(affiche) || moisDe(actif) > moisDe(dernier)) actif = affiche < aujourdhui ? aujourdhui : affiche;
    zone.replaceChildren(...Array.from({ length: colonnes }, (_, i) => tableau(decalerMois(affiche, i))));
    fleches[0].disabled = affiche <= premierMois;
    fleches[1].disabled = moisDe(dernier) >= moisDe(finCalendrier);
    if (focus) zone.querySelector<HTMLElement>(`[data-jour="${actif}"]`)?.focus({ preventScroll: true });
  };

  const allerA = (jour: string) => {
    actif = jour < aujourdhui ? aujourdhui : jour > finCalendrier ? finCalendrier : jour;
    if (moisDe(actif) < moisDe(affiche)) affiche = `${moisDe(actif)}-01`;
    while (moisDe(actif) > moisDe(decalerMois(affiche, colonnes - 1))) affiche = decalerMois(affiche, 1);
    dessiner(true);
  };

  const vider = () => { arrivee = depart = ''; };

  zone.addEventListener('click', (e) => {
    const bouton = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-jour]');
    if (!bouton || bouton.getAttribute('aria-disabled') === 'true') return;
    const jour = bouton.dataset.jour!;
    actif = jour;
    if (choisitDepart() && departPossible(jour)) depart = jour;
    else if (arriveePossible(jour)) { arrivee = jour; depart = ''; }
    else {
      vider();
      dessiner(true);
      annoncer();
      statut.textContent = expliquer!(jour);
      return;
    }
    dessiner(true);
    annoncer();
  });
  zone.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const jour = (e.target as HTMLElement).dataset.jour;
    if (!jour) return;
    const cible = {
      ArrowRight: () => ajouter(jour, 1), ArrowLeft: () => ajouter(jour, -1),
      ArrowDown: () => ajouter(jour, 7), ArrowUp: () => ajouter(jour, -7),
      PageDown: () => decalerMois(jour, 1), PageUp: () => decalerMois(jour, -1),
    }[e.key];
    if (!cible) return;
    e.preventDefault();
    allerA(cible());
  });
  for (const fleche of fleches) {
    fleche.addEventListener('click', () => { affiche = decalerMois(affiche, Number(fleche.dataset.sens)); dessiner(); });
  }
  effacer.addEventListener('click', () => {
    vider();
    dessiner(true);
    annoncer();
  });

  new ResizeObserver(() => {
    const n = zone.clientWidth >= 580 ? 2 : 1;
    if (n === colonnes && zone.childElementCount) return;
    colonnes = n;
    dessiner();
  }).observe(zone);
  annoncer();

  return {
    /** Remplace les nuits prises et oublie le choix en cours ; `message` s'affiche sous le calendrier. */
    definir(nouvelles: Periode[], message?: string) {
      occupe = nouvelles;
      vider();
      dessiner(Boolean(message) || zone.contains(document.activeElement));
      annoncer();
      if (message) statut.textContent = message;
    },
  };
}
