// Documents à imprimer ou à enregistrer en PDF : facture, relevé du propriétaire, synthèse des marges, récapitulatif.
import { duree } from '../lib/bilan';
import { sommer, type Comptes, type Feuille } from '../lib/gestion';
import { dateFacture, moisDeLAnnee, numeroFacture } from '../lib/gestion-exports';
import { compter, ecrire } from './calendrier';
import { html, type Morceau } from './gabarit';

export type Societe = { nom: string; adresse: string; capital: string; immatriculation: string };
export type Document = { titre: string; fichier: string; contenu: Morceau };

const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
/** « 1 234,56 € », toujours avec les centimes. */
export const argent = (c: number) => eur.format(c / 100).replace('-', '−');
export const pourcent = (n: number) => `${(n * 100).toFixed(1).replace('.', ',')} %`;
/** Commission, gardée en centièmes de pour cent : « 20 % », « 22,5 % ». */
export const enPourcent = (n: number) => `${String(n / 100).replace('.', ',')} %`;
export const nomMois = (m: string) => ecrire(`${m}-01`, { month: 'long', year: 'numeric' });
/** « de janvier 2027 », « d’avril 2027 » */
export const deMois = (m: string) => `${/^[aeiou]/.test(nomMois(m)) ? 'd’' : 'de '}${nomMois(m)}`;
export const majuscule = (t: string) => t[0].toUpperCase() + t.slice(1);
/** « 1er janvier », « 3 janv. » */
export const leJour = (d: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) => ecrire(d, options).replace(/(^|\s)1(?=\s)/, '$11er');

const feuille = (c: Comptes, s: Societe, titre: string, droite: Morceau, corps: Morceau) => html`
  <article class="papier" data-filigrane="${c.base.marque.nature}">
    <p class="papier__mention">${c.base.marque.mention}</p>
    <header class="papier__tete">
      <div><strong>${s.nom}</strong><br>${s.adresse}<br>SARL au capital de ${s.capital}, ${s.immatriculation || 'en cours d’immatriculation'}</div>
      <div>${droite}</div>
    </header>
    <h2>${titre}</h2>
    ${corps}
  </article>`;
const tableau = (entetes: string[], lignes: [...(string | number)[]][], pied: (string | number)[][] = []) => {
  const cellule = (v: string | number, i: number) => (i ? html`<td>${typeof v === 'number' ? argent(v) : v}</td>` : html`<th scope="row">${v}</th>`);
  return html`<table>
    <thead><tr>${entetes.map((e) => html`<th scope="col">${e}</th>`)}</tr></thead>
    <tbody>${lignes.map((l) => html`<tr>${l.map(cellule)}</tr>`)}</tbody>
    ${pied.length > 0 && html`<tfoot>${pied.map((l) => html`<tr>${l.map(cellule)}</tr>`)}</tfoot>`}
  </table>`;
};
const client = (c: Comptes, f: { logement: string }) => {
  const nom = c.proprietaires(f.logement).map((p) => p.nom).join(' et ');
  return html`<strong>${nom || 'Nom à compléter'}</strong>, propriétaire<br>${c.nom(f.logement)}${c.base.marque.prefixe && html`<br>Adresse de facturation à compléter`}`;
};
const provisoire = (f: Feuille) => (f.enCours ? html`<p><strong>Provisoire :</strong> le mois n’est pas terminé.</p>` : f.valide ? null : html`<p><strong>À relire :</strong> ce mois n’est pas encore validé.</p>`);

export function facture(c: Comptes, s: Societe, f: Feuille): Document {
  const { commission, menage, avances, tva, ttc } = f.facture;
  const numero = numeroFacture(c, f);
  const achats = f.pieces.filter((p) => p.refacturee);
  const taux = enPourcent(f.tarif.commission ?? 0);
  const nom = `${c.base.marque.facture} ${numero}`;
  return {
    titre: nom, fichier: numero.replace(c.base.marque.prefixe, `${c.base.marque.prefixe}facture-`),
    contenu: feuille(c, s, nom, client(c, f), html`
      <p>Émise le ${leJour(dateFacture(c, f))}, pour les prestations ${deMois(f.mois)}.</p>
      ${provisoire(f)}
      ${tableau(['Prestation', 'Détail', c.etat.tva ? 'Montant HT' : 'Montant'], [
        ['Commission de gestion', `${taux} de ${argent(f.revenus)} de revenus`, commission.ht],
        ['Ménage et linge', `${f.menagesFactures} × ${argent(f.tarif.menage ?? 0)}${c.etat.tva ? ' TTC' : ''}`, menage.ht],
        ...achats.map((a): [string, string, number] => [a.libelle, `Acheté pour votre compte le ${leJour(a.date)}, au prix payé`, a.ttc]),
      ], [
        ...(c.etat.tva ? [['TVA à 20 %', 'Sur la commission et le ménage', tva]] : []),
        ['Total à régler', `Dont ${argent(avances)} avancés pour vous`, ttc],
      ])}
      <p>${c.etat.tva ? 'TVA sur les encaissements ou les débits : à préciser avec le comptable.' : 'TVA non applicable, franchise en base.'}</p>
      <p class="papier__reste">À compléter avant une vraie facture : numéro SIREN et RCS, adresse du client, échéance et pénalités de retard, coordonnées bancaires${c.etat.tva ? ', numéro de TVA' : ', article de loi de la franchise de TVA'}.</p>`),
  };
}

