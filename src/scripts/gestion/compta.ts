// Onglet « Comptabilité » : contrôle du mois, documents à imprimer, fichiers pour le comptable.
import { sommer } from '../../lib/gestion';
import { dossierDuMois, ecritures, fichier } from '../../lib/gestion-exports';
import { zipper } from '../../lib/zip';
import { html, poser } from '../gabarit';
import { argent, facture, recapitulatif, releve, synthese, type Document, type Societe } from '../gestion-documents';
import { $, $$, agir, app, dessiner, surClic, telecharger, zone } from './noyau';
import { vue } from './mois';

export function brancherCompta(societe: Societe) {
  dessiner(() => {
  const { c } = app;
  $$<HTMLInputElement>('[name=tva]').forEach((r) => (r.checked = (r.value === 'oui') === c.etat.tva));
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
  ${vue.mois === c.courant ? html`<p class="gestion__note">Mois en cours : les documents porteront la mention « Provisoire ».</p>` : reste.length > 0 && html`<p class="gestion__note">${reste.map((f) => c.nom(f.logement)).join(' et ')} : ce mois reste à valider, les chiffres peuvent encore bouger.</p>`}`);
  });
  $$<HTMLInputElement>('[name=tva]').forEach((r) => r.addEventListener('change', () => agir({ ou: 'reglages', cle: 'tva', valeur: r.value === 'oui' }, r.value === 'oui' ? 'TVA à 20 % appliquée partout : marges, factures et écritures.' : 'Pas de TVA : marges, factures et écritures sont à jour.')));

  // Documents : aperçu à l'écran, puis impression ou PDF par le navigateur.
  const boite = $<HTMLDialogElement>('dialog');
  let ouvert: Document;
  let bouton: HTMLElement | null = null;
  const ouvrirDocument = (nom: string, logement: string) => {
    const { c } = app;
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

  surClic('ouvrir', (nom, b) => { bouton = b; ouvrirDocument(nom, b.dataset.logement ?? ''); });
  surClic('fermer', () => boite.close());
  surClic('imprimer', imprimer);
  surClic('fichier', (nom, b) => { const f = fichier[nom as keyof typeof fichier](app.c, b.closest('#vue-menages') ? vue.heures : vue.mois); telecharger(f.nom, f.texte, 'text/csv;charset=utf-8'); });
  surClic('dossier', () => telecharger(`${app.c.base.marque.prefixe}dossier-comptable-${vue.mois}.zip`, zipper(dossierDuMois(app.c, vue.mois)), 'application/zip'));
}
