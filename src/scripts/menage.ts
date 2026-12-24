// Espace de la personne au ménage (src/components/EspaceMenage.astro).
import { duree } from '../lib/bilan';
import { ajouter } from '../lib/calendrier';
import { sejoursRetenus } from '../lib/gestion';
import { compter } from './calendrier';
import { html } from './gabarit';
import { leJour, majuscule, nomMois } from './gestion-documents';
import { boutonsAgenda, brancherAgenda, brancherCorrections, ligneFait, menagesFaits } from './gestion/journal';
import { brancherMenages, carteMenage } from './gestion/menages';
import { $, $$, agir, app, dessiner, formulaire, id, ouvrir, panne, remplirListe, sortir, surClic, vide, zone } from './gestion/noyau';
import { reelle } from './gestion/source';

brancherMenages(); brancherAgenda(); brancherCorrections();
dessiner(() => {
  const { c, vue: { etat, base, aujourdhui, qui } } = app;
  const attente = c.aConfirmer();
  zone('confirmer', attente.length ? html`<ul class="lignes" role="list" data-confirmer>${attente.map(carteMenage)}</ul>` : vide('Tout est noté. Le prochain départ s’ajoutera ici tout seul.'));

  const venir = sejoursRetenus(etat).filter((s) => s.depart > aujourdhui && s.depart <= ajouter(aujourdhui, 21)).sort((a, b) => (a.depart < b.depart ? -1 : 1));
  const consignes = base.logements.map((l) => ({ nom: l.nom, texte: c.regle(l.id).consignes })).filter((x) => x.texte);
  zone('prochains', html`${venir.length ? html`<ul class="lignes lignes--serrees" role="list" data-prochains>${venir.map((s) => {
    const l = base.logements.find((x) => x.id === s.logement)!;
    const memeJour = c.arriveeApres(s) === s.depart;
    return html`<li class="ligne"><p><strong>${majuscule(leJour(s.depart, { weekday: 'long', day: 'numeric', month: 'long' }))}</strong><span>${l.nom}, départ à ${l.depart}</span>${memeJour && html`<span class="alerte">Arrivée le jour même à ${l.arrivee}</span>`}</p></li>`;
  })}</ul>` : vide('Aucun ménage prévu dans les trois prochaines semaines.')}
  ${consignes.length > 0 && html`<h3 class="gestion__suite">Consignes</h3>${consignes.map((x) => html`<p class="gestion__note"><strong>${x.nom}</strong> : ${x.texte}</p>`)}`}`);

  const mois = [c.courant, ...c.mois.filter((m) => m < c.courant).slice(-1)];
  const heures = mois.map((m) => ({ m, h: c.heures([m]).find((h) => h.qui === qui) }));
  zone('mes-heures', html`<dl class="compte" data-mes-heures>${heures.map(({ m, h }) => html`<div><dt>${majuscule(nomMois(m))}</dt><dd>${h ? `${compter(h.menages, 'ménage')}, ${duree(h.minutes)}` : 'rien de noté'}</dd></div>`)}</dl>`);
  const faits = menagesFaits(mois).filter((m) => m.fait.qui.includes(qui));
  zone('mes-menages', faits.length ? html`<ul class="lignes" role="list" data-mes-menages>${faits.map(ligneFait)}</ul>` : html``);

  const taches = Object.values(etat.taches).filter((t) => !t.fait);
  zone('taches', taches.length ? html`<ul class="lignes lignes--serrees" role="list" data-taches>${taches.map((t) => html`<li class="ligne"><p><strong>${t.texte}</strong><span>${c.nom(t.logement)}</span></p></li>`)}</ul>` : vide('Rien pour l’instant. Une ampoule grillée, un produit qui manque : dites-le ici.'));
  zone('agenda', boutonsAgenda());
  $$<HTMLSelectElement>('[data-logements]').forEach((s) => remplirListe(s, base.logements.map((l) => [l.id, l.nom])));
});

const montrerFormulaire = (oui: boolean) => { $('#men-form').hidden = !oui; $('[data-signaler]').setAttribute('aria-expanded', String(oui)); };
surClic('signaler', () => { montrerFormulaire($('#men-form').hidden); if (!$('#men-form').hidden) $('#tac-texte').focus(); });
formulaire('tache', ({ v, form }) => {
  if (agir({ ou: 'taches', cle: id(), valeur: { logement: v('logement'), texte: v('texte') } }, 'C’est envoyé à Théo et Kevin.', { annulable: false })) { form.reset(); montrerFormulaire(false); $('[data-signaler]').focus(); }
});
surClic('sortir', () => void sortir());
ouvrir(reelle).catch(panne);
