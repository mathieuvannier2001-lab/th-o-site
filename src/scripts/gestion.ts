// Espace de gestion de Théo et Kevin (exemple, maquette privée) : on note les ménages, le temps, les dépenses et les montants
// versés ; marges, documents et fichiers comptables en découlent. Tout reste dans cet onglet, rien n'est envoyé.
import { duree } from '../lib/bilan';
import { jourParis } from '../lib/calendrier';
import { cleMois, EQUIPE, etatInitial, moisVoisin, monterComptes, sommer, type Accord, type Base, type Comptes, type Etat, type Qui } from '../lib/gestion';
import { dossierDuMois, ecritures, fichier } from '../lib/gestion-exports';
import { zipper } from '../lib/zip';
import { compter, ecrire } from './calendrier';
import { html, poser, type Morceau } from './gabarit';
import { argent, facture, leJour, majuscule, nomMois, pourcent, recapitulatif, releve, synthese, type Document, type Societe } from './gestion-documents';

type Acces = { id: string; nom: string; email: string; logement: string; etat: string };
type Memoire = { jour: string; etat: Etat; acces: Acces[]; accords: Accord[]; depots: { id: string; nom: string; logement: string }[] };

const racine = document.querySelector<HTMLElement>('[data-gestion]')!;
const $ = <T extends HTMLElement>(s: string) => racine.querySelector<T>(s)!;
const $$ = <T extends HTMLElement>(s: string) => [...racine.querySelectorAll<T>(s)];
const { base, societe } = JSON.parse($('[data-base]').textContent!) as { base: Base; societe: Societe };
const aujourdhui = jourParis(new Date());
const CLE = 'ss-gestion';

const depart = (): Memoire => ({
  jour: aujourdhui, etat: etatInitial(base, aujourdhui), accords: base.accords, depots: [],
  acces: base.logements.map((l) => ({ id: l.id, nom: l.proprietaire.nom, email: l.proprietaire.email, logement: l.nom, etat: l.proprietaire.acces })),
});
const lire = (): Memoire => {
  try { const m = JSON.parse(sessionStorage.getItem(CLE) ?? 'null') as Memoire | null; return m?.jour === aujourdhui ? m : depart(); } catch { return depart(); }
};
let memoire = lire();
let c: Comptes = monterComptes(base, memoire.etat, aujourdhui);
const courant = c.mois[6];
const vue = { logement: c.aValider()[0]?.logement ?? base.logements[0].id, mois: c.mois[5], periode: c.mois[5] };

// Annonce en bas de l'écran, avec de quoi revenir en arrière.
const annonce = $('[data-annonce]');
let avant = '';
const annoncer = (texte: string, annulable = true) => {
  annonce.hidden = false;
  annonce.querySelector('p')!.textContent = texte;
  annonce.querySelector<HTMLElement>('[data-annuler]')!.hidden = !annulable;
};
const changer = (faire: (m: Memoire) => void, message: string) => {
  avant = JSON.stringify(memoire);
  faire(memoire);
  garder();
  annoncer(message);
};
const garder = () => {
  try { sessionStorage.setItem(CLE, JSON.stringify(memoire)); } catch { /* navigation privée : l'exemple vit sur la page */ }
  c = monterComptes(base, memoire.etat, aujourdhui);
  rendre();
};
annonce.querySelector('[data-annuler]')!.addEventListener('click', () => { memoire = JSON.parse(avant); garder(); annoncer('C’est annulé.', false); });
annonce.querySelector('[data-fermer-annonce]')!.addEventListener('click', () => (annonce.hidden = true));

