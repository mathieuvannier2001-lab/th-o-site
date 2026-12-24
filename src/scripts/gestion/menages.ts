// Noter un ménage : on touche le temps passé, c'est enregistré. Sert à Théo et Kevin comme à la personne au ménage.
import { duree } from '../../lib/bilan';
import { sejoursRetenus, type Menage, type Prix } from '../../lib/gestion';
import { compter } from '../calendrier';
import { html, poser, type Morceau } from '../gabarit';
import { argent, leJour } from '../gestion-documents';
import { agir, annoncer, app, enListe, enSaisie, equipePresente, id, lireMontant, racine, rendre, surClic } from './noyau';

type Depart = { id: string; logement: string; depart: string; nuits: number; plateforme: string };

/** Personnes choisies et prix en cours de saisie sur une carte, gardés quand la page se redessine. */
const choisis = new Map<string, string[]>();
type Saisi = { mode: Prix['mode'] | 'habituel'; texte: string };
const prixSaisis = new Map<string, Record<string, Saisi>>();
const ouverts = new Set<string>();
const seul = () => app.vue.role === 'menage';

/** Qui propose-t-on ? La personne au ménage, elle-même ; sinon l'équipe du dernier ménage ici, puis soi. */
export function habitues(logement: string): string[] {
  if (seul()) return [app.vue.qui];
  const presents = equipePresente().map(([q]) => q);
  const dernier = sejoursRetenus(app.vue.etat, logement).reverse().map((s) => app.vue.etat.menages[s.id]).find((m) => m && !m.aucun);
  const memes = dernier?.qui.filter((q) => presents.includes(q)) ?? [];
  return memes.length ? memes : presents.includes(app.vue.qui) ? [app.vue.qui] : presents.slice(0, 1);
}
/** Le choix en cours, sans une personne qu'on vient d'ajouter puis d'annuler. */
const choisiPour = (cle: string) => {
  const tous = choisis.get(cle);
  const presents = tous?.filter((q) => Object.hasOwn(app.vue.etat.equipe, q));
  return tous?.length && !presents!.length ? undefined : presents;
};

/** « 45 € », « 20 € de l'heure » : le prix convenu, tel qu'il se dit. */
export const direPrix = (p: Prix) => `${argent(p.montant)}${p.mode === 'heure' ? ' de l’heure' : ''}`;
const deQui = (nom: string) => (/^(?:[aeiouhàâäéèêëîïôöùûü]|y[^aeiou])/i.test(nom) ? `d’${nom}` : `de ${nom}`);
const enTexte = (prix: Menage['prix']) => Object.fromEntries(Object.entries(prix ?? {}).map(([q, p]): [string, Saisi] => [q, { mode: p.mode, texte: enSaisie(p.montant) }]));

/** Où l'on est : la carte d'un séjour, ou le formulaire d'un ménage à part. */
type Lieu = { cle: string; logement: string; mois: string };
const lieuDe = (el: HTMLElement): Lieu => {
  const cle = el.closest<HTMLElement>('[data-lieu]')!.dataset.lieu!;
  const s = app.vue.etat.sejours[cle];
  if (s) return { cle, logement: s.logement, mois: s.depart.slice(0, 7) };
  const champ = (n: string) => (el.closest('form')!.elements.namedItem(n) as HTMLInputElement).value;
  return { cle, logement: champ('logement'), mois: (champ('date') || app.vue.aujourdhui).slice(0, 7) };
};

