// Noter un ménage : on touche le temps passé, c'est enregistré. Sert à Théo et Kevin comme à la personne au ménage.
import { duree } from '../../lib/bilan';
import { sejoursRetenus, type Menage } from '../../lib/gestion';
import { compter } from '../calendrier';
import { html, type Morceau } from '../gabarit';
import { leJour } from '../gestion-documents';
import { agir, annoncer, app, enListe, equipePresente, racine, rendre, surClic } from './noyau';

type Depart = { id: string; logement: string; depart: string; nuits: number; plateforme: string };

/** Personnes choisies sur une carte, gardées quand la page se redessine. */
const choisis = new Map<string, string[]>();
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
const quiPour = (cle: string, logement: string) => choisis.get(cle) ?? habitues(logement);

export const pastilles = (nom: string, cle: string, choix: string[], legende = 'Fait par', aide = '') => html`<fieldset class="pastilles" data-qui="${cle}"><legend>${legende}</legend>
  ${equipePresente().map(([q, p]) => html`<label class="pastille"><input type="checkbox" name="${nom}" value="${q}" id="${`${nom}-${q}`}" ${choix.includes(q) && html`checked`}><span>${p.nom}</span></label>`)}${aide}</fieldset>`;

/** Les temps autour de l'habitude du logement : un geste suffit presque toujours. */
const autour = (u: number) => [-30, -15, 0, 15, 30].map((n) => u + n).filter((n) => n >= 15);

/** Temps passé, chrono et heures précises, pour un séjour. `noteDeja` : on corrige. */
export function saisieMenage(s: Depart, rang: string, noteDeja?: Menage): Morceau {
  const usuel = noteDeja?.minutes || app.c.regle(s.logement).dureeMenage;
  const qui = choisis.get(s.id) ?? (noteDeja?.qui.length ? noteDeja.qui : habitues(s.logement));
  const chrono = app.vue.etat.chronos[s.id];
  const nom = app.c.nom(s.logement);
  const heure = (iso: string) => new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).format(new Date(iso));
  return html`
    ${!seul() && pastilles(`qui-${rang}`, s.id, qui)}
    ${chrono ? html`<div class="menage__chrono"><p><strong>${app.c.nomDe(chrono.qui)}</strong> a commencé à ${heure(chrono.debut).replace(':', ' h ')}.</p>
      <div class="gestion__gestes"><button class="bouton" type="button" data-fini="${s.id}">C’est fini<span class="sr-only">, ${nom}</span></button><button class="gestion__geste" type="button" data-arreter="${s.id}">Annuler le chrono</button></div></div>`
      : html`<div class="durees" role="group" aria-label="Temps passé, ${nom}"><p class="durees__titre" aria-hidden="true">Temps passé<span data-chacun ${qui.length < 2 && html`hidden`}>, chacun</span></p>
      ${autour(usuel).map((m) => html`<button class="duree" type="button" data-noter="${s.id}|${m}" ${m === usuel && html`data-usuelle`}>${duree(m)}<span class="sr-only"> de ménage, ${nom}</span></button>`)}</div>`}
    <details class="menage__heures" data-heures="${s.id}" ${ouverts.has(s.id) && html`open`}><summary>Noter les heures précises<span class="sr-only">, ${nom}</span></summary>
      <form class="heures" data-form="heures" data-sejour="${s.id}">
        <div class="champ"><label for="de-${rang}">De</label><input type="time" id="de-${rang}" name="de" required value="${chrono ? heure(chrono.debut) : ''}" aria-describedby="heures-erreur-${rang}" data-manquant="Indiquez l’heure de début."></div>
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
      ${!app.vue.etat.chronos[s.id] && html`<button class="lien-geste" type="button" data-commencer="${s.id}">Je commence maintenant<span class="sr-only">, ${nom}</span></button>`}
      ${!seul() && html`<button class="lien-geste" type="button" data-sans-menage="${s.id}">Pas de ménage<span class="sr-only">, ${nom}</span></button>
      <button class="lien-geste" type="button" data-ecarter="${s.id}">Ce n’était pas un séjour<span class="sr-only">, ${nom}</span></button>`}
    </div></li>`;
}

/** Enregistre et dit ce qui a été noté. `minutes` : le temps de chacun. */
export function noterMenage(cle: string, minutes: number) {
  const s = app.vue.etat.sejours[cle];
  const qui = choisis.get(cle) ?? (app.vue.etat.menages[cle]?.qui.length ? app.vue.etat.menages[cle].qui : quiPour(cle, s.logement));
  if (!qui.length) return annoncer('Dites d’abord qui a fait le ménage.', { erreur: true });
  const noms = enListe(qui.map(app.c.nomDe));
  const actions = [{ ou: 'menages' as const, cle, valeur: { qui, minutes } }, ...(app.vue.etat.chronos[cle] ? [{ ou: 'chronos' as const, cle, valeur: null }] : [])];
  if (agir(actions, `Ménage noté : ${app.c.nom(s.logement)}, ${noms}, ${duree(minutes)}${qui.length > 1 ? ' chacun' : ''}.`)) { choisis.delete(cle); ouverts.delete(cle); correction.cle = null; rendre(); }
}
/** Ménage en cours de correction, dans l'onglet « Ménages ». */
export const correction: { cle: string | null } = { cle: null };

export function brancherMenages() {
  racine.addEventListener('change', (e) => {
    const groupe = (e.target as HTMLElement).closest<HTMLElement>('[data-qui]');
    if (!groupe) return;
    const qui = [...groupe.querySelectorAll<HTMLInputElement>('input:checked')].map((x) => x.value);
    choisis.set(groupe.dataset.qui!, qui);
    const chacun = groupe.parentElement!.querySelector<HTMLElement>('[data-chacun]');
    if (chacun) chacun.hidden = qui.length < 2;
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
  surClic('commencer', (cle) => {
    const [qui] = quiPour(cle, app.vue.etat.sejours[cle].logement);
    if (!qui) return annoncer('Dites d’abord qui fait le ménage.', { erreur: true });
    agir({ ou: 'chronos', cle, valeur: { qui, debut: new Date().toISOString() } }, `C’est parti : ${app.c.nom(app.vue.etat.sejours[cle].logement)}. Vous pouvez fermer la page, le chrono continue.`);
  });
  surClic('arreter', (cle) => agir({ ou: 'chronos', cle, valeur: null }, 'Chrono annulé.'));
  surClic('fini', (cle) => {
    const minutes = Math.max(5, Math.round((Date.now() - Date.parse(app.vue.etat.chronos[cle].debut)) / 300_000) * 5);
    if (minutes <= 600) return noterMenage(cle, minutes);
    // Chrono oublié : on demande l'heure de fin au lieu d'inventer.
    ouverts.add(cle); rendre();
    annoncer('Le chrono tourne depuis plus de dix heures. Indiquez l’heure de fin.', { erreur: true });
  });
  surClic('sans-menage', (cle) => agir({ ou: 'menages', cle, valeur: { aucun: true } }, `Pas de ménage : ${app.c.nom(app.vue.etat.sejours[cle].logement)}.`));
  surClic('ecarter', (cle) => agir({ ou: 'ecartes', cle, valeur: true }, 'Dates retirées des séjours. Vous les retrouverez dans « Ménages ».'));
}