const id = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const jours = (d: string, long = false) => leJour(d, { day: 'numeric', month: long ? 'long' : 'short' });
const zone = (nom: string, contenu: Morceau) => poser($(`[data-zone="${nom}"]`), contenu);
const vide = (texte: string) => html`<p class="gestion__vide">${texte}</p>`;
const options = (valeurs: [string, string][], choisie: string) => valeurs.map(([v, t]) => html`<option value="${v}" ${v === choisie && html`selected`}>${t}</option>`);
const durees = (choisie: number) => options(Array.from({ length: 16 }, (_, i) => (i + 1) * 15).map((m) => [String(m), duree(m)]), String(choisie));
const logementDe = (l: string) => base.logements.find((x) => x.id === l)!;
/** « 90 € » dans le texte saisi, en centimes ; null si ce n'est pas un montant. */
const lireMontant = (t: string) => {
  const n = t.replace(/[\s\u00a0\u202f€]/g, '').replace(',', '.');
  return /^\d{1,6}(\.\d{1,2})?$/.test(n) ? Math.round(Number(n) * 100) : null;
};
const enSaisie = (n: number | null) => (n === null ? '' : (n / 100).toFixed(2).replace('.', ','));

function rendreAFaire() {
  const [attente, valider, notes] = [c.aConfirmer(), c.aValider(), memoire.etat];
  $('[data-compte]').textContent = attente.length + valider.length ? String(attente.length + valider.length) : '';
  zone('confirmer', attente.length ? html`<ul class="lignes" role="list" data-confirmer>${attente.map((s, i) => html`
    <li class="menage" data-sejour="${s.id}">
      <p><strong>${c.nom(s.logement)}</strong><span>Départ du ${leJour(s.depart, { weekday: 'long', day: 'numeric', month: 'long' })}, ${compter(s.nuits, 'nuit')}, ${s.plateforme}</span></p>
      <div class="champ"><label for="qui-${i}">Fait par</label><select id="qui-${i}">${options(EQUIPE.map((q) => [q, q]), 'Prestataire')}</select></div>
      <div class="champ"><label for="duree-${i}">Durée</label><select id="duree-${i}">${durees(logementDe(s.logement).dureeMenage)}</select></div>
      <button class="bouton" type="button" data-menage="${s.id}">Ménage fait<span class="sr-only">, ${c.nom(s.logement)}</span></button>
    </li>`)}</ul>` : vide('Tout est noté. Le prochain départ apparaîtra ici tout seul.'));
  zone('valider', valider.length ? html`<ul class="lignes" role="list">${valider.map((f) => html`
    <li class="ligne"><p><strong>${c.nom(f.logement)}, ${nomMois(f.mois)}</strong><span>${compter(f.sejours.length, 'séjour')}, ${argent(f.revenus)} versés par les plateformes</span></p>
      <button class="bouton bouton--clair" type="button" data-relire="${cleMois(f.logement, f.mois)}">Relire et valider<span class="sr-only"> ${c.nom(f.logement)}, ${nomMois(f.mois)}</span></button></li>`)}</ul>` : vide('Tous les mois terminés sont validés.'));
  const venues = c.prochains(10);
  zone('prochains', venues.length ? html`<ul class="lignes lignes--serrees" role="list">${venues.map((e) => html`
    <li class="venue"><span>${majuscule(leJour(e.jour, { weekday: 'short', day: 'numeric', month: 'short' }))}</span><span><strong>${e.sens}</strong>, ${c.nom(e.sejour.logement)}</span><span>${e.sens === 'Arrivée' ? `${compter(e.sejour.nuits, 'nuit')}, ${e.sejour.plateforme}` : 'Ménage et linge à prévoir'}</span></li>`)}</ul>` : vide('Aucune arrivée ni départ dans les dix prochains jours.'));
  zone('notes', notes.depenses.length + notes.temps.length ? html`<h3>Notés aujourd’hui</h3><ul class="lignes lignes--serrees" role="list" data-notes>
    ${notes.depenses.map((d) => html`<li class="ligne"><p><strong>${d.libelle}, ${argent(d.ttc)}</strong><span>${c.nom(d.logement)}, ${jours(d.date, true)}, ${d.refacturee ? 'refacturé au même prix' : 'à notre charge'}${d.ticket ? `, ticket ${d.ticket}` : ', sans ticket'}</span></p>
      <button class="gestion__geste" type="button" data-retirer="depenses|${d.id}">Retirer<span class="sr-only"> ${d.libelle}</span></button></li>`)}
    ${notes.temps.map((t) => html`<li class="ligne"><p><strong>${t.quoi === 'accueil' ? 'Accueil et messages' : 'Entretien'}, ${duree(t.minutes)}</strong><span>${c.nom(t.logement)}, ${t.qui}</span></p>
      <button class="gestion__geste" type="button" data-retirer="temps|${t.id}">Retirer<span class="sr-only"> ${duree(t.minutes)}</span></button></li>`)}</ul>` : html``);
}