/** Le prix de chaque personne payée, pour ce ménage seulement : l'habituel, un prix fixe ou un prix de l'heure. */
export function blocPrix({ cle, logement, mois }: Lieu, qui: string[]): Morceau {
  if (seul()) return html``;
  return html`${qui.filter(app.c.paye).map((q) => {
    const nom = `prix-${cle}-${q}`.replace(/[^\w-]/g, '-');
    const habituel = app.c.prixHabituel(q, logement, mois);
    const { mode, texte } = prixSaisis.get(cle)?.[q] ?? { mode: 'habituel', texte: '' };
    const choix = [['habituel', `Habituel : ${habituel ? direPrix(habituel) : 'à régler'}`], ['forfait', 'Prix fixe'], ['heure', 'À l’heure']] as const;
    return html`<fieldset class="pastilles prix" data-prix-de="${q}"><legend>Prix ${deQui(app.c.nomDe(q))} pour ce ménage</legend>
      ${choix.map(([v, t]) => html`<label class="pastille"><input type="radio" name="${nom}" value="${v}" id="${nom}-${v}" data-prix-mode ${v === mode && html`checked`}><span>${t}</span></label>`)}
      ${mode !== 'habituel' && html`<div class="champ prix__montant"><label for="${nom}-montant">${mode === 'heure' ? 'Prix de l’heure' : 'Prix de ce ménage'}</label>
        <div class="champ__saisie"><input type="text" id="${nom}-montant" data-prix-montant inputmode="decimal" autocomplete="off" value="${texte}" aria-describedby="${nom}-erreur"><span class="champ__suffixe" aria-hidden="true">€</span></div>
        <p class="champ__erreur" id="${nom}-erreur" hidden></p></div>`}</fieldset>`;
  })}`;
}
/** Prix à enregistrer avec le ménage ; false si l'un d'eux ne se lit pas : il est montré, et rien n'est noté. */
export function prixChoisis(cle: string, qui: string[]): Menage['prix'] | false {
  const prix: Record<string, Prix> = {};
  for (const q of qui.filter(app.c.paye)) {
    const saisi = prixSaisis.get(cle)?.[q];
    if (!saisi || saisi.mode === 'habituel') continue;
    const montant = lireMontant(saisi.texte);
    if (montant === null) {
      const champ = racine.querySelector<HTMLInputElement>(`[data-lieu="${CSS.escape(cle)}"] [data-prix-de="${CSS.escape(q)}"] [data-prix-montant]`);
      const erreur = champ && document.getElementById(champ.getAttribute('aria-describedby')!);
      if (champ && erreur) { champ.setAttribute('aria-invalid', 'true'); erreur.textContent = `Écrivez un prix, par exemple ${saisi.mode === 'heure' ? '20' : '45'} ou 22,50.`; erreur.hidden = false; champ.focus(); }
      return false;
    }
    prix[q] = { mode: saisi.mode, montant };
  }
  return Object.keys(prix).length ? prix : undefined;
}
/** Ce ménage est noté : le prochain repart du prix habituel. */
export const oublierSaisie = (cle: string) => { choisis.delete(cle); prixSaisis.delete(cle); };
/** « , 62,50 € » à la suite de la durée, quand un prix a été fixé pour ce ménage. */
export const suitePrix = (prix: Menage['prix']) => Object.values(prix ?? {}).map((p) => `, ${direPrix(p)}`).join('');

/** Qui, et à quel prix. Un prestataire qui n'est pas dans la liste s'ajoute d'ici. */
export const quiEtPrix = (nom: string, lieu: Lieu, choix: string[]) => html`<div class="qui-et-prix" data-lieu="${lieu.cle}">
  ${pastilles(nom, lieu.cle, choix, html`<button class="pastille pastille--ajout" type="button" data-ajouter-prestataire aria-expanded="false"><span>Ajouter un prestataire</span></button>`)}
  <div class="ajout-prestataire" data-nouveau hidden><div class="champ"><label for="${nom}-nouveau">Nom du prestataire</label><input type="text" id="${nom}-nouveau" data-nom-prestataire maxlength="40" autocomplete="off" aria-describedby="${nom}-nouveau-erreur"><p class="champ__erreur" id="${nom}-nouveau-erreur" hidden></p></div>
    <button class="bouton bouton--clair" type="button" data-creer-prestataire>Ajouter</button></div>
  <div data-zone-prix>${blocPrix(lieu, choix)}</div></div>`;

const pastilles = (nom: string, cle: string, choix: string[], suite: Morceau) => html`<fieldset class="pastilles" data-qui="${cle}"><legend>Fait par</legend>
  ${equipePresente().map(([q, p]) => html`<label class="pastille"><input type="checkbox" name="${nom}" value="${q}" id="${`${nom}-${q}`}" ${choix.includes(q) && html`checked`}><span>${p.nom}</span></label>`)}${suite}</fieldset>`;

