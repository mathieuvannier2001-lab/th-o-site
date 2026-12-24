// Espace propriétaire d'exemple : tout se passe dans la page, rien n'est envoyé.
import { jourParis, nuits, type Periode } from '../lib/calendrier';
import { compter, decalerMois, ecrire, enClair, monterCalendrier, phraseSejour } from './calendrier';
import { ecrireMesDates, jourRelatif, lireMesDates, lireSejours, type Sejour } from './exemple';

const aujourdhui = jourParis(new Date());
const creer = <K extends keyof HTMLElementTagNameMap>(nom: K, proprietes: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(nom), proprietes);
const estSejour = (p: Periode): p is Sejour => 'plateforme' in p;

for (const temps of document.querySelectorAll<HTMLTimeElement>('time[data-relatif]')) {
  temps.dateTime = jourRelatif(JSON.parse(temps.dataset.relatif!));
  temps.textContent = enClair(temps.dateTime);
}
const moisPasse = ecrire(decalerMois(aujourdhui, -1), { month: 'long' });
for (const el of document.querySelectorAll('[data-mois-passe]')) el.textContent = `${/^[aeiou]/.test(moisPasse) ? 'd’' : 'de '}${moisPasse}`;

const panneaux = [...document.querySelectorAll<HTMLElement>('[data-panneau]')];
for (const panneau of panneaux) {
  const logement = panneau.dataset.panneau!;
  const sejours = lireSejours(panneau.dataset.planning!);
  let miennes = lireMesDates(logement);
  const toutes = () => [...sejours, ...miennes].sort((a, b) => a.du.localeCompare(b.du));
  const periodeDe = (nuit: string) => toutes().find((p) => nuit >= p.du && nuit < p.au)!;

  // Où en est le logement, en une phrase.
  const situer = () => {
    const ici = periodeDe(aujourdhui);
    const suivante = toutes().find((p) => p.du > aujourdhui || (p.du === aujourdhui && p !== ici));
    const debut = !ici ? 'Votre logement est libre ce soir.'
      : estSejour(ici) ? `Des voyageurs sont chez vous jusqu’au ${enClair(ici.au)}.` : `Vous êtes chez vous jusqu’au ${enClair(ici.au)}.`;
    document.querySelector(`[data-situation="${logement}"]`)!.textContent = suivante ? `${debut} Prochaine arrivée le ${enClair(suivante.du)}.` : debut;
  };

  const listerVenues = () => {
    const evenements = toutes().flatMap((p) => [{ sens: 'depart', jour: p.au, p }, { sens: 'arrivee', jour: p.du, p }])
      .filter((e) => e.jour >= aujourdhui)
      .sort((a, b) => a.jour.localeCompare(b.jour) || b.sens.localeCompare(a.sens))
      .slice(0, 4);
    panneau.querySelector('[data-a-venir]')!.replaceChildren(...evenements.map(({ sens, jour, p }) => {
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
      const detail = !estSejour(p) ? (arrive ? 'Le logement est prêt pour vous.' : 'Ménage et linge dans la foulée.')
        : arrive ? `Séjour de ${compter(nuits(p.du, p.au), 'nuit')}, réservé sur ${p.plateforme}.` : `Séjour ${p.plateforme}. Ménage et linge dans la foulée.`;
      const texte = creer('div');
      texte.append(
        creer('p', { className: 'a-venir__quoi', textContent: `${estSejour(p) ? (arrive ? 'Arrivée' : 'Départ') : arrive ? 'Votre arrivée' : 'Votre départ'}${arrive ? '' : ' avant 11\u00a0h'}` }),
        creer('p', { className: 'a-venir__detail', textContent: detail }),
      );
      li.append(quand, texte);
      return li;
    }));
  };

  const garder = panneau.querySelector<HTMLButtonElement>('[data-garder]')!;
  let choix: Periode | undefined;
  const calendrier = monterCalendrier({
    racine: panneau.querySelector<HTMLElement>('.cal')!,
    periodes: toutes(),
    mot: (nuit) => (estSejour(periodeDe(nuit)) ? 'réservé' : 'vos dates'),
    nature: (nuit) => (estSejour(periodeDe(nuit)) ? 'voyageurs' : 'proprietaire'),
    expliquer: (nuit) => {
      const p = periodeDe(nuit);
      return `${phraseSejour(p.du, p.au)} ${estSejour(p) ? `Réservé sur ${p.plateforme}.` : 'Vos dates, fermées aux voyageurs.'}`;
    },
    consigne: 'Touchez un séjour pour le détail, ou une date libre pour vous la garder.',
    auChoix: (du, au) => {
      choix = au ? { du, au } : undefined;
      garder.hidden = !choix;
    },
  });

  const bloc = panneau.querySelector<HTMLElement>('.panneau__mes-dates')!;
  const listerMiennes = () => {
    bloc.hidden = miennes.length === 0;
    bloc.querySelector('ul')!.replaceChildren(...miennes.map((p) => {
      const li = creer('li');
      const liberer = creer('button', { type: 'button', textContent: 'Libérer ces dates' });
      liberer.addEventListener('click', () => changer(miennes.filter((autre) => autre !== p), 'Dates de nouveau ouvertes aux voyageurs. Exemple\u00a0: rien n’est envoyé.'));
      li.append(creer('span', { textContent: phraseSejour(p.du, p.au) }), liberer);
      return li;
    }));
  };
  const actualiser = () => { situer(); listerVenues(); listerMiennes(); };
  function changer(nouvelles: Periode[], message: string) {
    miennes = nouvelles.sort((a, b) => a.du.localeCompare(b.du));
    ecrireMesDates(logement, miennes);
    calendrier.definir(toutes(), message);
    actualiser();
  }
  garder.addEventListener('click', () => {
    if (choix) changer([...miennes, choix], 'Dates gardées pour vous, fermées aux voyageurs. Exemple\u00a0: rien n’est envoyé.');
  });
  actualiser();

  // Accord : la réponse remplace la demande, et peut se reprendre.
  const accord = panneau.querySelector<HTMLElement>('.accord')!;
  const accorder = accord.querySelector<HTMLButtonElement>('[data-accorder]');
  const annuler = accord.querySelector<HTMLButtonElement>('.accord__annuler');
  const reponse = accord.querySelector<HTMLElement>('[data-fait]');
  const repondre = (donne: boolean) => {
    accord.querySelector<HTMLElement>('.accord__demande')!.hidden = donne;
    reponse!.textContent = donne ? reponse!.dataset.fait! : '';
    annuler!.hidden = !donne;
    document.querySelector<HTMLElement>(`[data-attente="${logement}"] a`)!.hidden = donne;
    accord.querySelector('h2')!.textContent = donne ? 'Vos accords' : 'Votre accord est attendu';
    (donne ? annuler! : accorder!).focus();
  };
  accorder?.addEventListener('click', () => repondre(true));
  annuler?.addEventListener('click', () => repondre(false));
}

// Changer de logement change tout l'espace.
const choix = [...document.querySelectorAll<HTMLInputElement>('input[name="logement"]')];
const montrer = () => {
  const logement = choix.find((c) => c.checked)?.value ?? choix[0].value;
  for (const el of document.querySelectorAll<HTMLElement>('[data-panneau], [data-situation], [data-photo], [data-attente]')) {
    el.hidden = (el.dataset.panneau ?? el.dataset.situation ?? el.dataset.photo ?? el.dataset.attente) !== logement;
  }
};
for (const c of choix) c.addEventListener('change', montrer);
montrer();