function rendreMois() {
  const f = c.feuille(vue.logement, vue.mois);
  const nom = logementDe(vue.logement).proprietaire.nom;
  const moisCourt = ecrire(`${f.mois}-01`, { month: 'long' });
  zone('sejours', f.sejours.length ? html`<ul class="lignes" role="list">${f.sejours.map((s, i) => {
    const phrase = `du ${jours(s.arrivee, true)} au ${jours(s.depart, true)}`;
    return html`<li class="sejour"><p><strong>Du ${jours(s.arrivee)} au ${jours(s.depart)}</strong><span>${compter(s.nuits, 'nuit')}, ${s.plateforme}${s.qui ? '' : ', ménage à confirmer'}</span></p>
      <div class="champ"><div class="champ__saisie"><input id="montant-${i}" type="text" inputmode="decimal" autocomplete="off" value="${enSaisie(s.montant)}" placeholder="0,00" data-montant="${s.id}" ${f.valide && html`readonly`}
        aria-label="Versé pour le séjour ${phrase}, ${s.plateforme}" aria-describedby="montant-erreur-${i}"><span class="champ__suffixe" aria-hidden="true">€</span></div>
        <p class="champ__erreur" id="montant-erreur-${i}" hidden>Écrivez un montant, par exemple 245,50.</p></div></li>`;
  })}</ul>` : vide(`Aucun séjour terminé en ${moisCourt} pour l’instant.`));
  const de = (p: string) => f.sejours.filter((s) => s.plateforme === p).reduce((n, s) => n + (s.montant ?? 0), 0);
  const manque = [f.sejours.filter((s) => s.montant === null).length, f.sejours.filter((s) => !s.qui).length];
  zone('releve', html`
    <dl class="compte">
      <div><dt>Versé par Airbnb</dt><dd>${argent(de('Airbnb'))}</dd></div>
      <div><dt>Versé par Booking.com</dt><dd>${argent(de('Booking.com'))}</dd></div>
      <div class="compte__total"><dt>Revenus</dt><dd data-releve="revenus">${argent(f.revenus)}</dd></div>
      <div><dt>Commission, ${Math.round(logementDe(f.logement).tarifs.commission * 100)} %</dt><dd>${argent(-f.facture.commission.ttc)}</dd></div>
      <div><dt>Ménage et linge, ${f.menages} fois</dt><dd>${argent(-f.facture.menage.ttc)}</dd></div>
      <div><dt>Achats avancés</dt><dd>${argent(-f.facture.avances)}</dd></div>
      <div class="compte__total"><dt>Il lui reste</dt><dd data-releve="reste">${argent(f.revenus - f.facture.ttc)}</dd></div>
      <div><dt>Nuits réservées</dt><dd>${f.nuits}</dd></div>
      <div><dt>Temps passé</dt><dd>${duree(f.minutes.menage + f.minutes.accueil + f.minutes.entretien)}</dd></div>
    </dl>
    ${f.enCours ? html`<p class="gestion__note">Le mois n’est pas terminé : il se validera à partir du 1er ${ecrire(`${moisVoisin(f.mois, 1)}-01`, { month: 'long' })}.</p>`
      : f.valide ? html`<p class="gestion__note gestion__note--fait">${nom} voit ce mois dans son espace.</p><button class="bouton bouton--clair" type="button" id="bouton-mois" data-rouvrir>Rouvrir ${moisCourt} pour corriger</button>`
        : f.complet ? html`<p class="gestion__note">${nom} ne voit pas encore ce mois.</p><button class="bouton" type="button" id="bouton-mois" data-valider>Valider ${moisCourt}</button>`
          : html`<p class="gestion__note">Avant de valider, il manque ${[manque[0] && compter(manque[0], 'montant'), manque[1] && compter(manque[1], 'ménage')].filter(Boolean).join(' et ')}.</p>`}`);
}