/** Les temps autour de l'habitude du logement : un geste suffit presque toujours. */
const autour = (u: number) => [-30, -15, 0, 15, 30].map((n) => u + n).filter((n) => n >= 15);

/** Temps passé et heures précises, pour un séjour. `noteDeja` : on corrige. */
export function saisieMenage(s: Depart, rang: string, noteDeja?: Menage): Morceau {
  const usuel = noteDeja?.minutes || app.c.regle(s.logement).dureeMenage;
  const qui = choisiPour(s.id) ?? (noteDeja?.qui.length ? noteDeja.qui : habitues(s.logement));
  const nom = app.c.nom(s.logement);
  return html`
    ${!seul() && quiEtPrix(`qui-${rang}`, { cle: s.id, logement: s.logement, mois: s.depart.slice(0, 7) }, qui)}
    <div class="durees" role="group" aria-label="Temps passé, ${nom}"><p class="durees__titre" aria-hidden="true">Temps passé<span data-chacun ${qui.length < 2 && html`hidden`}>, chacun</span></p>
      ${autour(usuel).map((m) => html`<button class="duree" type="button" data-noter="${s.id}|${m}" ${m === usuel && html`data-usuelle`}>${duree(m)}<span class="sr-only"> de ménage, ${nom}</span></button>`)}</div>
    <details class="menage__heures" data-heures="${s.id}" ${ouverts.has(s.id) && html`open`}><summary>Noter les heures précises<span class="sr-only">, ${nom}</span></summary>
      <form class="heures" data-form="heures" data-sejour="${s.id}">
        <div class="champ"><label for="de-${rang}">De</label><input type="time" id="de-${rang}" name="de" required aria-describedby="heures-erreur-${rang}" data-manquant="Indiquez l’heure de début."></div>
        <div class="champ"><label for="a-${rang}">À</label><input type="time" id="a-${rang}" name="a" required aria-describedby="heures-erreur-${rang}" data-manquant="Indiquez l’heure de fin."></div>
        <button class="bouton bouton--clair" type="submit">Noter ces heures</button>
        <p class="champ__erreur" id="heures-erreur-${rang}" hidden></p>
      </form></details>`;
}

const memeJour = (s: Depart) => {
  const arrivee = app.c.arriveeApres(s);
  if (!arrivee || arrivee < app.vue.aujourdhui) return null;
  const heure = app.vue.base.logements.find((l) => l.id === s.logement)?.arrivee ?? '16 h';
  if (arrivee === app.vue.aujourdhui) return html`<span class="alerte">Arrivée aujourd’hui à ${heure}</span>`;
  return html`<span class="menage__suite">Prochaine arrivée le ${leJour(arrivee, { day: 'numeric', month: 'long' })}</span>`;
};

export function carteMenage(s: Depart, i: number): Morceau {
  const nom = app.c.nom(s.logement);
  const { consignes } = app.c.regle(s.logement);
  return html`<li class="menage" data-sejour="${s.id}">
    <div class="menage__tete"><p><strong>${nom}</strong><span>Départ ${s.depart === app.vue.aujourdhui ? 'aujourd’hui' : `du ${leJour(s.depart, { weekday: 'long', day: 'numeric', month: 'long' })}`}, ${compter(s.nuits, 'nuit')}${seul() ? '' : `, ${s.plateforme}`}</span></p>${memeJour(s)}</div>
    ${seul() && consignes && html`<p class="menage__consignes">${consignes}</p>`}
    ${saisieMenage(s, String(i))}
    <div class="menage__plus">
      ${!seul() && html`<button class="lien-geste" type="button" data-sans-menage="${s.id}">Pas de ménage<span class="sr-only">, ${nom}</span></button>
      <button class="lien-geste" type="button" data-ecarter="${s.id}">Ce n’était pas un séjour<span class="sr-only">, ${nom}</span></button>`}
    </div></li>`;
}

