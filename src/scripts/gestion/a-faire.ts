// Onglet « À faire » : ce qui attend quelqu'un aujourd'hui, et de quoi noter une dépense ou du temps.
import { duree } from '../../lib/bilan';
import { cleMois } from '../../lib/gestion';
import { compter } from '../calendrier';
import { html } from '../gabarit';
import { argent, leJour, majuscule, nomMois } from '../gestion-documents';
import { menagesFaits } from './journal';
import { carteMenage } from './menages';
import { choisirMois } from './mois';
import { ajouterTicket, ligneDepense, ligneTemps, MONTANT_FAUX } from './saisies';
import { $, $$, agir, app, dessiner, formulaire, id, jours, lireMontant, remplirListe, surClic, vide, zone } from './noyau';

/** Ce qu'il manque à un espace neuf, dans l'ordre où c'est utile. */
function premiersPas() {
  const { etat, base } = app.vue;
  const pas = [
    { fait: app.vue.base.logements.every((l) => app.c.feuille(l.id, app.c.courant).pret), titre: 'Vos tarifs', texte: 'La commission et le prix du ménage de chaque logement.', vers: 'reglages', bouton: 'Régler les tarifs' },
    { fait: Object.values(etat.equipe).some((p) => p.role === 'menage'), titre: 'Qui fait le ménage', texte: 'Ajoutez la personne qui vous aide, à l’heure ou au ménage. Si vous faites tout à deux, passez.', vers: 'reglages', bouton: 'Ajouter une personne' },
    { fait: base.logements.every((l) => app.c.proprietaires(l.id).length), titre: 'Les propriétaires', texte: 'Leur nom suffit pour commencer. Leur lien se crée quand vous voulez.', vers: 'proprietaires', bouton: 'Ajouter un propriétaire' },
  ];
  zone('commencer', pas.every((p) => p.fait) ? html`` : html`<div class="bloc bloc--premier"><h3>Pour commencer</h3><ol class="lignes" role="list">${pas.map((p) => html`
    <li class="ligne"><p><strong>${p.titre}${p.fait && html`<span class="pose"> C’est fait</span>`}</strong><span>${p.texte}</span></p>
    ${!p.fait && html`<button class="gestion__geste" type="button" data-aller="${p.vers}">${p.bouton}</button>`}</li>`)}</ol></div>`);
}

