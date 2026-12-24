// Vrai espace propriétaire (src/components/EspaceProprietaire.astro). Le serveur n'envoie que ses logements, et les
// montants des seuls mois validés : ici, on ne fait que mettre en forme.
import { bilanDe, duree } from '../lib/bilan';
import type { Periode } from '../lib/calendrier';
import { sejoursRetenus } from '../lib/gestion';
import { compter, decalerMois, enClair, monterCalendrier, phraseSejour } from './calendrier';
import { html, poser, type Morceau } from './gabarit';
import { argent, deMois, leJour, nomMois, recapitulatif, releve, type Societe } from './gestion-documents';
import { $, agir, app, dessiner, id, ouvrir, panne, racine, sortir, surClic } from './gestion/noyau';
import { reelle } from './gestion/source';
import { monterPapier } from './papier';
import { choisirLogement, expliquer, listerVenues, situer, venueDe, type Venue } from './planning';
import { monterTableau } from './tableau';

const donnees = JSON.parse($('[data-donnees]').textContent!) as { societe: Societe; whatsapp: string };
const icones = $<HTMLTemplateElement>('[data-icones]').content;
/** Écrit, puis pose les icônes demandées par `data-icone`. */
const ecrireDans = (ou: Element, quoi: Morceau) => {
  poser(ou, quoi);
  for (const el of ou.querySelectorAll<HTMLElement>('[data-icone]')) el.append(icones.querySelector(`[data-nom="${el.dataset.icone}"]`)!.firstElementChild!.cloneNode(true));
};
const papier = monterPapier();
type DateGardee = Venue & { cle: string; etat: 'attente' | 'faite' | 'refusee' };

