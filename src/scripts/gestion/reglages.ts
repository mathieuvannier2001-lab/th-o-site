// Onglet « Réglages » : tarifs datés, équipe, frais communs, calendriers, historique et copie des données.
import { CATEGORIES, defaisables } from '../../lib/actions';
import { duree } from '../../lib/bilan';
import { enVigueur, moisVoisin, type LogementRegle, type Tarif } from '../../lib/gestion';
import { html } from '../gabarit';
import { argent, enPourcent, majuscule, nomMois } from '../gestion-documents';
import { etatAcces, gestesAcces, lienCree } from './acces';
import { boutonsAgenda } from './journal';
import { $$, agir, annoncer, app, confirmer, demander, dessiner, enListe, enSaisie, formulaire, id, lireMontant, pasDe15, quand, recevoir, remplirListe, rendre, sortir, surClic, telecharger, vide, zone } from './noyau';

const PRIX: [keyof Omit<Tarif, 'depuis' | 'commission'>, string][] = [['menage', 'Ménage et linge, facturé'], ['prestataire', 'Prestataire, prix habituel d’un ménage'], ['linge', 'Blanchisserie'], ['accueil', 'Produits d’accueil'], ['route', 'Déplacement']];
let logement = '';

export function brancherReglages() {
  dessiner(() => {
    const { c, vue: { etat, base } } = app;
    logement ||= base.logements[0].id;
    const suivant = moisVoisin(c.courant, 1);
    zone('tarifs-etat', html`<ul class="lignes lignes--serrees" role="list" data-tarifs>${base.logements.map((l) => {
      const { tarifs, dureeMenage } = c.regle(l.id);
      const t = enVigueur(tarifs, c.courant);
      const venir = tarifs.filter((x) => x.depuis > c.courant);
      return html`<li class="ligne"><p><strong>${l.nom}</strong><span>${t && t.commission !== null && t.menage !== null ? `Commission ${enPourcent(t.commission)}, ménage ${argent(t.menage)}, ${duree(dureeMenage)} d’habitude` : 'Tarifs à régler'}</span>
        ${venir.map((x) => html`<span>À partir de ${nomMois(x.depuis)} : commission ${x.commission === null ? 'à régler' : enPourcent(x.commission)}, ménage ${x.menage === null ? 'à régler' : argent(x.menage)}. <button class="lien-geste" type="button" data-supprimer-tarif="${l.id}|${x.depuis}">Supprimer<span class="sr-only"> ce tarif</span></button></span>`)}</p>
        <button class="gestion__geste" type="button" data-regler="${l.id}" aria-pressed="${String(l.id === logement)}">Modifier<span class="sr-only"> les tarifs, ${l.nom}</span></button></li>`;
    })}</ul>`);

    zone('equipe', html`<ul class="lignes" role="list" data-equipe-liste>${Object.entries(etat.equipe).map(([k, p]) => {
      const heure = enVigueur(p.taux, c.courant)?.heure ?? null;
      const role = p.role === 'associe' ? 'equipe' as const : 'menage' as const;
      return html`<li class="ligne"><p><strong>${p.nom}</strong><span>${p.role === 'associe' ? 'Associé' : heure !== null ? `Prestataire, ${argent(heure)} de l’heure` : 'Prestataire, payé au prix du logement'}${p.parti ? ', partie de l’équipe' : ''}</span>${!p.parti && html`<span data-etat-acces>${etatAcces(role, k)}</span>`}</p>
        <div class="gestion__gestes">${!p.parti && gestesAcces(role, k, p.nom)}
        ${p.role === 'menage' && html`<button class="gestion__geste" type="button" data-parti="${k}">${p.parti ? 'De retour' : 'Ne travaille plus ici'}<span class="sr-only"> ${p.nom}</span></button>`}
        ${k !== app.vue.qui && html`<button class="gestion__geste" type="button" data-supprimer-personne="${k}">Supprimer<span class="sr-only"> ${p.nom}</span></button>`}</div>${lienCree(role, k, p.nom)}</li>`;
    })}${app.vue.acces?.some((a) => a.cle === 'equipe-site') && html`<li class="ligne"><p><strong>Assistance du site</strong><span>La personne qui a créé le site peut vous aider ici. Coupez cet accès quand vous voulez.</span><span data-etat-acces>${etatAcces('equipe', 'site')}</span></p>
      ${app.vue.qui !== 'site' && html`<button class="gestion__geste" type="button" data-couper-acces="equipe-site" data-nom="L’assistance">Couper l’accès<span class="sr-only"> de l’assistance du site</span></button>`}</li>`}</ul>`);

    const communs = Object.entries(etat.communs);
    zone('communs', communs.length ? html`<ul class="lignes lignes--serrees" role="list" data-communs>${communs.map(([k, x]) => html`<li class="ligne"><p><strong>${x.libelle}, ${argent(x.ttc)} par mois</strong><span>${CATEGORIES.find((y) => y.compte === x.compte)?.nom ?? x.compteLib}${x.depuis ? `, depuis ${nomMois(x.depuis)}` : ''}${x.jusqua ? `, jusqu’en ${nomMois(x.jusqua)}` : ''}</span></p>
      <div class="gestion__gestes">${!x.jusqua && html`<button class="gestion__geste" type="button" data-arreter-commun="${k}">Arrêter après ce mois<span class="sr-only">, ${x.libelle}</span></button>`}<button class="gestion__geste" type="button" data-retirer-commun="${k}">Supprimer<span class="sr-only"> ${x.libelle}</span></button></div></li>`)}</ul>` : vide('Comptable, assurance, téléphone, banque : ajoutez ici ce que vous payez chaque mois.'));

    const branches = app.vue.calendriers;
    zone('calendriers', html`<ul class="lignes lignes--serrees" role="list" data-calendriers>${base.logements.map((l) => {
      const [relies, r] = [branches?.[l.id] ?? [], etat.releves[l.id]];
      return html`<li class="ligne"><p><strong>${l.nom}</strong><span>${app.source.exemple ? 'Airbnb et Booking.com, relevés toutes les heures dans le vrai espace' : relies.length ? `${enListe([...new Set(relies)])} : ${r ? `relevés ${quand(r.le)}` : 'en attente du premier relevé'}` : 'Aucun calendrier relié'}</span>
        ${r?.muets.length ? html`<span class="alerte">${enListe(r.muets)} n’a pas répondu au dernier relevé. Vos séjours sont gardés, on réessaie toutes les heures.</span>` : null}</p></li>`;
    })}</ul>${!app.source.exemple && html`<button class="gestion__geste gestion__suite" type="button" data-relever>Relever maintenant</button>`}`);

    const possibles = defaisables(etat.historique);
    const gestes = { supprimer: 'Supprimer', retablir: 'Rétablir', revenir: 'Revenir avant' };
    zone('historique', etat.historique.length ? html`<ul class="lignes lignes--serrees" role="list" data-historique>${etat.historique.map((h) => html`<li class="ligne"><p><strong>${h.texte}</strong><span>${h.par}, ${quand(h.le)}</span></p>
      ${possibles.has(h) && html`<button class="gestion__geste" type="button" data-defaire="${h.cible!}">${gestes[h.retour!.geste]}<span class="sr-only"> : ${h.texte}</span></button>`}</li>`)}</ul>` : vide('Chaque saisie laissera une ligne ici : qui, quoi, quand.'));
    zone('agenda-reglages', boutonsAgenda());
    $$<HTMLSelectElement>('[data-depuis]').forEach((s) => remplirListe(s, [suivant, ...[...c.mois].reverse()].map((m) => [m, `${majuscule(nomMois(m))}${m === c.courant ? ', ce mois-ci' : ''}`]), c.courant));
    $$<HTMLSelectElement>('[data-debut]').forEach((s) => { remplirListe(s, Array.from({ length: 24 }, (_, i) => moisVoisin(c.courant, -i)).map((m) => [m, majuscule(nomMois(m))])); s.value = etat.debut; });
    if (!charge) charger();
  });

  let charge = false;
  /** Le formulaire montre les réglages du logement choisi ; il n'est rempli qu'au choix, jamais pendant la frappe. */
  const charger = () => {
    charge = true;
    const { c } = app;
    const form = document.querySelector<HTMLFormElement>('[data-form="tarifs"]')!;
    const r = c.regle(logement);
    const t = enVigueur(r.tarifs, c.courant);
    const poser = (n: string, v: string) => ((form.elements.namedItem(n) as HTMLInputElement).value = v);
    form.querySelector('h3')!.textContent = `Tarifs, ${c.nom(logement)}`;
    poser('commission', enSaisie(t?.commission));
    for (const [cle] of PRIX) poser(cle, enSaisie(t?.[cle]));
    (form.elements.namedItem('dureeMenage') as HTMLSelectElement).innerHTML = pasDe15(300, 30).map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
    poser('dureeMenage', String(r.dureeMenage)); poser('dureeAccueil', String(r.dureeAccueil)); poser('consignes', r.consignes);
    poser('depuis', r.tarifs.length ? c.courant : app.vue.etat.debut);
  };
  surClic('regler', (l) => { logement = l; charger(); rendre(); document.getElementById('tar-commission')!.focus(); });
  formulaire('tarifs', ({ v, form, erreur }) => {
    const nombre = (n: string) => (v(n) === '' ? null : lireMontant(v(n)));
    const faux = ['commission', ...PRIX.map(([k]) => k as string)].find((n) => v(n) !== '' && nombre(n) === null);
    if (faux) return erreur(faux, faux === 'commission' ? 'Écrivez un pourcentage, par exemple 20.' : 'Écrivez un prix, par exemple 45 ou 7,50.');
    if ((nombre('commission') ?? 0) > 10_000) return erreur('commission', 'Écrivez un pourcentage entre 0 et 100.');
    const r = app.c.regle(logement);
    const tarif = { depuis: v('depuis'), commission: nombre('commission'), ...Object.fromEntries(PRIX.map(([k]) => [k, nombre(k)])) } as Tarif;
    const valeur: LogementRegle = { dureeMenage: Number(v('dureeMenage')), dureeAccueil: Number(v('dureeAccueil')), consignes: v('consignes'), tarifs: [...r.tarifs.filter((t) => t.depuis !== tarif.depuis), tarif] };
    if (agir({ ou: 'logements', cle: logement, valeur }, `${app.c.nom(logement)} : tarifs enregistrés, à partir de ${nomMois(tarif.depuis)}.`)) form.querySelector<HTMLElement>('[type=submit]')!.blur();
  });

  formulaire('personne', ({ v, form, erreur }) => {
    const heure = v('heure') === '' ? null : lireMontant(v('heure'));
    if (v('heure') !== '' && heure === null) return erreur('heure', 'Écrivez un prix, par exemple 14,50.');
    if (agir({ ou: 'equipe', cle: id(), valeur: { nom: v('nom'), role: v('role'), taux: heure === null ? [] : [{ depuis: app.vue.etat.debut, heure }] } }, `${v('nom')} est dans l’équipe.`)) form.reset();
  });
  surClic('parti', (k) => { const { parti, ...p } = app.vue.etat.equipe[k]; agir({ ou: 'equipe', cle: k, valeur: parti ? p : { ...p, parti: true } }, parti ? `${p.nom} est de retour dans l’équipe.` : `${p.nom} n’est plus proposé et n’a plus accès. Ses heures restent.`); });
  surClic('supprimer-personne', (k, b) => { if (confirmer(b)) agir({ ou: 'equipe', cle: k, valeur: null }, `${app.vue.etat.equipe[k].nom} n’est plus dans l’équipe et n’a plus accès.`); });
  surClic('supprimer-tarif', (v) => {
    const [l, depuis] = v.split('|');
    const r = app.c.regle(l);
    agir({ ou: 'logements', cle: l, valeur: { ...r, tarifs: r.tarifs.filter((t) => t.depuis !== depuis) } }, 'Tarif supprimé.');
  });
  surClic('defaire', (cible) => {
    const h = app.vue.etat.historique.find((x) => x.cible === cible)!;
    agir({ ou: 'historique', cle: cible, valeur: h.texte }, { supprimer: 'C’est supprimé.', retablir: 'C’est rétabli.', revenir: 'C’est revenu comme avant.' }[h.retour!.geste]);
  });
  formulaire('commun', ({ v, form, erreur }) => {
    const ttc = lireMontant(v('montant'));
    if (!ttc) return erreur('montant', 'Écrivez un montant, par exemple 19,99.');
    if (agir({ ou: 'communs', cle: id(), valeur: { libelle: v('libelle'), fournisseur: v('libelle'), compte: v('compte'), ttc, tva: v('tva') === 'oui', depuis: v('depuis') } }, `Frais communs : ${v('libelle')}, ${argent(ttc)} par mois.`)) form.reset();
  });
  surClic('arreter-commun', (k) => agir({ ou: 'communs', cle: k, valeur: { ...app.vue.etat.communs[k], jusqua: app.c.courant } }, 'Ces frais s’arrêtent après ce mois.'));
  surClic('retirer-commun', (k) => agir({ ou: 'communs', cle: k, valeur: null }, 'Frais supprimés de tous les mois.'));
  $$<HTMLSelectElement>('[data-debut]').forEach((s) => s.addEventListener('change', () => { if (!agir({ ou: 'reglages', cle: 'debut', valeur: s.value }, `Le suivi commence en ${nomMois(s.value)}.`)) s.value = app.vue.etat.debut; }));
  surClic('relever', async (_, b) => { const vue = await demander(b, () => app.source.synchroniser()); if (vue) { recevoir(vue); annoncer('Calendriers relevés.'); } });
  surClic('copie', () => telecharger(`sud-signature-espace-${app.vue.aujourdhui}.json`, JSON.stringify(app.vue.etat, null, 2), 'application/json'));
  surClic('sortir', () => void sortir());
}