/** Enregistre et dit ce qui a été noté. `minutes` : le temps de chacun. */
export function noterMenage(cle: string, minutes: number) {
  const s = app.vue.etat.sejours[cle];
  const qui = choisiPour(cle) ?? (app.vue.etat.menages[cle]?.qui.length ? app.vue.etat.menages[cle].qui : habitues(s.logement));
  if (!qui.length) return annoncer('Dites d’abord qui a fait le ménage.', { erreur: true });
  const prix = prixChoisis(cle, qui);
  if (prix === false) return;
  const noms = enListe(qui.map(app.c.nomDe));
  if (agir({ ou: 'menages', cle, valeur: { qui, minutes, ...(prix && { prix }) } }, `Ménage noté : ${app.c.nom(s.logement)}, ${noms}, ${duree(minutes)}${qui.length > 1 ? ' chacun' : ''}${suitePrix(prix)}.`)) { oublierSaisie(cle); ouverts.delete(cle); correction.cle = null; rendre(); }
}
/** Ménage en cours de correction, dans l'onglet « Ménages ». */
export const correction: { cle: string | null } = { cle: null };
/** Ouvre ou referme une correction : elle repart de ce qui est noté, prix compris. */
export function corriger(cle: string | null) {
  for (const k of [correction.cle, cle]) if (k) oublierSaisie(k);
  correction.cle = cle;
  if (cle) prixSaisis.set(cle, enTexte(app.vue.etat.menages[cle]?.prix));
}

/** Personnes cochées à cet endroit. */
const quiCoches = (cle: string) => [...racine.querySelectorAll<HTMLInputElement>(`[data-qui="${CSS.escape(cle)}"] input:checked`)].map((x) => x.value);
/** Le prestataire entre dans l'équipe et sur la carte. Il prend la place de la personne proposée d'office, pas de celles qu'on a choisies. */
function creer(el: HTMLElement) {
  const { cle } = lieuDe(el);
  const champ = el.closest('[data-lieu]')!.querySelector<HTMLInputElement>('[data-nom-prestataire]')!;
  const nom = champ.value.trim();
  const erreur = document.getElementById(champ.getAttribute('aria-describedby')!)!;
  erreur.hidden = !!nom; erreur.textContent = nom ? '' : 'Écrivez un prénom, un nom ou une société.';
  champ.toggleAttribute('aria-invalid', false);
  if (!nom) { champ.setAttribute('aria-invalid', 'true'); champ.focus(); return; }
  const q = id();
  const avant = choisiPour(cle);
  choisis.set(cle, [...(avant ?? []), q]);
  if (!agir({ ou: 'equipe', cle: q, valeur: { nom, role: 'menage', taux: [] } }, `Prestataire ajouté : ${nom}.`)) { if (avant) choisis.set(cle, avant); else choisis.delete(cle); return; }
  racine.querySelector<HTMLElement>(`[data-lieu="${CSS.escape(cle)}"] [data-prix-de="${CSS.escape(q)}"] input:checked`)?.focus();
}
/** Personnes à proposer pour un ménage à part. */
export const quiHors = () => choisiPour('hors') ?? (equipePresente().some(([q]) => q === app.vue.qui) ? [app.vue.qui] : []);

