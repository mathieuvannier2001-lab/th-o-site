// Onglet « Ménages » : les heures de chacun, la liste du mois à corriger, et le planning à envoyer.
import { duree } from '../../lib/bilan';
import { ajouter } from '../../lib/calendrier';
import { cleMois, sejoursRetenus } from '../../lib/gestion';
import { compter } from '../calendrier';
import { html } from '../gabarit';
import { argent, leJour, majuscule, nomMois } from '../gestion-documents';
import { corriger, correction, oublierSaisie, prixChoisis, quiEtPrix, quiHors, saisieMenage, suitePrix } from './menages';
import { vue } from './mois';
import { agir, annoncer, app, copier, dessiner, enListe, formulaire, id, jours, rendre, surClic, vide, zone } from './noyau';

/** Texte à envoyer : les ménages des quatorze prochains jours, un par ligne. */
export function planning(): string {
  const { c, vue: { aujourdhui, base } } = app;
  const fin = ajouter(aujourdhui, 14);
  const lignes = sejoursRetenus(c.etat).filter((s) => s.depart >= aujourdhui && s.depart <= fin && !c.etat.menages[s.id]).sort((a, b) => (a.depart < b.depart ? -1 : 1)).map((s) => {
    const l = base.logements.find((x) => x.id === s.logement)!;
    const arrivee = c.arriveeApres(s);
    return `${majuscule(leJour(s.depart, { weekday: 'long', day: 'numeric', month: 'long' }))} : ${l.nom}, départ à ${l.depart}${arrivee === s.depart ? `, arrivée le jour même à ${l.arrivee}` : arrivee ? `, prochaine arrivée le ${jours(arrivee, true)}` : ''}`;
  });
  return lignes.length ? `Ménages du ${jours(aujourdhui, true)} au ${jours(fin, true)}\n\n${lignes.join('\n')}` : '';
}

/** Ménages notés d'un ou plusieurs mois, le plus récent d'abord. */
export const menagesFaits = (ms: string[]) => app.c.feuilles(ms).flatMap((f) => [
  ...f.sejours.filter((s) => s.fait).map((s) => ({ cle: s.id, logement: f.logement, date: s.depart, fait: s.fait!, titre: app.c.nom(f.logement), detail: `départ du ${jours(s.depart, true)}`, sejour: s, fige: f.valide })),
  ...f.hors.map((h) => ({ cle: h.id, logement: f.logement, date: h.date, fait: h, titre: `${app.c.nom(f.logement)}, ${h.libelle.toLowerCase()}`, detail: `${jours(h.date, true)}${h.facture ? '' : ', non facturé'}`, sejour: null, fige: f.valide || app.vue.role === 'menage' })),
]).sort((a, b) => (a.date < b.date ? 1 : -1));

/** Ce que ce ménage coûte, personne payée par personne payée. Rien pour un associé, ni chez la personne au ménage. */
const coutDit = (m: ReturnType<typeof menagesFaits>[number]) => {
  if (app.vue.role !== 'equipe') return null;
  const prix = app.c.prixDe(m.fait, m.logement, m.date.slice(0, 7));
  return prix.length > 0 && html`<span class="menage__cout">${prix.map((p) => {
    const propre = m.fait.prix?.[p.qui];
    return `${prix.length > 1 ? `${app.c.nomDe(p.qui)} : ` : ''}${p.ttc === null ? 'prix à régler' : argent(p.ttc)}${propre ? `, prix de ce ménage${propre.mode === 'heure' ? ` à ${argent(propre.montant)} de l’heure` : ''}` : ''}`;
  }).join(' ; ')}</span>`;
};