export function brancherAFaire() {
  dessiner(() => {
    const { c, vue: { etat } } = app;
    const [attente, valider] = [c.aConfirmer(), c.aValider()];
    const demandes = Object.entries(etat.demandes).filter(([, d]) => d.etat === 'attente');
    const [taches, faites] = [false, true].map((oui) => Object.entries(etat.taches).filter(([, t]) => Boolean(t.fait) === oui));
    const compte = attente.length + valider.length + demandes.length;
    $('[data-compte]').textContent = compte ? String(compte) : '';
    premiersPas();
    zone('confirmer', attente.length ? html`<p class="gestion__note">Touchez le temps passé : c’est noté.</p><ul class="lignes" role="list" data-confirmer>${attente.map(carteMenage)}</ul>`
      : vide('Tout est noté. Le prochain départ apparaîtra ici tout seul.'));
    zone('demandes', demandes.length ? html`<div class="bloc"><h3>Dates demandées par un propriétaire</h3><ul class="lignes" role="list" data-demandes>${demandes.map(([cle, d]) => html`
      <li class="ligne"><p><strong>${c.nom(d.logement)}, du ${jours(d.du, true)} au ${jours(d.au, true)}</strong><span>${d.par}${d.note && ` : ${d.note}`}</span><span>Fermez ces dates sur Airbnb et Booking.com, puis dites que c’est fait.</span></p>
        <div class="gestion__gestes"><button class="bouton" type="button" data-repondre="${cle}|faite">C’est fermé<span class="sr-only">, ${c.nom(d.logement)}</span></button><button class="gestion__geste" type="button" data-repondre="${cle}|refusee">Impossible<span class="sr-only">, ${c.nom(d.logement)}</span></button></div></li>`)}</ul></div>` : html``);
    zone('valider', valider.length ? html`<ul class="lignes" role="list">${valider.map((f) => html`
      <li class="ligne"><p><strong>${c.nom(f.logement)}, ${nomMois(f.mois)}</strong><span>${compter(f.sejours.length, 'séjour')}, ${argent(f.revenus)} versés par les plateformes</span></p>
        <button class="bouton bouton--clair" type="button" data-relire="${cleMois(f.logement, f.mois)}">Relire et valider<span class="sr-only"> ${c.nom(f.logement)}, ${nomMois(f.mois)}</span></button></li>`)}</ul>` : vide(c.termines.length ? 'Tous les mois terminés sont validés.' : 'Le premier mois se validera quand il sera terminé.'));
    zone('taches', taches.length ? html`<ul class="lignes lignes--serrees" role="list" data-taches>${taches.map(([cle, t]) => html`
      <li class="ligne"><p><strong>${t.texte}</strong><span>${c.nom(t.logement)}${t.par ? `, noté par ${t.par}` : ''}</span></p><div class="gestion__gestes"><button class="gestion__geste" type="button" data-fait="${cle}">C’est fait<span class="sr-only"> : ${t.texte}</span></button><button class="gestion__geste" type="button" data-retirer="taches|${cle}">Supprimer<span class="sr-only"> ${t.texte}</span></button></div></li>`)}</ul>` : vide('Rien à prévoir pour l’instant.'));
    // Dessinée à part : la liste reste ouverte ou fermée comme on l'a laissée.
    $('[data-faites]').hidden = !faites.length;
    zone('faites', html`<ul class="lignes lignes--serrees" role="list">${faites.map(([cle, t]) => html`<li class="ligne"><p><strong>${t.texte}</strong><span>${c.nom(t.logement)}</span></p><div class="gestion__gestes"><button class="gestion__geste" type="button" data-refaire="${cle}">À refaire<span class="sr-only"> : ${t.texte}</span></button><button class="gestion__geste" type="button" data-retirer="taches|${cle}">Supprimer<span class="sr-only"> ${t.texte}</span></button></div></li>`)}</ul>`);
    const venues = c.prochains(10);
    const releves = Object.values(etat.releves);
    zone('prochains', venues.length ? html`<ul class="lignes lignes--serrees" role="list">${venues.map((e) => {
      const memeJour = e.sens === 'Départ' && c.arriveeApres(e.sejour) === e.jour;
      return html`<li class="venue"><span>${majuscule(leJour(e.jour, { weekday: 'short', day: 'numeric', month: 'short' }))}</span><span><strong>${e.sens}</strong>, ${c.nom(e.sejour.logement)}</span><span>${e.sens === 'Arrivée' ? `${compter(e.sejour.nuits, 'nuit')}, ${e.sejour.plateforme}` : memeJour ? html`<strong>Ménage à faire avant 16 h</strong>` : 'Ménage et linge à prévoir'}</span></li>`;
    })}</ul>` : vide(releves.length || app.source.exemple ? 'Aucune arrivée ni départ dans les dix prochains jours.' : 'Les réservations arrivent dès que les calendriers sont relevés.'));
    // Saisies de la semaine : c'est là qu'on repère une faute de frappe. Le reste est dans « Le mois ».
    const recent = (x: { le?: string }) => x.le && Date.now() - Date.parse(x.le) < 7 * 86_400_000;
    const [depenses, temps] = [Object.entries(etat.depenses).filter(([, x]) => recent(x)), Object.entries(etat.temps).filter(([, x]) => recent(x))];
    const menages = menagesFaits(c.mois.slice(-3)).filter((m) => recent(m.fait));
    const ligneMenage = (m: (typeof menages)[number]) => html`<li class="ligne"><p><strong>${m.fait.aucun ? 'Pas de ménage' : `Ménage, ${duree(m.fait.minutes)}`}</strong><span>${m.titre}, ${m.detail}</span></p>
      ${!m.fige && html`<button class="gestion__geste" type="button" data-retirer-menage="${m.sejour ? 'menages' : 'hors'} ${m.cle}">Supprimer<span class="sr-only"> le ménage, ${m.titre}, ${m.detail}</span></button>`}</li>`;
    zone('notes', menages.length + depenses.length + temps.length ? html`<h3>Notés cette semaine</h3><ul class="lignes lignes--serrees" role="list" data-notes>${menages.map(ligneMenage)}${depenses.map(([cle, d]) => ligneDepense(cle, d))}${temps.map(([cle, t]) => ligneTemps(cle, t))}</ul>` : html``);
    $$<HTMLSelectElement>('[data-logements]').forEach((s) => remplirListe(s, app.vue.base.logements.map((l) => [l.id, l.nom])));
    $$<HTMLSelectElement>('[data-equipe]').forEach((s) => remplirListe(s, Object.entries(etat.equipe).filter(([, p]) => !p.parti).sort(([a], [b]) => Number(b === app.vue.qui) - Number(a === app.vue.qui)).map(([q, p]) => [q, p.nom])));
    $$<HTMLInputElement>('input[type=date][data-passe]').forEach((d) => { d.max = app.vue.aujourdhui; d.min = `${etat.debut}-01`; d.value ||= app.vue.aujourdhui; });
  });

  surClic('repondre', (v) => {
    const [cle, etat] = v.split('|');
    agir({ ou: 'demandes', cle, valeur: { etat } }, etat === 'faite' ? 'C’est dit au propriétaire : ses dates sont gardées.' : 'C’est dit au propriétaire : ces dates ne sont pas possibles.');
  });
  surClic('relire', (v) => choisirMois(...(v.split('|') as [string, string])));
  surClic('fait', (cle) => agir({ ou: 'taches', cle, valeur: { ...app.vue.etat.taches[cle], fait: true } }, 'Fait.'));
  surClic('refaire', (cle) => { const { fait: _, ...t } = app.vue.etat.taches[cle]; agir({ ou: 'taches', cle, valeur: t }, 'Remis dans la liste.'); });
  formulaire('tache', ({ v, form }) => {
    if (agir({ ou: 'taches', cle: id(), valeur: { logement: v('logement'), texte: v('texte') } }, `À prévoir : ${v('texte')}.`)) form.reset();
  });
  formulaire('depense', async ({ v, form, erreur, bouton }) => {
    const ttc = lireMontant(v('montant'));
    if (!ttc) return erreur('montant', MONTANT_FAUX);
    const date = v('date');
    if (date > app.vue.aujourdhui || date < `${app.vue.etat.debut}-01`) return erreur('date', `Choisissez une date entre le ${jours(`${app.vue.etat.debut}-01`, true)} et aujourd’hui.`);
    if (cleMois(v('logement'), date.slice(0, 7)) in app.vue.etat.valides) return erreur('date', 'Ce mois est déjà validé. Rouvrez-le dans « Le mois » pour y ajouter une dépense.');
    const ticket = await ajouterTicket(form, bouton);
    if (ticket === null) return;
    const refacturee = v('charge') === 'proprietaire';
    if (agir({ ou: 'depenses', cle: id(), valeur: { logement: v('logement'), date, libelle: v('quoi'), ttc, tva: true, refacturee, ...ticket } },
      `Dépense notée : ${v('quoi')}, ${argent(ttc)}. ${refacturee ? 'Elle sera refacturée au même prix.' : 'Elle est déduite de votre marge.'}`)) { form.reset(); form.querySelector<HTMLInputElement>('[type=date]')!.value = app.vue.aujourdhui; }
  });
  formulaire('temps', ({ v, form }) => {
    const minutes = Number(v('duree'));
    if (agir({ ou: 'temps', cle: id(), valeur: { logement: v('logement'), date: v('date'), quoi: v('travail'), detail: v('detail'), minutes, qui: v('qui') } }, `Temps noté : ${duree(minutes)} par ${app.c.nomDe(v('qui'))}.`)) { form.reset(); form.querySelector<HTMLInputElement>('[type=date]')!.value = app.vue.aujourdhui; }
  });
  surClic('retirer', (v) => {
    const [ou, cle] = v.split('|');
    agir({ ou: ou as 'depenses' | 'temps' | 'taches', cle, valeur: null }, 'C’est supprimé.');
  });
}