function rendreMarges() {
  const mois = vue.periode === 'tout' ? c.mois.slice(0, 6) : [vue.periode];
  const quand = vue.periode === 'tout' ? 'sur six mois' : `en ${nomMois(vue.periode)}`;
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
      ...f.sejours.map((s): [string, string, number, number, number] => [`Du ${jours(s.arrivee)} au ${jours(s.depart)}`, `${c.nom(f.logement)}, ${s.qui ? `ménage ${s.qui === 'Prestataire' ? 'par le prestataire' : `par ${s.qui}`}` : 'ménage à confirmer'}`, s.commission + s.menage, -s.cout, s.marge]),
      ...f.autres.map((x): [string, string, number, number, number] => [x.libelle, c.nom(f.logement), x.ca, -x.cout, x.marge]),
    ]);
  zone('marges-detail', lignes.length ? html`<table class="table" data-detail-marges><caption class="sr-only">Détail de la marge ${quand}</caption>
    <thead><tr><th scope="col">${vue.periode === 'tout' ? 'Mois' : 'Séjour'}</th><th scope="col">Facturé</th><th scope="col">Coûts</th><th scope="col">Marge</th></tr></thead>
    <tbody>${lignes.map(([nom, ou, ...n]) => html`<tr><th scope="row">${nom}<small>${ou}</small></th>${n.map((v) => html`<td>${argent(v)}</td>`)}</tr>`)}</tbody></table>` : vide('Rien à détailler pour l’instant.'));
  const pieces = [...mois.flatMap(c.communsDe), ...fs.flatMap((f) => f.pieces)];
  zone('marges-pieces', html`<table class="table"><caption class="sr-only">Dépenses prises en compte ${quand}</caption>
    <thead><tr><th scope="col">Dépense</th><th scope="col">Payé TTC</th><th scope="col">Retenu HT</th></tr></thead>
    <tbody>${pieces.map((p) => html`<tr><th scope="row">${p.libelle}<small>${p.logement ? c.nom(p.logement) : 'Frais communs'}, ${jours(p.date, true)}</small></th><td>${argent(p.ttc)}</td><td>${p.refacturee ? 'refacturé' : argent(p.ht)}</td></tr>`)}</tbody></table>`);
}

function rendreCompta() {
  const t = sommer(c, [vue.mois]);
  const e = ecritures(c, vue.mois);
  const [debit, credit] = [e.reduce((n, l) => n + l.Debit, 0), e.reduce((n, l) => n + l.Credit, 0)];
  const reste = c.feuilles([vue.mois]).filter((f) => !f.valide);
  zone('controle', html`<dl class="compte" data-controle>
    <div><dt>Facturé aux propriétaires, TTC</dt><dd>${argent(t.facture)}</dd></div>
    ${c.etat.tva ? html`<div><dt>TVA facturée</dt><dd>${argent(t.tvaCollectee)}</dd></div><div><dt>TVA récupérée sur les achats</dt><dd>${argent(-t.tvaDeductible)}</dd></div><div class="compte__total"><dt>TVA à reverser</dt><dd>${argent(t.tvaDue)}</dd></div>` : html`<div><dt>Pas de TVA à reverser</dt><dd>franchise en base</dd></div>`}
    <div><dt>Écritures, total des débits</dt><dd data-total="debit">${argent(debit)}</dd></div>
    <div><dt>Écritures, total des crédits</dt><dd data-total="credit">${argent(credit)}</dd></div>
  </dl>
  ${vue.mois === courant ? html`<p class="gestion__note">Mois en cours : les documents porteront la mention « Provisoire ».</p>` : reste.length > 0 && html`<p class="gestion__note">${reste.map((f) => c.nom(f.logement)).join(' et ')} : ce mois reste à valider, les chiffres peuvent encore bouger.</p>`}`);
}

