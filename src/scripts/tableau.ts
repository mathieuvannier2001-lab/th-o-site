// Tableau de bord du propriétaire : une carte choisit la mesure, une arche choisit le mois. Rien n'est envoyé.
import { comparer, dire, direCourt, euros, reste, total, type Bilan, type Mesure } from '../lib/bilan';
import { jourParis } from '../lib/calendrier';
import { compter, decalerMois, ecrire } from './calendrier';

const calme = matchMedia('(prefers-reduced-motion: reduce)');
const majuscule = (texte: string) => texte[0].toUpperCase() + texte.slice(1);

/** Un nombre glisse de son ancienne valeur à la nouvelle. */
const enCours = new WeakMap<HTMLElement, { image: number; valeur: number }>();
function rouler(el: HTMLElement, vers: number, ecrireNombre: (n: number) => string) {
  const avant = enCours.get(el);
  cancelAnimationFrame(avant?.image ?? 0);
  const etat = { image: 0, valeur: avant?.valeur ?? vers };
  enCours.set(el, etat);
  const de = etat.valeur;
  const finir = () => { etat.valeur = vers; el.textContent = ecrireNombre(vers); };
  if (calme.matches || de === vers) return finir();
  let debut: number | undefined;
  const pas = (instant: number) => {
    debut ??= instant;
    const avance = (instant - debut) / 650;
    if (avance >= 1) return finir();
    etat.valeur = de + (vers - de) * (1 - (1 - avance) ** 4);
    el.textContent = ecrireNombre(Math.round(etat.valeur));
    etat.image = requestAnimationFrame(pas);
  };
  etat.image = requestAnimationFrame(pas);
}

