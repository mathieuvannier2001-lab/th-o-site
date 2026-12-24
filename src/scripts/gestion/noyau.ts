// Ce que tous les onglets partagent : les données du moment, une façon d'enregistrer, d'annuler, d'annoncer et de dessiner.
import { appliquer, Refus, type Action } from '../../lib/actions';
import { duree } from '../../lib/bilan';
import { monterComptes, type Comptes } from '../../lib/gestion';
import { html, poser, type Morceau } from '../gabarit';
import { leJour } from '../gestion-documents';
import { ADRESSES, contexteDe, NOMS_ESPACES, SansReseau, type Source, type Vue } from './source';

export const racine = document.querySelector<HTMLElement>('[data-espace]')!;
export const $ = <T extends HTMLElement>(s: string) => racine.querySelector<T>(s)!;
export const $$ = <T extends HTMLElement>(s: string) => [...racine.querySelectorAll<T>(s)];

/** L'espace tel qu'on le voit, saisies en route comprises, et les comptes qui en découlent. */
export const app = {} as { vue: Vue; c: Comptes; source: Source };
const dessins: (() => void)[] = [];
export const dessiner = (f: () => void) => dessins.push(f);
export function rendre() {
  const actif = document.activeElement?.id;
  dessins.forEach((f) => f());
  if (actif && document.activeElement?.id !== actif) document.getElementById(actif)?.focus({ preventScroll: true });
}

// Annonce en bas de l'écran, avec de quoi revenir en arrière.
const annonce = document.querySelector<HTMLElement>('[data-annonce]')!;
const boutonAnnuler = annonce.querySelector<HTMLElement>('[data-annuler]')!;
let inverses: Action[] = [];
export function annoncer(texte: string, { annulable = false, erreur = false } = {}) {
  annonce.hidden = false;
  annonce.toggleAttribute('data-erreur', erreur);
  annonce.querySelector('p')!.textContent = texte;
  boutonAnnuler.hidden = !annulable;
}
boutonAnnuler.addEventListener('click', () => { void agir(inverses, 'C’est annulé.', { annulable: false }); });
annonce.querySelector('[data-fermer-annonce]')!.addEventListener('click', () => (annonce.hidden = true));

// Saisies en route. Tant qu'elles n'ont pas été reçues, elles restent sur l'appareil, même page fermée.
type Envoi = { actions: Action[]; qui: string };
const CLE = `ss-espace-attente-${racine.dataset.espace}`;
let attente: Envoi[] = [];
let serveur: Vue;
let enRoute = false;
const noter = () => {
  if (app.source.exemple) return;
  try { if (attente.length) localStorage.setItem(CLE, JSON.stringify(attente)); else localStorage.removeItem(CLE); } catch { /* stockage refusé : la page garde tout tant qu'elle est ouverte */ }
  const bandeau = racine.querySelector<HTMLElement>('[data-attente]');
  if (!bandeau) return;
  bandeau.hidden = !attente.length || enRoute;
  bandeau.textContent = attente.length > 1 ? `Pas de réseau : ${attente.length} saisies gardées sur cet appareil. Elles partiront toutes seules.` : 'Pas de réseau : votre saisie est gardée sur cet appareil. Elle partira toute seule.';
};

/** Nouvel état reçu : les saisies encore en route sont reposées dessus. */
export function recevoir(vue: Vue) {
  serveur = vue;
  let etat = vue.etat;
  for (const e of attente) try { etat = appliquer(etat, e.actions, contexteDe(vue)).etat; } catch { /* sera refusée, et dite, à l'envoi */ }
  app.vue = { ...vue, etat };
  app.c = monterComptes(vue.base, etat, vue.aujourdhui);
  $$('[data-prenom]').forEach((el) => { el.textContent = ` ${vue.nom}`; });
  $$('[data-autres]').forEach((el) => { el.hidden = !vue.autres?.length; poser(el, html`${(vue.autres ?? []).map((r) => html`<a href="${ADRESSES[r]}">${NOMS_ESPACES[r]}</a>`)}`); });
  rendre();
}

async function envoyer() {
  if (enRoute) return;
  enRoute = true;
  while (attente.length) {
    const [e] = attente;
    try {
      const vue = await app.source.agir(e.actions);
      attente = attente.slice(1);
      recevoir(vue);
    } catch (x) {
      if (x instanceof SansReseau) break;
      attente = attente.slice(1);
      recevoir(await app.source.lire().catch(() => serveur));
      annoncer(x instanceof Refus ? x.message : 'Cette saisie n’a pas été enregistrée.', { erreur: true });
    }
    noter();
  }
  enRoute = false;
  noter();
}