function rendreProprietaires() {
  zone('acces', memoire.acces.length ? html`<ul class="lignes" role="list" data-acces>${memoire.acces.map((a) => html`
    <li class="ligne"><p><strong>${a.nom}, ${a.logement}</strong><span>${a.email}</span><span>${a.etat}</span></p>
      <div class="gestion__gestes"><button class="gestion__geste" type="button" data-renvoyer="${a.id}">Renvoyer le lien<span class="sr-only"> à ${a.nom}, ${a.logement}</span></button>
      <button class="gestion__geste" type="button" data-couper="${a.id}">Retirer l’accès<span class="sr-only"> de ${a.nom}, ${a.logement}</span></button></div></li>`)}</ul>` : vide('Aucun propriétaire n’a d’accès pour l’instant. Invitez le premier ci-dessous.'));
  zone('accords', memoire.accords.length ? html`<ul class="lignes lignes--serrees" role="list" data-accords>${memoire.accords.map((a) => html`<li class="ligne"><p><strong>${a.objet}, ${argent(a.montant)}</strong><span>${c.nom(a.logement)}, en attente de ${logementDe(a.logement).proprietaire.nom}</span></p>
    <button class="gestion__geste" type="button" data-retirer-accord="${a.id}">Retirer<span class="sr-only"> ${a.objet}</span></button></li>`)}</ul>` : vide('Aucune demande en attente.'));
  zone('depots', memoire.depots.length ? html`<ul class="lignes lignes--serrees" role="list">${memoire.depots.map((d) => html`<li class="ligne"><p><strong>${d.nom}</strong><span>${c.nom(d.logement)}</span></p>
    <button class="gestion__geste" type="button" data-retirer="depots|${d.id}">Retirer<span class="sr-only"> ${d.nom}</span></button></li>`)}</ul>` : html``);
}

function rendre() {
  const actif = document.activeElement?.id;
  $$<HTMLSelectElement>('[data-choix]').forEach((s) => (s.value = vue[s.dataset.choix as keyof typeof vue]));
  $$<HTMLInputElement>('[name=tva]').forEach((r) => (r.checked = (r.value === 'oui') === memoire.etat.tva));
  rendreAFaire(); rendreMois(); rendreMarges(); rendreCompta(); rendreProprietaires();
  if (actif && document.activeElement?.id !== actif) document.getElementById(actif)?.focus({ preventScroll: true });
}

// Listes de choix qui dépendent du jour.
$$<HTMLSelectElement>('[data-choix="logement"], [data-logements]').forEach((s) => poser(s, html`${options(base.logements.map((l) => [l.id, l.nom]), '')}`));
const listeMois: [string, string][] = [...c.mois].reverse().map((m) => [m, `${majuscule(nomMois(m))}${m === courant ? ', en cours' : ''}`]);
$$('[data-choix="mois"]').forEach((s) => poser(s, html`${options(listeMois, '')}`));
$$('[data-choix="periode"]').forEach((s) => poser(s, html`${options([...listeMois, ['tout', 'Les six derniers mois']], '')}`));
$$('[data-durees]').forEach((s) => poser(s, html`${durees(30)}`));
$$<HTMLInputElement>('input[type=date]').forEach((d) => { d.max = aujourdhui; d.min = `${c.mois[5]}-01`; d.value = aujourdhui; });
$$<HTMLSelectElement>('[data-choix]').forEach((s) => s.addEventListener('change', () => { vue[s.dataset.choix as keyof typeof vue] = s.value; rendre(); }));
$$<HTMLInputElement>('[name=tva]').forEach((r) => r.addEventListener('change', () => changer((m) => (m.etat.tva = r.value === 'oui'), r.value === 'oui' ? 'TVA à 20\u00a0% appliquée partout\u00a0: marges, factures et écritures.' : 'Pas de TVA\u00a0: marges, factures et écritures sont à jour.')));

