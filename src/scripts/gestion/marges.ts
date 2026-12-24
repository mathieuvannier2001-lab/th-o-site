// Onglet « Marges » : du facturé au résultat, par logement, par séjour et par heure.
import { duree } from '../../lib/bilan';
import { sommer } from '../../lib/gestion';
import { compter, ecrire } from '../calendrier';
import { html } from '../gabarit';
import { argent, majuscule, nomMois, pourcent } from '../gestion-documents';
import { app, dessiner, enListe, jours, rendre, surClic, vide, zone } from './noyau';
import { vue } from './mois';

export function brancherMarges() {
  dessiner(() => {
  const { c, vue: { base } } = app;
  const courant = c.courant;
  const mois = vue.periode === 'tout' ? c.termines : [vue.periode];
  const quand = vue.periode === 'tout' ? `sur ${c.termines.length} mois` : `en ${nomMois(vue.periode)}`;
  const t = sommer(c, mois);
  const parLogement = base.logements.map((l) => ({ nom: l.nom, ...sommer(c, mois, l.id) }));
  const colonnes = [...parLogement, t];
  zone('marges-tete', html`
    <p class="resultat"><strong data-total="resultat">${argent(t.resultat)}</strong><span>de résultat ${quand}, une fois payés les coûts et les frais communs. Avant votre rémunération et les impôts.</span></p>
    <dl class="reperes">
      <div><dt>Marge des logements</dt><dd>${argent(t.marge)}</dd><dd>${pourcent(t.taux)} du facturé</dd></div>
      <div><dt>Marge par séjour</dt><dd>${argent(t.parSejour)}</dd><dd>${compter(t.sejours, 'séjour')}</dd></div>
      <div><dt>Résultat par heure</dt><dd>${argent(t.parHeure)}</dd><dd>${duree(t.minutes)} de votre temps</dd></div>
    </dl>
    ${vue.periode === courant && html`<p class="gestion__note">Mois en cours : ces chiffres bougent à chaque ménage noté et à chaque montant saisi.</p>`}`);
  const ligne = (nom: string, valeurs: (string | null)[], classe = '') => html`<tr class="${classe}"><th scope="row">${nom}</th>${valeurs.map((v) => html`<td>${v ?? html`<span aria-hidden="true">–</span><span class="sr-only">sans objet</span>`}</td>`)}</tr>`;
  const montants = (lire: (x: (typeof colonnes)[number]) => number) => colonnes.map((x) => argent(lire(x)));
  const seul = (v: string) => [...parLogement.map(() => null), v];
  zone('marges-tableau', html`<table class="table" data-tableau-marges>
    <caption class="sr-only">Marges ${quand}, hors taxes</caption>
    <thead><tr><th scope="col">Hors taxes</th>${parLogement.map((l) => html`<th scope="col">${l.nom}</th>`)}<th scope="col">Ensemble</th></tr></thead>
    <tbody>
      ${ligne('Commission de gestion', montants((x) => x.commission))}
      ${ligne('Ménage et linge', montants((x) => x.menage))}
      ${ligne('Facturé', montants((x) => x.ca), 'table__total')}
      ${t.parType.map(({ type }) => ligne(type, montants((x) => -(x.parType.find((p) => p.type === type)?.ht ?? 0))))}
      ${ligne('Coûts directs', montants((x) => -x.couts), 'table__total')}
      ${ligne('Marge', montants((x) => x.marge), 'table__total')}
      ${ligne('Taux de marge', colonnes.map((x) => pourcent(x.taux)))}
      ${ligne('Marge par séjour', montants((x) => x.parSejour))}
      ${ligne('Marge par nuit', montants((x) => x.parNuit))}
      ${ligne('Frais communs', seul(argent(-t.communs)))}
      ${ligne('Résultat', seul(argent(t.resultat)), 'table__total')}
    </tbody></table>`);
  const [a, b] = [...parLogement].sort((x, y) => y.parSejour - x.parSejour);
  const chez = (nom: string) => (/^[aeiouéèh]/i.test(nom) ? `à l’${nom}` : `au ${nom}`);
  zone('marges-phrase', a.sejours && b?.sejours ? html`<p class="gestion__note">Un séjour ${chez(a.nom)} vous laisse ${argent(a.parSejour)}, contre ${argent(b.parSejour)} ${chez(b.nom)}.</p>` : html``);
  // Résultat mois par mois : une seule mesure, barres à partir de zéro, valeurs écrites.
  const parMois = c.mois.map((m) => ({ m, r: sommer(c, [m]).resultat }));
  const [bas, haut] = [Math.min(0, ...parMois.map((x) => x.r)), Math.max(1, ...parMois.map((x) => x.r))];
  const place = (n: number) => ((n - bas) / (haut - bas)) * 100;
  zone('marges-mois', html`<ul class="barres" role="list">${parMois.map(({ m, r }) => html`<li><button type="button" id="barre-${m}" data-periode="${m}" aria-pressed="${String(vue.periode === m)}">
    <span>${majuscule(ecrire(`${m}-01`, { month: 'long' }))}${m === courant && html`<small> en cours</small>`}</span>
    <span class="barres__piste" aria-hidden="true"><span style="left:${place(Math.min(0, r)).toFixed(2)}%;width:${(place(Math.max(0, r)) - place(Math.min(0, r))).toFixed(2)}%" ${r < 0 && html`data-perte`}></span></span>
    <span>${argent(r)}</span></button></li>`)}</ul>`);
  const fs = c.feuilles(mois);
  const lignes: [string, string, number, number, number][] = vue.periode === 'tout'
    ? fs.map((f) => [`${majuscule(nomMois(f.mois))}`, c.nom(f.logement), f.ca, -f.couts, f.marge])
    : fs.flatMap((f) => [
      ...f.sejours.map((s): [string, string, number, number, number] => [`Du ${jours(s.arrivee)} au ${jours(s.depart)}`, `${c.nom(f.logement)}, ${s.fait ? (s.fait.aucun ? 'pas de ménage' : `ménage par ${enListe(s.fait.qui.map(c.nomDe))}`) : 'ménage à confirmer'}`, s.commission + s.menage, -s.cout, s.marge]),
      ...f.autres.map((x): [string, string, number, number, number] => [x.libelle, c.nom(f.logement), x.ca, -x.cout, x.marge]),
    ]);
  zone('marges-detail', lignes.length ? html`<table class="table" data-detail-marges><caption class="sr-only">Détail de la marge ${quand}</caption>
    <thead><tr><th scope="col">${vue.periode === 'tout' ? 'Mois' : 'Séjour'}</th><th scope="col">Facturé</th><th scope="col">Coûts</th><th scope="col">Marge</th></tr></thead>
    <tbody>${lignes.map(([nom, ou, ...n]) => html`<tr><th scope="row">${nom}<small>${ou}</small></th>${n.map((v) => html`<td>${argent(v)}</td>`)}</tr>`)}</tbody></table>` : vide('Rien à détailler pour l’instant.'));
  const pieces = [...mois.flatMap(c.communsDe), ...fs.flatMap((f) => f.pieces)];
  zone('marges-pieces', html`<table class="table"><caption class="sr-only">Dépenses prises en compte ${quand}</caption>
    <thead><tr><th scope="col">Dépense</th><th scope="col">Payé TTC</th><th scope="col">Retenu HT</th></tr></thead>
    <tbody>${pieces.map((p) => html`<tr><th scope="row">${p.libelle}<small>${p.logement ? c.nom(p.logement) : 'Frais communs'}, ${jours(p.date, true)}</small></th><td>${argent(p.ttc)}</td><td>${p.refacturee ? 'refacturé' : argent(p.ht)}</td></tr>`)}</tbody></table>`);
  });
  surClic('periode', (m) => { vue.periode = m; rendre(); });
}