export function releve(c: Comptes, s: Societe, f: Feuille): Document {
  const de = (p: string) => f.sejours.filter((x) => x.plateforme === p).reduce((n, x) => n + (x.montant ?? 0), 0);
  return {
    titre: `Relevé ${deMois(f.mois)}`, fichier: `${c.base.marque.prefixe}releve-${f.logement}-${f.mois}`,
    contenu: feuille(c, s, `Relevé ${deMois(f.mois)}`, client(c, f), html`
      ${provisoire(f)}
      <p>${compter(f.nuits, 'nuit')} en ${compter(f.sejours.length, 'séjour')}, ${compter(f.menages, 'ménage')}, ${duree(f.minutes.menage + f.minutes.accueil + f.minutes.entretien)} de travail pour votre logement.</p>
      ${tableau(['Séjour', 'Nuits', 'Plateforme', 'Versé'], f.sejours.map((x) => [`Du ${leJour(x.arrivee, { day: 'numeric', month: 'short' })} au ${leJour(x.depart, { day: 'numeric', month: 'short' })}`, String(x.nuits), x.plateforme, x.montant ?? 'à saisir']))}
      ${tableau(['Résumé du mois', 'Montant'], [
        ['Versé par Airbnb', de('Airbnb')], ['Versé par Booking.com', de('Booking.com')], ...(de('Autre') ? [['Autres réservations', de('Autre')] as [string, number]] : []), ['Total versé', f.revenus],
        ['Commission de gestion', -f.facture.commission.ttc], ['Ménage et linge', -f.facture.menage.ttc], ['Achats avancés pour vous', -f.facture.avances],
      ], [['Il vous reste', f.revenus - f.facture.ttc]])}
      <p>Les revenus sont versés directement par Airbnb et Booking.com sur votre compte : Sud Signature ne les encaisse pas.</p>`),
  };
}

export function synthese(c: Comptes, s: Societe, mois: string): Document {
  const colonnes = [...c.base.logements.map((l) => sommer(c, [mois], l.id)), sommer(c, [mois])];
  const t = colonnes.at(-1)!;
  const ligne = (nom: string, lire: (x: (typeof colonnes)[number]) => number | string): (string | number)[] => [nom, ...colonnes.map(lire)];
  return {
    titre: `Marges ${deMois(mois)}`, fichier: `${c.base.marque.prefixe}marges-${mois}`,
    contenu: feuille(c, s, `Marges ${deMois(mois)}`, html`Document interne,<br>réservé à Théo et Kevin`, html`
      ${mois === c.aujourdhui.slice(0, 7) && html`<p><strong>Provisoire :</strong> le mois n’est pas terminé.</p>`}
      ${tableau(['Montants hors taxes', ...c.base.logements.map((l) => l.nom), 'Ensemble'], [
        ligne('Commission de gestion', (x) => x.commission), ligne('Ménage et linge facturés', (x) => x.menage), ligne('Facturé', (x) => x.ca),
        ...t.parType.map(({ type }) => ligne(type, (x) => -(x.parType.find((p) => p.type === type)?.ht ?? 0))),
        ligne('Marge', (x) => x.marge), ligne('Taux de marge', (x) => pourcent(x.taux)), ligne('Marge par séjour', (x) => x.parSejour),
      ])}
      ${tableau(['Résultat', 'Montant'], [['Marge des logements', t.marge], ...c.communsDe(mois).map((p): [string, number] => [p.libelle, -p.ht])], [['Résultat, avant rémunération et impôts', t.resultat]])}
      <p>${duree(t.minutes)} de travail de Théo et Kevin, soit ${argent(t.parHeure)} de résultat par heure. ${c.etat.tva ? `TVA à reverser : ${argent(t.tvaDue)}.` : 'Sans TVA : franchise en base.'}</p>`),
  };
}

/** `valides` : seulement les mois validés, pour ce que le propriétaire ouvre lui-même. */
export function recapitulatif(c: Comptes, s: Societe, logement: string, mois: string, valides = false): Document {
  const fs = moisDeLAnnee(c, mois).map((m) => c.feuille(logement, m)).filter((f) => !valides || f.valide);
  const annee = mois.slice(0, 4);
  const t = (lire: (f: Feuille) => number) => fs.reduce((n, f) => n + lire(f), 0);
  const colonnes: ((f: Feuille) => number)[] = [(f) => f.revenus, (f) => f.facture.commission.ttc, (f) => f.facture.menage.ttc, (f) => f.facture.avances, (f) => f.revenus - f.facture.ttc];
  return {
    titre: `Année ${annee}`, fichier: `${c.base.marque.prefixe}annee-${annee}-${logement}`,
    contenu: feuille(c, s, `Récapitulatif ${annee}`, client(c, { logement }), html`
      <p>${fs.length > 1 ? `De ${nomMois(fs[0].mois)} à ${nomMois(fs.at(-1)!.mois)}`.replace(/^De (?=[aeiou])/, 'D’') : majuscule(nomMois(fs[0].mois))} : ${compter(t((f) => f.nuits), 'nuit')} en ${compter(t((f) => f.sejours.length), 'séjour')}.</p>
      ${tableau(['Mois', 'Revenus de location', 'Commission', 'Ménage et linge', 'Achats', 'Reste'],
        fs.map((f) => [majuscule(ecrire(`${f.mois}-01`, { month: 'long' })), ...colonnes.map((lire) => lire(f))]), [['Total', ...colonnes.map(t)]])}
      <p>Pour préparer la déclaration des revenus de location, avec les relevés annuels d’Airbnb et de Booking.com.</p>`),
  };
}
