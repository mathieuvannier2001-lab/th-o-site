// Entrée d'un espace : le jeton est dans la partie du lien que le navigateur n'envoie à personne (après #).
// Il est échangé contre une session, puis retiré de l'adresse.
import { ADRESSES } from './gestion/source';
import type { Role } from '../lib/actions';

const racine = document.querySelector<HTMLElement>('[data-entree]')!;
const form = racine.querySelector('form')!;
const champ = racine.querySelector<HTMLInputElement>('#lien')!;
const erreur = racine.querySelector<HTMLElement>('[role=alert]')!;
const ouverture = racine.querySelector<HTMLElement>('[role=status]')!;
const lire = (texte: string) => /(?:^|#)([\w-]{43})\s*$/.exec(texte.trim())?.[1];

const patienter = (oui: boolean) => { ouverture.hidden = !oui; form.hidden = oui; };
const dire = (texte: string) => {
  patienter(false);
  erreur.textContent = texte;
  champ.toggleAttribute('aria-invalid', false);
  if (texte) { champ.setAttribute('aria-invalid', 'true'); champ.focus(); }
};

async function entrer(jeton: string) {
  patienter(true);
  try {
    const reponse = await fetch('/api/espace/entrer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jeton }) });
    const corps = await reponse.json() as { role?: Role; erreur?: string };
    if (reponse.ok && corps.role) location.replace(ADRESSES[corps.role]);
    else dire(corps.erreur ?? 'Ce lien ne marche plus. Demandez-en un nouveau.');
  } catch { dire('Pas de réseau pour l’instant. Réessayez dans un moment.'); }
}

async function commencer() {
  const suite = location.hash.slice(1);
  if (suite) {
    // Le lien ne reste ni dans la barre d'adresse, ni dans l'historique.
    history.replaceState(null, '', location.pathname);
    const jeton = lire(suite);
    return jeton ? entrer(jeton) : dire('Ce lien est incomplet. Collez-le en entier, tel que vous l’avez reçu.');
  }
  // Déjà entré sur cet appareil : on va droit à son espace.
  const reponse = await fetch('/api/espace/etat').catch(() => null);
  if (reponse?.ok) location.replace(ADRESSES[(await reponse.json() as { role: Role }).role]);
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const jeton = lire(champ.value);
  if (jeton) void entrer(jeton); else dire(champ.value.trim() ? 'Ce lien ne marche pas. Collez-le en entier, tel que vous l’avez reçu.' : 'Collez d’abord votre lien.');
});
addEventListener('hashchange', () => { if (location.hash) void commencer(); });
void commencer();