function monterLogement(panneau: HTMLElement, logement: string) {
  const dans = <T extends HTMLElement>(s: string) => panneau.querySelector<T>(s)!;
  const sejours = (): Venue[] => sejoursRetenus(app.vue.etat, logement).map((s) => ({ du: s.arrivee, au: s.depart, plateforme: s.plateforme }));
  const gardees = (): DateGardee[] => Object.entries(app.vue.etat.demandes).filter(([, d]) => d.logement === logement).map(([cle, d]) => ({ cle, du: d.du, au: d.au, etat: d.etat }));
  const prises = () => [...sejours(), ...gardees().filter((d) => d.etat !== 'refusee')].sort((a, b) => (a.du < b.du ? -1 : 1));
  const venue = (nuit: string) => venueDe(nuit, prises()) as Venue & Partial<DateGardee>;

  // Tableau de bord : remonté à neuf quand un mois vient d'être validé.
  const [cadre, modele] = [dans('[data-chiffres]'), dans('.tableau').cloneNode(true)];
  let bilansVus = '';
  const tableauDeBord = () => {
    const { c } = app;
    const premier = `${c.courant}-01`;
    const bilans = Array.from({ length: 7 }, (_, i) => c.feuille(logement, decalerMois(premier, i - 7).slice(0, 7))).map((f) => (f?.valide ? bilanDe(f) : null));
    // Le premier des sept ne sert qu'à comparer.
    const vide = bilans.slice(1).every((b) => !b);
    cadre.hidden = vide;
    dans('[data-sans-chiffres]').hidden = !vide;
    if (!vide && JSON.stringify(bilans) !== bilansVus) {
      const neuf = modele.cloneNode(true) as HTMLElement;
      cadre.replaceChildren(neuf);
      monterTableau(neuf, bilans);
      bilansVus = JSON.stringify(bilans);
    }
    // Même règle que le tableau de bord : un séjour compte dans le mois de son départ.
    const duMois = sejoursRetenus(app.vue.etat, logement).filter((s) => s.depart.startsWith(c.courant));
    const nuits = duMois.reduce((n, s) => n + s.nuits, 0);
    dans('[data-ce-mois]').textContent = `${nomMois(c.courant).replace(/ .*/, '').replace(/^./, (l) => l.toUpperCase())}\u00a0: ${nuits ? `${compter(nuits, 'nuit')} réservée${nuits > 1 ? 's' : ''}, en ${compter(duMois.length, 'séjour')}. Les montants s’ajouteront une fois le mois terminé et validé.` : 'pas encore de nuit réservée.'}`;
  };

  // Planning : une date libre se demande, Théo et Kevin la ferment sur les plateformes.
  const garder = dans<HTMLButtonElement>('[data-garder]');
  let choix: Periode | undefined;
  let prisesVues = JSON.stringify(prises());
  let dire: string | undefined;
  const calendrier = monterCalendrier({
    racine: dans('.cal'), periodes: prises(),
    mot: (nuit) => (venue(nuit).plateforme ? 'réservé' : venue(nuit).etat === 'faite' ? 'vos dates' : 'vos dates, demandées'),
    nature: (nuit) => (venue(nuit).plateforme ? 'voyageurs' : 'proprietaire'),
    expliquer: (nuit) => expliquer(venue(nuit), venue(nuit).etat === 'faite' ? undefined : 'Vos dates, demandées à Théo et Kevin.'),
    consigne: 'Touchez un séjour pour le détail, ou une date libre pour la demander.',
    auChoix: (du, au) => { choix = au ? { du, au } : undefined; garder.hidden = !choix; },
  });
  garder.addEventListener('click', () => {
    if (!choix) return;
    dire = 'Demande envoyée. Théo et Kevin ferment ces dates, puis vous le confirment ici.';
    agir({ ou: 'demandes', cle: id(), valeur: { logement, ...choix, note: '' } }, 'Demande envoyée à Théo et Kevin.');
    dire = undefined;
  });
  const planning = () => {
    const { aujourdhui } = app.vue;
    const maintenant = JSON.stringify(prises());
    if (maintenant !== prisesVues) { prisesVues = maintenant; calendrier.definir(prises(), dire); }
    // Une demande sans réponse n'est pas encore une venue.
    const venues = prises().filter((p) => p.plateforme || (p as DateGardee).etat === 'faite');
    racine.querySelector(`[data-situation="${logement}"]`)!.textContent = situer(venues, aujourdhui);
    listerVenues(dans('[data-a-venir]'), venues, aujourdhui);
    if (!venues.some((p) => p.au >= aujourdhui)) poser(dans('[data-a-venir]'), html`<li class="a-venir__vide">Aucune arrivée prévue pour l’instant.</li>`);
    const miennes = gardees().filter((d) => d.au >= aujourdhui).sort((a, b) => (a.du < b.du ? -1 : 1));
    dans('.panneau__mes-dates').hidden = !miennes.length;
    const suite = { attente: 'Demande envoyée, en attente de Théo et Kevin.', faite: 'Fermées aux voyageurs sur Airbnb et Booking.com.', refusee: 'Pas possible cette fois. Parlez-en avec Théo.' };
    poser(dans('[data-mes-dates]'), html`${miennes.map((d) => html`<li><span>${phraseSejour(d.du, d.au)}<small>${suite[d.etat]}</small></span>
      <span class="panneau__gestes">${d.etat !== 'faite' && html`<a href="${donnees.whatsapp}?text=${encodeURIComponent(`Bonjour Théo, j’aimerais garder ${app.c.nom(logement)} du ${enClair(d.du)} au ${enClair(d.au)}.`)}" target="_blank" rel="noopener">${d.etat === 'attente' ? 'Prévenir Théo sur WhatsApp' : 'Écrire à Théo'}</a>
      <button type="button" data-retirer-date="${d.cle}">Retirer<span class="sr-only"> la demande du ${enClair(d.du)}</span></button>`}</span></li>`)}`);
  };

  const accords = () => {
    const tous = Object.entries(app.vue.etat.accords).filter(([, a]) => a.logement === logement).sort(([, a], [, b]) => (a.le! < b.le! ? 1 : -1));
    const attendus = tous.filter(([, a]) => !a.reponse);
    racine.querySelector<HTMLElement>(`[data-attend="${logement}"] a`)!.hidden = !attendus.length;
    dans('.accord h2').textContent = attendus.length ? 'Votre accord est attendu' : 'Vos accords';
    poser(dans('[data-accords]'), tous.length ? html`<ul role="list">${tous.map(([cle, a]) => html`<li>${a.reponse
      ? html`<div class="accord__fait"><p><strong>${a.reponse.oui ? 'Accord donné' : 'Refusé'}</strong> : ${a.objet}, ${argent(a.montant)}${a.reponse.le && `, le ${leJour(a.reponse.le.slice(0, 10))}`}.</p><button type="button" class="accord__geste" data-revenir="${cle}">Changer ma réponse<span class="sr-only"> : ${a.objet}</span></button></div>`
      : html`<div class="accord__demande"><p class="accord__titre">${a.objet}, ${argent(a.montant)}</p><p>Rien n’est engagé sans votre réponse.</p>
        <div class="accord__actions"><button type="button" class="bouton" data-accorder="${cle}">Donner mon accord<span class="sr-only"> : ${a.objet}</span></button><button type="button" class="bouton bouton--clair" data-refuser="${cle}">Refuser<span class="sr-only"> : ${a.objet}</span></button></div></div>`}</li>`)}</ul>` : html`<p>Rien n’attend votre accord en ce moment.</p>`);
  };

  const carnet = () => {
    const { c, vue: { etat } } = app;
    const feuilles = c.feuilles(c.mois).filter((f) => f.logement === logement);
    const temps = (m: number) => (m ? `, ${duree(m)}` : '');
    const lignes = [
      ...feuilles.flatMap((f) => f.sejours).filter((s) => s.fait && !s.fait.aucun).map((s) => ({ date: s.depart, icone: 'menage', titre: 'Ménage et linge', detail: `Après le départ des voyageurs${temps(s.fait!.minutes)}.`, fichier: '' })),
      ...feuilles.flatMap((f) => f.hors).map((h) => ({ date: h.date, icone: 'menage', titre: h.libelle, detail: `Fait${temps(h.minutes)}.`, fichier: '' })),
      ...Object.values(etat.temps).filter((t) => t.logement === logement && t.quoi === 'entretien').map((t) => ({ date: t.date, icone: 'cle', titre: t.detail || 'Entretien', detail: `Entretien${temps(t.minutes)}.`, fichier: '' })),
      ...Object.values(etat.depenses).filter((d) => d.logement === logement).map((d) => ({ date: d.date, icone: 'depenses', titre: d.libelle, detail: `Acheté pour vous, ${argent(d.ttc)}.`, fichier: d.fichier ?? '' })),
    ].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 10);
    ecrireDans(dans('[data-carnet]'), lignes.length ? html`${lignes.map((l) => html`<li><span class="carnet__icone" aria-hidden="true" data-icone="${l.icone}"></span><div><h3>${l.titre}</h3><p>${l.detail}${l.fichier && html` <a href="/api/espace/fichier/${l.fichier}" target="_blank" rel="noopener">Voir le ticket<span class="sr-only"> : ${l.titre}</span></a>`}</p></div><time datetime="${l.date}">${enClair(l.date)}</time></li>`)}` : html`<li class="carnet__vide">Les ménages, l’entretien et les achats faits chez vous s’ajouteront ici.</li>`);
  };

  const documents = () => {
    const { c, vue: { etat } } = app;
    const valides = c.mois.filter((m) => c.feuille(logement, m)?.valide).reverse();
    const annees = [...new Set(valides.map((m) => m.slice(0, 4)))];
    const deposes = Object.entries(etat.documents).filter(([, d]) => d.logement === logement).sort(([, a], [, b]) => (a.le! < b.le! ? 1 : -1));
    ecrireDans(dans('[data-documents]'), valides.length || deposes.length ? html`
      ${valides.slice(0, 12).map((m) => html`<li><span data-icone="etude"></span><button type="button" data-releve="${logement}|${m}">Relevé ${deMois(m)}</button></li>`)}
      ${annees.map((a) => html`<li><span data-icone="etude"></span><button type="button" data-annee="${logement}|${valides.find((m) => m.startsWith(a))!}">Récapitulatif ${a}</button></li>`)}
      ${deposes.map(([cle, d]) => html`<li><span data-icone="etude"></span><a href="/api/espace/fichier/${cle}" target="_blank" rel="noopener">${d.nom}</a></li>`)}` : html`<li>Vos relevés et vos documents se rangeront ici.</li>`);
  };
  return () => { tableauDeBord(); planning(); accords(); carnet(); documents(); };
}