/** Enregistre. La page change tout de suite ; un refus s'explique et ne change rien. */
export function agir(quoi: Action | Action[], message: string, { annulable = true, muet = false } = {}): boolean {
  const actions = [quoi].flat();
  try {
    const { etat, inverses: retour } = appliquer(app.vue.etat, actions, contexteDe(app.vue));
    inverses = retour;
    attente.push({ actions, qui: app.vue.qui });
    app.vue = { ...app.vue, etat };
    app.c = monterComptes(app.vue.base, etat, app.vue.aujourdhui);
  } catch (e) {
    if (!(e instanceof Refus)) throw e;
    annoncer(e.message, { erreur: true });
    return false;
  }
  // Une saisie muette (un montant) retire l'annonce d'avant : son « Annuler » ne la concernerait plus.
  if (muet) annonce.hidden = true; else annoncer(message, { annulable });
  rendre();
  if (annulable && !muet && document.activeElement === document.body) boutonAnnuler.focus({ preventScroll: true });
  void envoyer();
  return true;
}

/** Une demande qui attend sa réponse (lien, fichier, relevé) : le bouton se tait pendant ce temps. */
export async function demander<T>(bouton: HTMLElement | null, faire: () => Promise<T>): Promise<T | undefined> {
  bouton?.setAttribute('aria-busy', 'true');
  if (bouton instanceof HTMLButtonElement) bouton.disabled = true;
  try { return await faire(); } catch (e) {
    annoncer(e instanceof Refus ? e.message : e instanceof SansReseau ? 'Pas de réseau pour l’instant. Réessayez dans un moment.' : 'Cela n’a pas marché. Réessayez dans un moment.', { erreur: true });
  } finally {
    bouton?.removeAttribute('aria-busy');
    if (bouton instanceof HTMLButtonElement) bouton.disabled = false;
  }
}

export async function ouvrir(source: Source): Promise<void> {
  app.source = source;
  const vue = await source.lire();
  // Chacun son écran : un lien de propriétaire n'ouvre pas la gestion, et l'inverse.
  if (vue.role !== racine.dataset.espace) { location.replace(ADRESSES[vue.role]); return new Promise(() => {}); }
  if (!source.exemple) {
    // Les saisies d'une autre personne passée sur cet appareil ne partent pas en son absence.
    try { attente = (JSON.parse(localStorage.getItem(CLE) ?? '[]') as Envoi[]).filter((e) => e.qui === vue.qui); } catch { attente = []; }
    let lu = Date.now();
    const relire = async () => {
      if (document.visibilityState !== 'visible') return;
      if (attente.length) return envoyer();
      if (Date.now() - lu < 60_000 || racine.contains(document.activeElement) && document.activeElement!.matches('input, textarea, select')) return;
      lu = Date.now();
      await source.lire().then(recevoir, () => {});
    };
    addEventListener('online', relire);
    document.addEventListener('visibilitychange', relire);
    setInterval(relire, 20_000);
  }
  recevoir(vue);
  racine.dataset.pret = '';
  if (attente.length) void envoyer();
}
export const panne = () => { $('[data-chargement]').textContent = 'L’espace ne répond pas. Vérifiez votre réseau, puis rechargez la page.'; };
export async function sortir() {
  if (attente.length && !confirm('Une saisie n’est pas encore partie. Se déconnecter la perdrait. Continuer ?')) return;
  attente = [];
  noter();
  await app.source.sortir().catch(() => {});
  location.replace('/espace');
}

