// Espace propriétaire d'exemple : tout se passe dans la page, rien n'est envoyé.
import { jourParis, type Periode } from '../lib/calendrier';
import { decalerMois, ecrire, enClair, monterCalendrier, phraseSejour } from './calendrier';
import { ecrireMesDates, jourRelatif, lireMesDates, lireSejours } from './exemple';
import { expliquer, listerVenues, situer, venueDe, type Venue } from './planning';

const aujourdhui = jourParis(new Date());
const creer = <K extends keyof HTMLElementTagNameMap>(nom: K, proprietes: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(nom), proprietes);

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
  const periodeDe = (nuit: string): Venue => venueDe(nuit, toutes())!;

  const garder = panneau.querySelector<HTMLButtonElement>('[data-garder]')!;
  let choix: Periode | undefined;
  const calendrier = monterCalendrier({
    racine: panneau.querySelector<HTMLElement>('.cal')!,
    periodes: toutes(),
    mot: (nuit) => (periodeDe(nuit).plateforme ? 'réservé' : 'vos dates'),
    nature: (nuit) => (periodeDe(nuit).plateforme ? 'voyageurs' : 'proprietaire'),
    expliquer: (nuit) => expliquer(periodeDe(nuit)),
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
  const actualiser = () => {
    document.querySelector(`[data-situation="${logement}"]`)!.textContent = situer(toutes(), aujourdhui);
    listerVenues(panneau.querySelector('[data-a-venir]')!, toutes(), aujourdhui);
    listerMiennes();
  };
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
