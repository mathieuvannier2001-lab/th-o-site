// Liens d'accès : créés à la demande, montrés une seule fois, à envoyer soi-même par WhatsApp ou par e-mail.
import type { Role } from '../../lib/actions';
import { html, type Morceau } from '../gabarit';
import { leJour } from '../gestion-documents';
import { annoncer, app, confirmer, copier, demander, quand, recevoir, rendre, surClic } from './noyau';

let montre: { cle: string; adresse: string; finLe: string } | null = null;

const acces = (role: Role, qui: string) => app.vue.acces?.find((x) => x.cle === `${role}-${qui}`);
const soi = (role: Role, qui: string) => role === 'equipe' && qui === app.vue.qui;

/** Où en est l'accès d'une personne. */
export function etatAcces(role: Role, qui: string): string {
  const a = acces(role, qui);
  if (soi(role, qui)) return 'C’est vous.';
  if (!a) return 'Pas encore de lien.';
  if (a.vuLe) return `Dernière visite ${quand(a.vuLe)}.`;
  return a.lienJusquau && Date.parse(a.lienJusquau) > Date.now() ? `Lien prêt, valable jusqu’au ${leJour(a.lienJusquau.slice(0, 10), { day: 'numeric', month: 'long' })}. Pas encore ouvert.` : 'Le lien a expiré sans être ouvert.';
}
export const gestesAcces = (role: Role, qui: string, nom: string) => html`
  <button class="gestion__geste" type="button" data-creer-lien="${role}|${qui}">${acces(role, qui) ? 'Nouveau lien' : 'Créer son lien'}<span class="sr-only"> pour ${nom}</span></button>
  ${acces(role, qui) && !soi(role, qui) && html`<button class="gestion__geste" type="button" data-couper-acces="${role}-${qui}" data-nom="${nom}">Couper l’accès<span class="sr-only"> de ${nom}</span></button>`}`;

/** Le lien qui vient d'être créé, avec de quoi l'envoyer. Rien si c'est celui de quelqu'un d'autre. */
export function lienCree(role: Role, qui: string, nom: string): Morceau | null {
  if (montre?.cle !== `${role}-${qui}`) return null;
  const message = `Bonjour ${nom}, voici votre accès personnel à l’espace Sud Signature : ${montre.adresse}`;
  return html`<div class="lien-cree" data-lien-cree><p><strong>Lien de ${nom}</strong><span>Valable 14 jours, sur tous ses appareils. Il ouvre son espace : ne l’envoyez qu’à cette personne.</span></p>
    <div class="champ"><input type="text" readonly value="${montre.adresse}" aria-label="Lien de ${nom}"></div>
    <div class="gestion__gestes"><a class="bouton" href="https://wa.me/?text=${encodeURIComponent(message)}" target="_blank" rel="noopener">Envoyer sur WhatsApp</a>
      <a class="gestion__geste" href="mailto:?subject=${encodeURIComponent('Votre espace Sud Signature')}&body=${encodeURIComponent(message)}">Par e‑mail</a>
      <button class="gestion__geste" type="button" data-copier-lien>Copier</button><button class="gestion__geste" type="button" data-cacher-lien>Masquer</button></div></div>`;
}

export function brancherAcces() {
  surClic('creer-lien', async (v, b) => {
    const [role, qui] = v.split('|') as [Role, string];
    const r = await demander(b, () => app.source.creerLien(role, qui));
    if (!r) return;
    const { jeton, finLe, cle, ...vue } = r;
    montre = { cle, finLe, adresse: `${location.origin}/espace#${jeton}` };
    recevoir(vue);
    annoncer(app.source.exemple ? 'Lien prêt. Dans cet exemple, il n’ouvre rien et rien n’est envoyé.' : 'Lien prêt. Envoyez-le maintenant : il ne sera plus affiché ensuite.');
    document.querySelector<HTMLElement>('[data-lien-cree] a')?.focus();
  });
  surClic('couper-acces', async (cle, b) => {
    const nom = b.dataset.nom!;
    if (!confirmer(b)) return;
    const vue = await demander(b, () => app.source.couper(cle));
    if (vue) { montre = null; recevoir(vue); annoncer(`${nom} n’a plus accès à l’espace.`); }
  });
  surClic('copier-lien', () => montre && void copier(montre.adresse, 'Lien'));
  surClic('cacher-lien', () => { montre = null; rendre(); });
}