let logements: (() => void)[] | undefined;
dessiner(() => {
  logements ??= (() => {
    const miens = app.vue.base.logements.map((l) => l.id);
    const lire = (el: HTMLElement) => el.dataset.panneau ?? el.dataset.situation ?? el.dataset.photo ?? el.dataset.attend ?? el.querySelector<HTMLInputElement>('input[name=logement]')?.value;
    for (const el of racine.querySelectorAll<HTMLElement>('[data-panneau], [data-situation], [data-photo], [data-attend], .espace__logements label')) if (!miens.includes(lire(el)!)) el.remove();
    const premier = racine.querySelector<HTMLInputElement>('input[name=logement]');
    if (premier) premier.checked = true;
    $('.espace__logements').hidden = miens.length < 2;
    choisirLogement();
    return miens.map((m) => monterLogement(racine.querySelector<HTMLElement>(`[data-panneau="${m}"]`)!, m));
  })();
  logements.forEach((f) => f());
});

surClic('retirer-date', (cle) => agir({ ou: 'demandes', cle, valeur: null }, 'Demande retirée.', { annulable: false }));
surClic('accorder', (cle) => agir({ ou: 'accords', cle, valeur: { oui: true } }, 'Accord donné. Théo et Kevin le voient.'));
surClic('refuser', (cle) => agir({ ou: 'accords', cle, valeur: { oui: false } }, 'C’est refusé. Théo et Kevin le voient.'));
surClic('revenir', (cle) => agir({ ou: 'accords', cle, valeur: null }, 'Votre réponse est retirée. Vous pouvez en donner une autre.', { annulable: false }));
surClic('releve', (v, b) => { const [l, m] = v.split('|'); papier(releve(app.c, donnees.societe, app.c.feuille(l, m)), b); });
surClic('annee', (v, b) => { const [l, m] = v.split('|'); papier(recapitulatif(app.c, donnees.societe, l, m, true), b); });
surClic('sortir', () => void sortir());
ouvrir(reelle).catch(panne);