// Onglets : flèches du clavier, et adresse à partager (#marges).
const onglets = $$<HTMLButtonElement>('[role=tab]');
const montrer = (nom: string, focus = false) => {
  const choisi = onglets.find((o) => o.dataset.onglet === nom) ?? onglets[0];
  for (const o of onglets) {
    const oui = o === choisi;
    o.setAttribute('aria-selected', String(oui)); o.tabIndex = oui ? 0 : -1;
    document.getElementById(o.getAttribute('aria-controls')!)!.hidden = !oui;
  }
  if (focus) choisi.focus();
  choisi.scrollIntoView({ block: 'nearest', inline: 'nearest' });
};
const aller = (nom: string, focus = false) => { montrer(nom, focus); history.replaceState(history.state, '', `#${nom}`); };
onglets.forEach((o, i) => {
  o.addEventListener('click', () => aller(o.dataset.onglet!));
  o.addEventListener('keydown', (e) => {
    const vers = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: onglets.length - 1 }[e.key];
    if (vers === undefined) return;
    e.preventDefault();
    aller(onglets[(vers + onglets.length) % onglets.length].dataset.onglet!, true);
  });
});
// Sur téléphone, la rangée d'onglets déborde : un fondu au bord montre qu'elle continue.
const rangee = $('[role=tablist]');
const fondre = () => rangee.toggleAttribute('data-suite', rangee.scrollWidth - rangee.clientWidth - rangee.scrollLeft > 4);
rangee.addEventListener('scroll', fondre, { passive: true });
new ResizeObserver(fondre).observe(rangee);
addEventListener('hashchange', () => montrer(location.hash.slice(1)));

// Montants versés, séjour par séjour. Le rendu attend que le focus soit passé au champ suivant.
racine.addEventListener('change', (e) => {
  const champ = (e.target as HTMLElement).closest<HTMLInputElement>('[data-montant]');
  if (!champ) return;
  const n = lireMontant(champ.value);
  const erreur = champ.value.trim() !== '' && n === null;
  champ.setAttribute('aria-invalid', String(erreur));
  document.getElementById(champ.getAttribute('aria-describedby')!)!.hidden = !erreur;
  if (erreur) return;
  if (n === null) delete memoire.etat.montants[champ.dataset.montant!];
  else memoire.etat.montants[champ.dataset.montant!] = n;
  setTimeout(garder);
});