/** Une ligne à corriger ou à retirer ; en correction, elle redevient la carte des temps. */
export const ligneFait = (m: ReturnType<typeof menagesFaits>[number], i: number) => html`<li class="${m.cle === correction.cle ? 'menage' : 'ligne'}" data-sejour="${m.cle}">
  <p><strong>${m.titre}</strong><span>${m.fait.aucun ? 'Pas de ménage' : `${duree(m.fait.minutes)}${m.fait.qui.length > 1 ? ' chacun' : ''}, ${enListe(m.fait.qui.map(app.c.nomDe))}`}, ${m.detail}</span>${coutDit(m)}</p>
  ${m.cle === correction.cle && m.sejour ? html`${saisieMenage(m.sejour, `c${i}`, m.fait)}<div class="gestion__gestes">${!m.fait.aucun && html`<button class="bouton bouton--clair" type="button" data-enregistrer-correction="${m.cle}">Enregistrer<span class="sr-only"> la correction, ${m.titre}</span></button>`}<button class="gestion__geste" type="button" data-corriger="">Ne rien changer</button></div>`
    : !m.fige && html`<div class="gestion__gestes">${m.sejour && html`<button class="gestion__geste" type="button" id="corriger-${m.cle}" data-corriger="${m.cle}">Corriger<span class="sr-only"> ${m.titre}, ${m.detail}</span></button>`}
      <button class="gestion__geste" type="button" data-retirer-menage="${m.sejour ? 'menages' : 'hors'} ${m.cle}">Supprimer<span class="sr-only"> le ménage, ${m.titre}, ${m.detail}</span></button></div>`}</li>`;
export function brancherCorrections() {
  surClic('corriger', (cle, b) => { corriger(cle || null); rendre(); (cle ? document.querySelector<HTMLElement>(`[data-sejour="${CSS.escape(cle)}"] input, [data-sejour="${CSS.escape(cle)}"] .duree`) : b)?.focus(); });
  surClic('retirer-menage', (v) => { const [ou, cle] = v.split(' '); agir({ ou: ou as 'menages' | 'hors', cle, valeur: null }, 'Ménage supprimé.'); });
}

