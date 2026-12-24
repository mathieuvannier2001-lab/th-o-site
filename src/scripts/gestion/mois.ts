// Onglet « Le mois » : montants versés, relecture, validation. Le propriétaire voit le mois à ce moment-là, pas avant.
import { duree } from '../../lib/bilan';
import { cleMois, moisVoisin } from '../../lib/gestion';
import { compter, ecrire } from '../calendrier';
import { html } from '../gabarit';
import { argent, enPourcent, majuscule, nomMois } from '../gestion-documents';
import { aller } from './onglets';
import { ligneDepense, ligneTemps } from './saisies';
import { $$, agir, app, dessiner, enListe, formulaire, id, jours, lireMontant, racine, remplirListe, rendre, surClic, vide, zone } from './noyau';

/** Ce qui est affiché : logement et mois choisis, période des marges. */
export const vue = { logement: '', mois: '', periode: '', heures: '' };
export const choisirMois = (logement: string, mois: string) => { Object.assign(vue, { logement, mois }); rendre(); aller('mois', true); };
export const nomsProprietaires = (logement: string) => enListe(app.c.proprietaires(logement).map((p) => p.nom)) || 'Le propriétaire';

export function brancherMois() {
  dessiner(() => {
    const { c, vue: { etat, base } } = app;
    if (!c.mois.includes(vue.mois)) { const f = c.aValider()[0]; vue.mois = f?.mois ?? c.dernier; vue.logement = f?.logement ?? base.logements[0].id; }
    if (!c.mois.includes(vue.heures)) vue.heures = c.courant;
    if (vue.periode !== 'tout' && !c.mois.includes(vue.periode)) vue.periode = c.dernier;
    const listeMois: [string, string][] = [...c.mois].reverse().map((m) => [m, `${majuscule(nomMois(m))}${m === c.courant ? ', en cours' : ''}`]);
    $$<HTMLSelectElement>('[data-choix]').forEach((s) => {
      const quoi = s.dataset.choix as keyof typeof vue;
      remplirListe(s, quoi === 'logement' ? base.logements.map((l) => [l.id, l.nom]) : quoi === 'periode' && c.termines.length > 1 ? [...listeMois, ['tout', c.termines.length === 6 ? 'Les six derniers mois' : 'Tous les mois terminés']] : listeMois);
      s.value = vue[quoi];
    });

    const f = c.feuille(vue.logement, vue.mois);
    const nom = nomsProprietaires(vue.logement);
    const voit = app.c.proprietaires(vue.logement).length > 1 ? 'voient' : 'voit';
    const moisCourt = ecrire(`${f.mois}-01`, { month: 'long' });
    zone('sejours', f.sejours.length ? html`<ul class="lignes" role="list">${f.sejours.map((s, i) => {
      const phrase = `du ${jours(s.arrivee, true)} au ${jours(s.depart, true)}`;
      return html`<li class="sejour"><p><strong>Du ${jours(s.arrivee)} au ${jours(s.depart)}</strong><span>${compter(s.nuits, 'nuit')}, ${s.plateforme}${s.fait ? '' : ', ménage à confirmer'}</span>
        ${s.lien && html`<span><a href="${s.lien}" target="_blank" rel="noopener">Voir sur Airbnb<span class="sr-only"> le séjour ${phrase}</span></a></span>`}
        ${s.manuel && !f.valide && html`<button class="lien-geste" type="button" data-retirer-sejour="${s.id}">Supprimer ce séjour<span class="sr-only"> ${phrase}</span></button>`}</p>
        <div class="champ"><div class="champ__saisie"><input id="montant-${i}" type="text" inputmode="decimal" autocomplete="off" value="${s.montant === null ? '' : (s.montant / 100).toFixed(2).replace('.', ',')}" placeholder="0,00" data-montant="${s.id}" ${f.valide && html`readonly`}
          aria-label="Versé pour le séjour ${phrase}, ${s.plateforme}" aria-describedby="montant-erreur-${i}"><span class="champ__suffixe" aria-hidden="true">€</span></div>
          <p class="champ__erreur" id="montant-erreur-${i}" hidden>Écrivez un montant, par exemple 245,50.</p></div></li>`;
    })}</ul>` : vide(`Aucun séjour terminé en ${moisCourt} pour l’instant.`));
    const notes = [...Object.entries(etat.depenses).filter(([, d]) => d.logement === f.logement && d.date.startsWith(f.mois)).map(([k, d]) => ligneDepense(k, d, f.valide)),
      ...Object.entries(etat.temps).filter(([, t]) => t.logement === f.logement && t.date.startsWith(f.mois)).map(([k, t]) => ligneTemps(k, t, f.valide))];
    zone('mois-notes', notes.length ? html`<h3 class="gestion__suite">Dépenses et temps notés</h3><ul class="lignes lignes--serrees" role="list" data-mois-notes>${notes}</ul>` : html``);

    const plateformes = [...new Set(['Airbnb', 'Booking.com', ...f.sejours.map((s) => s.plateforme)])];
    const de = (p: string) => f.sejours.filter((s) => s.plateforme === p).reduce((n, s) => n + (s.montant ?? 0), 0);
    const manque = [f.sejours.filter((s) => s.montant === null).length, f.sejours.filter((s) => !s.fait).length];
    zone('releve', html`
      <dl class="compte">
        ${plateformes.map((p) => html`<div><dt>${p === 'Autre' ? 'Autres réservations' : `Versé par ${p}`}</dt><dd>${argent(de(p))}</dd></div>`)}
        <div class="compte__total"><dt>Revenus</dt><dd data-releve="revenus">${argent(f.revenus)}</dd></div>
        <div><dt>Commission${f.tarif.commission === null ? '' : `, ${enPourcent(f.tarif.commission)}`}</dt><dd>${f.tarif.commission === null ? 'à régler' : argent(-f.facture.commission.ttc)}</dd></div>
        <div><dt>Ménage et linge, ${f.menagesFactures} fois</dt><dd>${f.tarif.menage === null ? 'à régler' : argent(-f.facture.menage.ttc)}</dd></div>
        <div><dt>Achats avancés</dt><dd>${argent(-f.facture.avances)}</dd></div>
        <div class="compte__total"><dt>Il lui reste</dt><dd data-releve="reste">${argent(f.revenus - f.facture.ttc)}</dd></div>
        <div><dt>Nuits réservées</dt><dd>${f.nuits}</dd></div>
        <div><dt>Temps passé</dt><dd>${duree(f.minutes.menage + f.minutes.accueil + f.minutes.entretien)}</dd></div>
      </dl>
      ${!f.pret && html`<p class="gestion__note">Il manque vos tarifs pour ce logement.</p><button class="bouton bouton--clair" type="button" data-aller="reglages">Régler les tarifs</button>`}
      ${f.enCours ? html`<p class="gestion__note">Le mois n’est pas terminé : il se validera à partir du 1er ${ecrire(`${moisVoisin(f.mois, 1)}-01`, { month: 'long' })}.</p>`
        : f.valide ? html`<p class="gestion__note gestion__note--fait">${nom} ${voit} ce mois dans son espace.</p><button class="bouton bouton--clair" type="button" id="bouton-mois" data-rouvrir>Rouvrir ${moisCourt} pour corriger</button>`
          : f.complet && f.pret ? html`<p class="gestion__note">${nom} ne ${voit} pas encore ce mois.</p><button class="bouton" type="button" id="bouton-mois" data-valider>Valider ${moisCourt}</button>`
            : !f.complet && html`<p class="gestion__note">Avant de valider, il manque ${[manque[0] && compter(manque[0], 'montant'), manque[1] && compter(manque[1], 'ménage')].filter(Boolean).join(' et ')}.</p>`}`);
  });

  $$<HTMLSelectElement>('[data-choix]').forEach((s) => s.addEventListener('change', () => { vue[s.dataset.choix as keyof typeof vue] = s.value; rendre(); }));
  surClic('valider', () => agir({ ou: 'valides', cle: cleMois(vue.logement, vue.mois), valeur: true }, `${majuscule(nomMois(vue.mois))} est validé. ${nomsProprietaires(vue.logement)} peut le voir.`));
  surClic('rouvrir', () => agir({ ou: 'valides', cle: cleMois(vue.logement, vue.mois), valeur: null }, `${majuscule(nomMois(vue.mois))} est rouvert : vous pouvez corriger.`));
  surClic('retirer-sejour', (cle) => agir({ ou: 'sejours', cle, valeur: null }, 'Séjour supprimé.'));

  // Montants versés, séjour par séjour. Le rendu attend que le focus soit passé au champ suivant.
  racine.addEventListener('change', (e) => {
    const champ = (e.target as HTMLElement).closest<HTMLInputElement>('[data-montant]');
    if (!champ) return;
    const n = lireMontant(champ.value);
    const erreur = champ.value.trim() !== '' && n === null;
    champ.setAttribute('aria-invalid', String(erreur));
    document.getElementById(champ.getAttribute('aria-describedby')!)!.hidden = !erreur;
    if (!erreur) setTimeout(() => agir({ ou: 'montants', cle: champ.dataset.montant!, valeur: n }, '', { muet: true }));
  });
  formulaire('sejour', ({ v, form, erreur }) => {
    if (v('depart') <= v('arrivee')) return erreur('depart', 'Le départ doit venir après l’arrivée.');
    if (!agir({ ou: 'sejours', cle: id(), valeur: { logement: v('logement'), arrivee: v('arrivee'), depart: v('depart'), plateforme: v('plateforme') } }, `Séjour ajouté : ${app.c.nom(v('logement'))}, du ${jours(v('arrivee'))} au ${jours(v('depart'))}.`)) return;
    vue.logement = v('logement');
    if (app.c.mois.includes(v('depart').slice(0, 7))) vue.mois = v('depart').slice(0, 7);
    form.reset(); rendre();
  });
}
