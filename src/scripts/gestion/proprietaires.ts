// Onglet « Propriétaires » : qui ils sont, leur lien, les accords demandés et les documents déposés.
import { html } from '../gabarit';
import { argent } from '../gestion-documents';
import { etatAcces, gestesAcces, lienCree } from './acces';
import { alleger, MONTANT_FAUX } from './saisies';
import { $$, agir, annoncer, app, confirmer, demander, dessiner, enListe, formulaire, id, jours, lireMontant, recevoir, surClic, vide, zone } from './noyau';
import { nomsProprietaires } from './mois';

export function brancherProprietaires() {
  dessiner(() => {
    const { c, vue: { etat, base } } = app;
    const liste = Object.entries(etat.proprietaires);
    zone('acces', liste.length ? html`<ul class="lignes" role="list" data-acces>${liste.map(([k, p]) => html`
      <li class="ligne"><p><strong>${p.nom}</strong><span>${enListe(p.logements.map(c.nom))}</span>${(p.email || p.telephone) && html`<span>${[p.email, p.telephone].filter(Boolean).join(', ')}</span>`}<span data-etat-acces>${etatAcces('proprietaire', k)}</span></p>
        <div class="gestion__gestes">${gestesAcces('proprietaire', k, p.nom)}<button class="gestion__geste" type="button" data-modifier-proprietaire="${k}">Modifier<span class="sr-only"> ${p.nom}</span></button></div>${lienCree('proprietaire', k, p.nom)}</li>`)}</ul>`
      : vide('Aucun propriétaire pour l’instant. Ajoutez le premier ci-dessous.'));
    const accords = Object.entries(etat.accords).sort(([, a], [, b]) => Number(Boolean(a.reponse)) - Number(Boolean(b.reponse)));
    zone('accords', accords.length ? html`<ul class="lignes lignes--serrees" role="list" data-accords>${accords.map(([k, a]) => html`<li class="ligne"><p><strong>${a.objet}, ${argent(a.montant)}</strong><span>${c.nom(a.logement)}, ${a.reponse ? `${a.reponse.oui ? 'accepté' : 'refusé'} par ${a.reponse.par}` : `en attente de ${nomsProprietaires(a.logement)}`}</span></p>
      <button class="gestion__geste" type="button" data-retirer-accord="${k}">Supprimer<span class="sr-only"> ${a.objet}</span></button></li>`)}</ul>` : vide('Aucune demande en attente.'));
    const dates = Object.entries(etat.demandes).sort(([, a], [, b]) => (a.du < b.du ? 1 : -1)).slice(0, 30);
    const suite = { attente: 'à fermer sur Airbnb et Booking.com', faite: 'fermées sur Airbnb et Booking.com', refusee: 'refusées' };
    zone('dates', dates.length ? html`<div class="bloc"><h3>Dates gardées par les propriétaires</h3><ul class="lignes lignes--serrees" role="list" data-dates>${dates.map(([k, d]) => html`<li class="ligne"><p><strong>${c.nom(d.logement)}, du ${jours(d.du, true)} au ${jours(d.au, true)}</strong><span>${d.par ? `Demandées par ${d.par}, ` : ''}${suite[d.etat]}</span></p>
      <button class="gestion__geste" type="button" data-supprimer-dates="${k}">Supprimer<span class="sr-only"> les dates du ${jours(d.du, true)}</span></button></li>`)}</ul></div>` : html``);
    const docs = Object.entries(etat.documents).sort(([, a], [, b]) => ((a.le ?? '') < (b.le ?? '') ? 1 : -1));
    zone('depots', docs.length ? html`<h3>Documents déposés</h3><ul class="lignes lignes--serrees" role="list" data-documents>${docs.map(([k, d]) => html`<li class="ligne"><p><strong>${d.nom}</strong><span>${c.nom(d.logement)}${d.le ? `, le ${jours(d.le.slice(0, 10), true)}` : ''}</span></p>
      <div class="gestion__gestes">${!app.source.exemple && html`<a class="gestion__geste" href="/api/espace/fichier/${k}" target="_blank" rel="noopener">Ouvrir<span class="sr-only"> ${d.nom}</span></a>`}<button class="gestion__geste" type="button" data-retirer-document="${k}">Supprimer<span class="sr-only"> ${d.nom}</span></button></div></li>`)}</ul>` : html``);
    $$('[data-cases-logements]').forEach((f) => { if (!f.childElementCount) f.innerHTML = base.logements.map((l) => `<label class="choix"><input type="checkbox" name="logements" value="${l.id}" ${base.logements.length === 1 ? 'checked' : ''} aria-describedby="pro-logements-erreur" /> ${l.nom}</label>`).join(''); });
  });

  formulaire('proprietaire', ({ v, tous, form, erreur }) => {
    if (v('email') && !/^\S+@\S+\.\S+$/.test(v('email'))) return erreur('email', 'Écrivez une adresse complète, par exemple prenom@exemple.fr.');
    if (!tous('logements').length) return erreur('logements', 'Choisissez au moins un logement.');
    const nouveau = !v('cle');
    const valeur = { nom: v('nom'), email: v('email'), telephone: v('telephone'), logements: tous('logements') };
    if (!agir({ ou: 'proprietaires', cle: v('cle') || id(), valeur }, nouveau ? `${v('nom')} est dans la liste. Créez son lien quand vous voulez.` : `${v('nom')} : c’est à jour.`)) return;
    vider(form);
  });
  const vider = (form: HTMLFormElement) => {
    form.reset();
    (form.elements.namedItem('cle') as HTMLInputElement).value = '';
    form.querySelector('h3')!.textContent = 'Ajouter un propriétaire';
    form.querySelector<HTMLElement>('[data-retirer-proprietaire]')!.hidden = true;
  };
  surClic('modifier-proprietaire', (k) => {
    const p = app.vue.etat.proprietaires[k];
    const form = document.querySelector<HTMLFormElement>('[data-form="proprietaire"]')!;
    vider(form);
    for (const [champ, valeur] of [['cle', k], ['nom', p.nom], ['email', p.email], ['telephone', p.telephone]]) (form.elements.namedItem(champ) as HTMLInputElement).value = valeur;
    form.querySelectorAll<HTMLInputElement>('[name=logements]').forEach((x) => (x.checked = p.logements.includes(x.value)));
    form.querySelector('h3')!.textContent = `Modifier ${p.nom}`;
    form.querySelector<HTMLElement>('[data-retirer-proprietaire]')!.hidden = false;
    (form.elements.namedItem('nom') as HTMLElement).focus();
  });
  surClic('retirer-proprietaire', (_, b) => {
    const form = b.closest('form')!;
    const k = (form.elements.namedItem('cle') as HTMLInputElement).value;
    if (confirmer(b) && agir({ ou: 'proprietaires', cle: k, valeur: null }, `${app.vue.etat.proprietaires[k].nom} n’est plus dans la liste et n’a plus accès.`)) vider(form);
  });
  formulaire('accord', ({ v, form, erreur }) => {
    const montant = lireMontant(v('montant'));
    if (!montant) return erreur('montant', MONTANT_FAUX);
    if (agir({ ou: 'accords', cle: id(), valeur: { logement: v('logement'), objet: v('objet'), montant } }, `Demande enregistrée : ${v('objet')}, ${argent(montant)}. ${nomsProprietaires(v('logement'))} peut répondre dans son espace.`)) form.reset();
  });
  surClic('retirer-accord', (k) => agir({ ou: 'accords', cle: k, valeur: null }, 'Demande supprimée.'));
  surClic('supprimer-dates', (k) => {
    const d = app.vue.etat.demandes[k];
    agir({ ou: 'demandes', cle: k, valeur: null }, d.etat === 'faite' && d.au >= app.vue.aujourdhui ? 'Dates supprimées. Pour les relouer, rouvrez-les sur Airbnb et Booking.com.' : 'Dates supprimées.');
  });
  formulaire('depot', async ({ v, form, bouton }) => {
    const f = form.querySelector<HTMLInputElement>('input[type=file]')!.files![0];
    const vue = await demander(bouton, async () => app.source.deposer(await alleger(f), 'document', v('logement')));
    if (!vue || 'id' in vue) return;
    recevoir(vue);
    annoncer(`${f.name} est ajouté.${app.source.exemple ? ' Dans cet exemple, le fichier reste sur votre appareil.' : ' Le propriétaire le voit dans son espace.'}`);
    form.reset();
  });
  surClic('retirer-document', (k, b) => { if (confirmer(b)) agir({ ou: 'documents', cle: k, valeur: null }, 'Document supprimé, et fichier effacé.', { annulable: false }); });
}