// Formulaires : une erreur s'affiche sous son champ, et le premier champ à corriger prend le focus.
const formulaire = (nom: string, noter: (v: (champ: string) => string, form: HTMLFormElement, erreur: (champ: string, texte: string) => void) => void) => {
  const form = $<HTMLFormElement>(`[data-form="${nom}"]`);
  form.noValidate = true;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let premier: HTMLElement | null = null;
    for (const p of form.querySelectorAll<HTMLElement>('.champ__erreur')) p.hidden = true;
    for (const x of form.querySelectorAll('[aria-invalid]')) x.removeAttribute('aria-invalid');
    const erreur = (champ: string, texte: string) => {
      const x = form.elements.namedItem(champ) as HTMLInputElement;
      const p = document.getElementById(`${x.id}-erreur`)!;
      x.setAttribute('aria-invalid', 'true'); p.textContent = texte; p.hidden = false; premier ??= x;
    };
    const v = (champ: string) => String(new FormData(form).get(champ) ?? '').trim();
    for (const x of form.querySelectorAll<HTMLInputElement>('[required]')) if (!x.value.trim()) erreur(x.name, x.dataset.manquant!);
    if (!premier) noter(v, form, erreur);
    premier = premier as HTMLElement | null;
    premier?.focus();
  });
};
const nomDuFichier = (form: HTMLFormElement) => form.querySelector<HTMLInputElement>('input[type=file]')?.files?.[0]?.name;
const MONTANT_FAUX = 'Écrivez un montant, par exemple 12,90.';
formulaire('depense', (v, form, erreur) => {
  const ttc = lireMontant(v('montant'));
  if (!ttc) return erreur('montant', MONTANT_FAUX);
  const date = v('date');
  if (date > aujourdhui || date < `${c.mois[5]}-01`) return erreur('date', `Choisissez une date entre le 1er ${ecrire(`${c.mois[5]}-01`, { month: 'long' })} et aujourd’hui.`);
  if (memoire.etat.valides.includes(cleMois(v('logement'), date.slice(0, 7)))) return erreur('date', 'Ce mois est déjà validé. Rouvrez-le dans « Le mois » pour y ajouter une dépense.');
  const refacturee = v('charge') === 'proprietaire';
  changer((m) => m.etat.depenses.push({ id: id(), logement: v('logement'), date, libelle: v('quoi'), ttc, tva: true, refacturee, ticket: nomDuFichier(form) }),
    `Dépense notée\u00a0: ${v('quoi')}, ${argent(ttc)}. ${refacturee ? 'Elle sera refacturée au même prix.' : 'Elle est déduite de votre marge.'}`);
  form.reset(); form.querySelector<HTMLInputElement>('[type=date]')!.value = aujourdhui;
});
formulaire('temps', (v) => {
  const minutes = Number(v('duree'));
  changer((m) => m.etat.temps.push({ id: id(), logement: v('logement'), date: aujourdhui, quoi: v('travail') as 'accueil' | 'entretien', minutes, qui: v('qui') as Qui }), `Temps noté\u00a0: ${duree(minutes)} par ${v('qui')}.`);
});
formulaire('inviter', (v, form, erreur) => {
  if (!/^\S+@\S+\.\S+$/.test(v('email'))) return erreur('email', 'Écrivez une adresse complète, par exemple prenom@exemple.fr.');
  changer((m) => m.acces.push({ id: id(), nom: v('prenom'), email: v('email'), logement: c.nom(v('logement')), etat: 'Invitation prête' }), `Invitation prête pour ${v('prenom')}. Dans cet exemple, rien n’est envoyé.`);
  form.reset();
});
formulaire('accord', (v, form, erreur) => {
  const montant = lireMontant(v('montant'));
  if (!montant) return erreur('montant', MONTANT_FAUX);
  changer((m) => m.accords.push({ id: id(), logement: v('logement'), objet: v('objet'), montant }), `Demande prête\u00a0: ${v('objet')}, ${argent(montant)}. Dans cet exemple, rien n’est envoyé.`);
  form.reset();
});
formulaire('depot', (v, form) => {
  const nom = nomDuFichier(form)!;
  changer((m) => m.depots.push({ id: id(), nom, logement: v('logement') }), `${nom} ajouté à la liste. Dans cet exemple, le fichier reste sur votre appareil.`);
  form.reset();
});

// Documents : aperçu à l'écran, puis impression ou PDF par le navigateur.
const boite = $<HTMLDialogElement>('dialog');
let ouvert: Document;
let bouton: HTMLElement | null = null;
const ouvrirDocument = (nom: string, logement: string) => {
  const f = logement ? c.feuille(logement, vue.mois) : null;
  ouvert = nom === 'facture' ? facture(c, societe, f!) : nom === 'releve' ? releve(c, societe, f!) : nom === 'annee' ? recapitulatif(c, societe, logement, vue.mois) : synthese(c, societe, vue.mois);
  poser(boite.querySelector('[data-document-ouvert]')!, ouvert.contenu);
  boite.setAttribute('aria-label', ouvert.titre);
  boite.showModal();
  boite.scrollTop = 0;
};
boite.addEventListener('close', () => bouton?.focus());
boite.addEventListener('click', (e) => { if (e.target === boite) boite.close(); });
const impression = document.createElement('div');
impression.id = 'impression';
document.body.append(impression);
const titrePage = document.title;
const imprimer = () => {
  poser(impression, ouvert.contenu);
  document.body.classList.add('imprime');
  document.title = ouvert.fichier; // devient le nom du PDF
  print();
};
addEventListener('afterprint', () => { document.body.classList.remove('imprime'); document.title = titrePage; impression.replaceChildren(); });