export function brancherMenages() {
  racine.addEventListener('change', (e) => {
    const groupe = (e.target as HTMLElement).closest<HTMLElement>('[data-qui]');
    if (!groupe) return;
    const qui = [...groupe.querySelectorAll<HTMLInputElement>('input:checked')].map((x) => x.value);
    choisis.set(groupe.dataset.qui!, qui);
    const chacun = groupe.closest('.menage')?.querySelector<HTMLElement>('[data-chacun]');
    if (chacun) chacun.hidden = qui.length < 2;
    const zone = groupe.parentElement!.querySelector('[data-zone-prix]');
    if (zone) poser(zone, blocPrix(lieuDe(groupe), qui));
  });
  // Le prix : le champ apparaît avec le mode, vide, pour ne jamais prendre un prix fixe pour un prix de l'heure.
  racine.addEventListener('change', (e) => {
    const x = e.target as HTMLInputElement;
    if (!x.matches('[data-prix-mode]')) return;
    const lieu = lieuDe(x);
    const q = x.closest<HTMLElement>('[data-prix-de]')!.dataset.prixDe!;
    const mode = x.value as Saisi['mode'];
    prixSaisis.set(lieu.cle, { ...prixSaisis.get(lieu.cle), [q]: { mode, texte: '' } });
    poser(x.closest('[data-zone-prix]')!, blocPrix(lieu, quiCoches(lieu.cle)));
    document.getElementById(x.id)?.focus();
  });
  racine.addEventListener('input', (e) => {
    const x = e.target as HTMLInputElement;
    if (!x.matches('[data-prix-montant]')) return;
    const { cle } = lieuDe(x);
    const q = x.closest<HTMLElement>('[data-prix-de]')!.dataset.prixDe!;
    const saisis = prixSaisis.get(cle)!;
    saisis[q] = { ...saisis[q], texte: x.value };
    x.removeAttribute('aria-invalid');
    document.getElementById(x.getAttribute('aria-describedby')!)!.hidden = true;
  });
  // Un autre logement ou une autre date, pour un ménage à part : le prix habituel change avec.
  racine.addEventListener('change', (e) => {
    const x = e.target as HTMLInputElement;
    const zone = x.matches('[name=logement], [name=date]') && x.closest('form')?.querySelector<HTMLElement>('[data-zone-prix]');
    if (zone) { const lieu = lieuDe(zone); poser(zone, blocPrix(lieu, quiCoches(lieu.cle))); }
  });
  surClic('ajouter-prestataire', (_, b) => {
    const boite = b.closest('[data-lieu]')!.querySelector<HTMLElement>('[data-nouveau]')!;
    boite.hidden = !boite.hidden;
    b.setAttribute('aria-expanded', String(!boite.hidden));
    if (!boite.hidden) boite.querySelector('input')!.focus();
  });
  surClic('creer-prestataire', (_, b) => creer(b));
  // Entrée dans ce champ ajoute la personne, sans envoyer le formulaire autour.
  racine.addEventListener('keydown', (e) => {
    const x = e.target as HTMLElement;
    if (e.key !== 'Enter' || !x.matches('[data-nom-prestataire]')) return;
    e.preventDefault(); creer(x);
  });
  racine.addEventListener('toggle', (e) => {
    const d = e.target as HTMLDetailsElement;
    if (d.dataset.heures) ouverts[d.open ? 'add' : 'delete'](d.dataset.heures);
  }, true);
  racine.addEventListener('submit', (e) => {
    const form = e.target as HTMLFormElement;
    if (form.dataset.form !== 'heures') return;
    e.preventDefault();
    const [de, a] = ['de', 'a'].map((n) => form.elements.namedItem(n) as HTMLInputElement);
    const minutes = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
    const manque = [de, a].find((x) => !x.value);
    // Un ménage qui finit après minuit est rare, mais il se note.
    const total = manque ? 0 : (minutes(a.value) - minutes(de.value) + 1440) % 1440;
    const erreur = form.querySelector<HTMLElement>('.champ__erreur')!;
    const texte = manque ? manque.dataset.manquant! : total < 5 || total > 960 ? 'L’heure de fin doit venir après l’heure de début.' : '';
    erreur.hidden = !texte; erreur.textContent = texte;
    for (const x of [de, a]) x.toggleAttribute('aria-invalid', false);
    if (texte) { const x = manque ?? a; x.setAttribute('aria-invalid', 'true'); x.focus(); } else noterMenage(form.dataset.sejour!, total);
  });
  surClic('noter', (v) => noterMenage(v.slice(0, v.lastIndexOf('|')), Number(v.slice(v.lastIndexOf('|') + 1))));
  surClic('enregistrer-correction', (cle) => noterMenage(cle, app.vue.etat.menages[cle].minutes));
  surClic('sans-menage', (cle) => agir({ ou: 'menages', cle, valeur: { aucun: true } }, `Pas de ménage : ${app.c.nom(app.vue.etat.sejours[cle].logement)}.`));
  surClic('ecarter', (cle) => agir({ ou: 'ecartes', cle, valeur: true }, 'Dates retirées des séjours. Vous les retrouverez dans « Ménages ».'));
}