export function brancherJournal() {
  dessiner(() => {
    const { c, vue: { etat } } = app;
    const heures = c.heures([vue.heures]);
    const total = heures.reduce((n, h) => n + h.minutes, 0);
    zone('heures', heures.length ? html`<table class="table" data-heures-mois><caption class="sr-only">Heures de ménage, ${nomMois(vue.heures)}</caption>
      <thead><tr><th scope="col">Personne</th><th scope="col">Ménages</th><th scope="col">Heures</th><th scope="col">À payer</th></tr></thead>
      <tbody>${heures.map((h) => html`<tr><th scope="row">${h.nom}</th><td>${h.menages}</td><td>${duree(h.minutes)}</td><td>${h.du === null ? html`<span aria-hidden="true">–</span><span class="sr-only">associé</span>` : h.sansPrix === h.menages ? 'prix à régler' : html`${argent(h.du)}${h.sansPrix > 0 && html`<span class="table__note">${compter(h.sansPrix, 'ménage')} sans prix</span>`}`}</td></tr>`)}</tbody>
      ${heures.length > 1 && html`<tfoot><tr class="table__total"><th scope="row">Ensemble</th><td><span aria-hidden="true">–</span><span class="sr-only">sans objet</span></td><td>${duree(total)}</td><td>${argent(heures.reduce((n, h) => n + (h.du ?? 0), 0))}</td></tr></tfoot>`}</table>` : vide(`Aucun ménage noté en ${nomMois(vue.heures)}.`));

    const fermes = c.feuilles([vue.heures]).filter((f) => f.valide);
    const faits = menagesFaits([vue.heures]);
    zone('menages-mois', faits.length ? html`<ul class="lignes" role="list" data-menages-mois>${faits.map(ligneFait)}</ul>${fermes.length > 0 && html`<p class="gestion__note">${enListe(fermes.map((f) => c.nom(f.logement)))} : ce mois est validé. Pour corriger ou supprimer un ménage, rouvrez-le.</p><div class="gestion__gestes">${fermes.map((f) => html`<button class="gestion__geste" type="button" data-rouvrir-mois="${cleMois(f.logement, f.mois)}">Rouvrir ${nomMois(f.mois)}, ${c.nom(f.logement)}</button>`)}</div>`}` : vide('Les ménages notés dans « À faire » s’ajoutent ici.'));
    const ecartes = Object.keys(etat.ecartes).filter((k) => etat.sejours[k]).map((k) => ({ k, ...etat.sejours[k] }));
    zone('ecartes', ecartes.length ? html`<div class="bloc"><h3>Dates retirées des séjours</h3><ul class="lignes lignes--serrees" role="list">${ecartes.map((s) => html`<li class="ligne"><p><strong>${c.nom(s.logement)}</strong><span>Du ${jours(s.arrivee)} au ${jours(s.depart)}, ${s.plateforme}</span></p><button class="gestion__geste" type="button" data-remettre="${s.k}">C’était bien un séjour</button></li>`)}</ul></div>` : html``);

    const texte = planning();
    zone('planning', texte ? html`<p class="planning" data-planning>${texte.split('\n').filter(Boolean).map((l, i) => (i ? html`<span>${l}</span>` : html`<strong>${l}</strong>`))}</p>
      <div class="gestion__gestes"><a class="bouton bouton--clair" href="https://wa.me/?text=${encodeURIComponent(texte)}" target="_blank" rel="noopener">Envoyer sur WhatsApp</a><button class="gestion__geste" type="button" data-copier-planning>Copier</button></div>` : vide('Aucun ménage prévu dans les quatorze prochains jours.'));
    zone('agenda', boutonsAgenda());
    // Les personnes changent rarement : on ne redessine que si la liste ou un prix a bougé, pour garder ce qui est en cours.
    const hors = document.querySelector<HTMLElement>('[data-zone="hors-qui"]');
    const cles = Object.entries(etat.equipe).map(([k, p]) => `${k}${p.nom}${p.role}${p.parti ?? ''}${JSON.stringify(p.taux)}`).join() + JSON.stringify(Object.values(etat.logements).map((l) => l.tarifs));
    if (hors && hors.dataset.cles !== cles) { zone('hors-qui', quiEtPrix('qui', { cle: 'hors', logement: hors.closest('form')!.querySelector<HTMLSelectElement>('[name=logement]')!.value || app.vue.base.logements[0].id, mois: c.courant }, quiHors())); hors.dataset.cles = cles; }
  });
  brancherCorrections();
  surClic('rouvrir-mois', (cle) => agir({ ou: 'valides', cle, valeur: null }, `${majuscule(nomMois(cle.split('|')[1]))} est rouvert : vous pouvez corriger.`));
  surClic('remettre', (cle) => agir({ ou: 'ecartes', cle, valeur: null }, 'Séjour remis.'));
  surClic('copier-planning', () => void copier(planning(), 'Planning'));
  formulaire('hors', ({ v, tous, form }) => {
    if (!tous('qui').length) return annoncer('Dites d’abord qui a fait le ménage.', { erreur: true });
    const minutes = Number(v('duree'));
    const prix = prixChoisis('hors', tous('qui'));
    if (prix === false) return;
    if (!agir({ ou: 'hors', cle: id(), valeur: { logement: v('logement'), date: v('date'), libelle: v('libelle'), facture: v('facture') === 'oui', qui: tous('qui'), minutes, ...(prix && { prix }) } }, `Ménage noté : ${app.c.nom(v('logement'))}, ${enListe(tous('qui').map(app.c.nomDe))}, ${duree(minutes)}${tous('qui').length > 1 ? ' chacun' : ''}${suitePrix(prix)}.`)) return;
    oublierSaisie('hors');
    delete document.querySelector<HTMLElement>('[data-zone="hors-qui"]')!.dataset.cles;
    vue.heures = v('date').slice(0, 7);
    form.reset(); form.querySelector<HTMLInputElement>('[type=date]')!.value = app.vue.aujourdhui; rendre();
  });
}

/** Les ménages dans l'agenda du téléphone, tenus à jour tout seuls. */
export function boutonsAgenda() {
  if (app.source.exemple || !app.vue.agenda) return html`<p class="gestion__vide">Dans le vrai espace, un bouton ajoute les ménages à l’agenda du téléphone, tenu à jour tout seul.</p>`;
  const adresse = `${location.host}/api/espace/agenda/${app.vue.agenda}.ics`;
  return html`<p class="gestion__vide">Les ménages s’ajoutent à l’agenda de votre téléphone et se mettent à jour tout seuls. Cette adresse est personnelle : ne la partagez pas.</p>
    <div class="gestion__gestes"><a class="bouton bouton--clair" href="webcal://${adresse}">Ajouter à l’agenda de l’iPhone</a><button class="gestion__geste" type="button" data-copier-agenda="${location.protocol}//${adresse}">Copier l’adresse, pour Google Agenda</button></div>`;
}
export const brancherAgenda = () => surClic('copier-agenda', (adresse) => void copier(adresse, 'Lien de l’agenda'));