const telecharger = (nom: string, contenu: BlobPart, type: string) => {
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(new Blob([contenu], { type }));
  lien.download = nom;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 10_000);
  annoncer(`${nom} est dans vos téléchargements.`, false);
};

racine.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
  if (!b) return;
  const d = b.dataset;
  const focusAnnuler = () => annonce.querySelector<HTMLElement>('[data-annuler]')!.focus({ preventScroll: true });
  if (d.menage) {
    const ligne = b.closest('li')!;
    const [qui, minutes] = [...ligne.querySelectorAll('select')].map((s) => s.value);
    const s = c.aConfirmer().find((x) => x.id === d.menage)!;
    changer((m) => {
      m.etat.menages[s.id] = { qui: qui as Qui, minutes: Number(minutes) };
    }, `Ménage noté\u00a0: ${c.nom(s.logement)}, par ${qui === 'Prestataire' ? 'le prestataire' : qui}, ${duree(Number(minutes))}.`);
    focusAnnuler();
  } else if (d.relire) {
    [vue.logement, vue.mois] = d.relire.split('|');
    rendre(); aller('mois', true);
  } else if (d.valider !== undefined || d.rouvrir !== undefined) {
    const cle = cleMois(vue.logement, vue.mois);
    const ouvrir = d.rouvrir !== undefined;
    changer((m) => (m.etat.valides = ouvrir ? m.etat.valides.filter((v) => v !== cle) : [...m.etat.valides, cle]),
      ouvrir ? `${majuscule(nomMois(vue.mois))} est rouvert\u00a0: vous pouvez corriger.` : `${majuscule(nomMois(vue.mois))} est validé. ${logementDe(vue.logement).proprietaire.nom} peut le voir.`);
  } else if (d.periode) { vue.periode = d.periode; rendre(); }
  else if (d.retirer) {
    const [liste, cible] = d.retirer.split('|');
    changer((m) => {
      if (liste === 'depots') m.depots = m.depots.filter((x) => x.id !== cible);
      else if (liste === 'temps') m.etat.temps = m.etat.temps.filter((x) => x.id !== cible);
      else m.etat.depenses = m.etat.depenses.filter((x) => x.id !== cible);
    }, 'Retiré.');
    focusAnnuler();
  } else if (d.retirerAccord) { changer((m) => (m.accords = m.accords.filter((x) => x.id !== d.retirerAccord)), 'Demande retirée.'); focusAnnuler(); }
  else if (d.couper) {
    const a = memoire.acces.find((x) => x.id === d.couper)!;
    changer((m) => (m.acces = m.acces.filter((x) => x.id !== a.id)), `${a.nom} n’a plus accès à ${a.logement}.`); focusAnnuler();
  } else if (d.renvoyer) annoncer('Lien prêt à repartir. Dans cet exemple, rien n’est envoyé.', false);
  else if (d.ouvrir) { bouton = b; ouvrirDocument(d.ouvrir, d.logement ?? ''); }
  else if (d.fermer !== undefined) boite.close();
  else if (d.imprimer !== undefined) imprimer();
  else if (d.fichier) { const f = fichier[d.fichier as keyof typeof fichier](c, vue.mois); telecharger(f.nom, f.texte, 'text/csv;charset=utf-8'); }
  else if (d.dossier !== undefined) telecharger(`${base.marque.prefixe}dossier-comptable-${vue.mois}.zip`, zipper(dossierDuMois(c, vue.mois)), 'application/zip');
  else if (d.effacer !== undefined) { changer((m) => Object.assign(m, depart()), 'L’exemple repart de zéro.'); }
});

rendre();
montrer(location.hash.slice(1));
racine.dataset.pret = '';