// Petits outils d'écriture.
export const id = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
export const jours = (d: string, long = false) => leJour(d, { day: 'numeric', month: long ? 'long' : 'short' });
export const zone = (nom: string, contenu: Morceau) => { const ou = racine.querySelector(`[data-zone="${nom}"]`); if (ou) poser(ou, contenu); };
export const vide = (texte: string) => html`<p class="gestion__vide">${texte}</p>`;
export const options = (valeurs: [string, string][], choisie: string) => valeurs.map(([v, t]) => html`<option value="${v}" ${v === choisie && html`selected`}>${t}</option>`);
/** Remplit une liste sans perdre le choix en cours. */
export const remplirListe = (s: HTMLSelectElement, valeurs: [string, string][], parDefaut = valeurs[0]?.[0] ?? '') => {
  const avant = s.value;
  poser(s, html`${options(valeurs, valeurs.some(([v]) => v === avant) ? avant : parDefaut)}`);
};
export const pasDe15 = (jusqua: number, depuis = 15) => Array.from({ length: (jusqua - depuis) / 15 + 1 }, (_, i) => depuis + i * 15).map((m): [string, string] => [String(m), duree(m)]);
export const enListe = (noms: string[]) => new Intl.ListFormat('fr').format(noms);
export const equipePresente = () => Object.entries(app.vue.etat.equipe).filter(([, p]) => !p.parti);
/** « 90 € » dans le texte saisi, en centimes ; null si ce n'est pas un montant. */
export const lireMontant = (t: string) => {
  const n = t.replace(/[\s\u00a0\u202f€%]/g, '').replace(',', '.');
  return /^\d{1,6}(\.\d{1,2})?$/.test(n) ? Math.round(Number(n) * 100) : null;
};
export const enSaisie = (n: number | null | undefined) => (n === null || n === undefined ? '' : (n / 100).toFixed(2).replace('.', ',').replace(/,00$/, ''));
/** « il y a 5 min », « hier à 18 h 02 » : assez pour savoir si c'est frais. */
export const quand = (iso: string) => {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (min < 1) return 'à l’instant';
  if (min < 60) return `il y a ${min} min`;
  const heure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).format(new Date(iso)).replace(':', ' h ');
  return `le ${new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' }).format(new Date(iso))} à ${heure}`;
};
/** Geste sans retour possible : le bouton demande confirmation, et se calme au bout de cinq secondes. */
export function confirmer(b: HTMLElement): boolean {
  if (b.dataset.sur !== undefined) return true;
  const avant = b.innerHTML;
  b.dataset.sur = '';
  b.textContent = 'Toucher encore pour confirmer';
  setTimeout(() => { if (b.isConnected) { delete b.dataset.sur; b.innerHTML = avant; } }, 5000);
  return false;
}
export const copier = async (texte: string, quoi: string) => {
  try { await navigator.clipboard.writeText(texte); annoncer(`${quoi} copié.`); } catch { annoncer('La copie est bloquée par ce navigateur. Sélectionnez le texte à la main.', { erreur: true }); }
};
export const telecharger = (nom: string, contenu: BlobPart, type: string) => {
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(new Blob([contenu], { type }));
  lien.download = nom;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 10_000);
  annoncer(`${nom} est dans vos téléchargements.`);
};

type Saisie = { v: (champ: string) => string; tous: (champ: string) => string[]; form: HTMLFormElement; bouton: HTMLButtonElement; erreur: (champ: string, texte: string) => void };
/** Formulaires : une erreur s'affiche sous son champ, et le premier champ à corriger prend le focus. */
export const formulaire = (nom: string, noter: (s: Saisie) => void | Promise<void>) => {
  racine.querySelectorAll<HTMLFormElement>(`[data-form="${nom}"]`).forEach((f) => (f.noValidate = true));
  racine.addEventListener('submit', async (e) => {
    const form = e.target as HTMLFormElement;
    if (form.dataset.form !== nom) return;
    e.preventDefault();
    let premier: HTMLElement | null = null;
    for (const p of form.querySelectorAll<HTMLElement>('.champ__erreur')) p.hidden = true;
    for (const x of form.querySelectorAll('[aria-invalid]')) x.removeAttribute('aria-invalid');
    const erreur = (champ: string, texte: string) => {
      const trouve = form.elements.namedItem(champ);
      const x = (trouve instanceof RadioNodeList ? trouve[0] : trouve) as HTMLInputElement;
      const p = document.getElementById(x.getAttribute('aria-describedby')?.split(' ')[0] ?? `${x.id}-erreur`)!;
      x.setAttribute('aria-invalid', 'true'); p.textContent = texte; p.hidden = false;
      if (!premier) { premier = x; x.focus(); }
    };
    const donnees = new FormData(form);
    const v = (champ: string) => String(donnees.get(champ) ?? '').trim();
    for (const x of form.querySelectorAll<HTMLInputElement>('[required]')) if (x.type === 'file' ? !x.files?.length : !x.value.trim()) erreur(x.name, x.dataset.manquant!);
    if (!premier) await noter({ v, tous: (champ) => donnees.getAll(champ).map(String), form, bouton: form.querySelector<HTMLButtonElement>('[type=submit]')!, erreur });
  });
};
/** Boutons et champs repérés par un attribut `data-…` : `surClic('retirer', …)` écoute `data-retirer`. */
export const surClic = (nom: string, faire: (valeur: string, bouton: HTMLElement) => void) => racine.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>(`[data-${nom}]`);
  if (b) faire(b.getAttribute(`data-${nom}`)!, b);
});