/** `tous` : sept mois, le premier ne sert qu'à comparer. null : mois sans chiffres (pas encore validé, ou avant le début du suivi). */
export function monterTableau(tableau: HTMLElement, tous: (Bilan | null)[]) {
  const [avantPremier, ...bilans] = tous;
  const plein = Number(tableau.dataset.plein);
  const un = <E extends HTMLElement = HTMLElement>(selecteur: string) => tableau.querySelector<E>(selecteur)!;
  const cartes = [...tableau.querySelectorAll<HTMLButtonElement>('.tableau__cartes button')];
  const arches = [...tableau.querySelectorAll<HTMLButtonElement>('.tableau__arches button')];
  const lignes = [...tableau.querySelectorAll<HTMLElement>('[data-parts] li')];

  // Les mois sont comptés à partir d'aujourd'hui : l'arche de droite est le dernier mois terminé.
  const premier = `${jourParis(new Date()).slice(0, 7)}-01`;
  const debuts = bilans.map((_, i) => decalerMois(premier, i - bilans.length));
  const nomDe = (i: number) => ecrire(i < 0 ? decalerMois(debuts[0], -1) : debuts[i], { month: 'long' });
  arches.forEach((arche, i) => {
    arche.querySelector('[data-mois]')!.textContent = ecrire(debuts[i], { month: 'short' });
  });
  tableau.querySelectorAll('[data-ligne-mois]').forEach((th, i) => {
    th.textContent = majuscule(nomDe(i));
    const b = bilans[i];
    const cellules = b ? [euros(total(b.revenus)), euros(total(b.depenses)), euros(reste(b)), String(b.nuits), String(total(b.menages)), dire.temps(total(b.temps))] : [];
    th.parentElement!.querySelectorAll('td').forEach((td, j) => { td.textContent = cellules[j] ?? '–'; });
  });

  let mois = bilans.findLastIndex((b) => b !== null);
  if (mois < 0) return;
  let mesure: Mesure = 'revenus';
  const curseur = un('.tableau__cartes');
  const placer = () => {
    const carte = cartes.find((c) => c.dataset.mesure === mesure)!;
    for (const [nom, valeur] of [['--cx', carte.offsetLeft], ['--cy', carte.offsetTop], ['--cl', carte.offsetWidth], ['--ch', carte.offsetHeight]] as const) {
      curseur.style.setProperty(nom, `${valeur}px`);
    }
  };

  const montrer = () => {
    const [bilan, avant] = [bilans[mois]!, mois ? bilans[mois - 1] : avantPremier];
    const [nom, nomAvant] = [nomDe(mois), nomDe(mois - 1)];
    const [annee, rang] = debuts[mois].split('-').map(Number);
    const jours = new Date(Date.UTC(annee, rang, 0)).getUTCDate();
    tableau.style.setProperty('--mois', String(mois));
    rouler(un('[data-reste]'), reste(bilan), euros);
    un('[data-partage]').style.setProperty('--part', String(total(bilan.depenses) / (total(bilan.revenus) || 1)));
    un('[data-reste-mois]').textContent = `restent en ${nom}, après dépenses`;
    un('[data-nuits]').textContent = `${majuscule(nom)}\u00a0: ${compter(bilan.nuits, 'nuit')} réservées sur ${jours}, en ${compter(bilan.sejours, 'séjour')}.`;

    for (const carte of cartes) {
      const cle = carte.dataset.mesure as Mesure;
      carte.setAttribute('aria-pressed', String(cle === mesure));
      rouler(carte.querySelector('[data-valeur]')!, total(bilan[cle]), dire[cle]);
      carte.querySelector('[data-ecart]')!.textContent = avant ? comparer(cle, total(bilan[cle]), total(avant[cle]), nomAvant) : '';
    }
    placer();

    const carte = cartes.find((c) => c.dataset.mesure === mesure)!;
    const titre = carte.querySelector('.tableau__nom')!.textContent!.trim();
    un('[data-legende-graphe]').textContent = carte.dataset.legende!;
    const plafond = Math.max(...bilans.map((b) => (b ? total(b[mesure]) : 0))) || 1;
    arches.forEach((arche, i) => {
      const b = bilans[i];
      const n = b ? total(b[mesure]) : 0;
      arche.disabled = !b;
      arche.setAttribute('aria-pressed', String(i === mois));
      arche.querySelector<HTMLElement>('[data-niveau]')!.style.setProperty('--niveau', String((n / plafond) * plein));
      arche.querySelector('[data-court]')!.textContent = b ? direCourt(mesure, n) : '–';
      arche.querySelector('[data-nom-mois]')!.textContent = `${majuscule(nomDe(i))}, ${b ? `${titre.toLowerCase()}\u00a0: ${dire[mesure](n)}` : 'pas de chiffres'}`;
    });

    un('[data-titre-detail]').textContent = `${titre} en ${nom}`;
    const noms = (JSON.parse(carte.dataset.noms!) as string[]).slice(0, bilan[mesure].length);
    const somme = total(bilan[mesure]);
    lignes.forEach((ligne, i) => {
      ligne.toggleAttribute('data-vide', i >= noms.length);
      if (i >= noms.length) return;
      ligne.querySelector('[data-part-nom]')!.textContent = noms[i];
      ligne.querySelector('[data-part-valeur]')!.textContent = dire[mesure](bilan[mesure][i]);
      ligne.querySelector<HTMLElement>('.tableau__jauge span')!.style.setProperty('--part', String(bilan[mesure][i] / (somme || 1)));
    });
    return `${majuscule(nom)}, ${titre.toLowerCase()}\u00a0: ${dire[mesure](somme)}.${avant ? ` ${comparer(mesure, somme, total(avant[mesure]), nomAvant)}.` : ''}`;
  };
  const choisir = (change: { mois?: number; mesure?: Mesure }) => {
    const [ancienMois, ancienneMesure] = [mois, mesure];
    mois = change.mois ?? mois;
    mesure = change.mesure ?? mesure;
    if (mois !== ancienMois || mesure !== ancienneMesure) un('[role="status"]').textContent = montrer();
  };

  for (const carte of cartes) carte.addEventListener('click', () => choisir({ mesure: carte.dataset.mesure as Mesure }));
  arches.forEach((arche, i) => arche.addEventListener('click', () => choisir({ mois: i })));
  // Glisser sur les arches, au doigt ou à la souris, fait défiler les mois.
  const rangee = un('.tableau__arches');
  rangee.addEventListener('pointermove', (e) => {
    if (!e.buttons) return;
    const sous = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLButtonElement>('.tableau__arches button');
    const i = sous ? arches.indexOf(sous) : -1;
    if (i >= 0 && bilans[i]) choisir({ mois: i });
  }, { passive: true });

  montrer();
  new ResizeObserver(placer).observe(curseur);
  requestAnimationFrame(() => { tableau.dataset.pret = ''; });
  // Les arches se remplissent quand on les voit.
  const veille = new IntersectionObserver(([entree]) => {
    if (!entree.isIntersecting) return;
    tableau.dataset.vue = '';
    veille.disconnect();
  }, { threshold: 0.3 });
  veille.observe(rangee);
}
for (const tableau of document.querySelectorAll<HTMLElement>('.tableau[data-bilans]')) monterTableau(tableau, JSON.parse(tableau.dataset.bilans!) as Bilan[]);
