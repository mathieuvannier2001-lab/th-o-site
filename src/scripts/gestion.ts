// Espace de gestion de Théo et Kevin. Le même écran sert à l'exemple de la maquette (dans l'onglet, rien n'est envoyé)
// et au vrai espace (données sur le serveur, voir netlify/functions/espace.mts). Un fichier par onglet dans ./gestion/.
import { jourParis } from '../lib/calendrier';
import type { Base, Etat } from '../lib/gestion';
import type { Societe } from './gestion-documents';
import { brancherAcces } from './gestion/acces';
import { brancherAFaire } from './gestion/a-faire';
import { brancherCompta } from './gestion/compta';
import { brancherAgenda, brancherJournal } from './gestion/journal';
import { brancherMarges } from './gestion/marges';
import { brancherMenages } from './gestion/menages';
import { brancherMois } from './gestion/mois';
import { $, annoncer, app, ouvrir, racine, recevoir, remplirListe, pasDe15, $$ } from './gestion/noyau';
import { brancherOnglets, montrer } from './gestion/onglets';
import { brancherProprietaires } from './gestion/proprietaires';
import { brancherReglages } from './gestion/reglages';
import { exemple, reelle, type Source } from './gestion/source';

const donnees = JSON.parse($('[data-donnees]').textContent!) as { societe: Societe; base?: Base };

async function choisirSource(): Promise<Source> {
  if (!donnees.base) return reelle;
  // Les données fictives ne sont chargées que sur la maquette.
  const { etatExemple } = await import('../data/exemple-gestion');
  const jour = jourParis(new Date());
  const source = exemple(() => {
    const etat: Etat = etatExemple(jour);
    return { role: 'equipe', qui: 'theo', nom: 'Théo', aujourdhui: jour, base: donnees.base!, etat, acces: [{ cle: 'proprietaire-camille', role: 'proprietaire', qui: 'camille', nom: 'Camille', vuLe: `${jour}T07:30:00Z`, lienJusquau: null }] };
  }, 'ss-gestion');
  $('[data-effacer]').addEventListener('click', async () => { recevoir(await source.effacer()); annoncer('L’exemple repart de zéro.'); });
  return source;
}

brancherAcces(); brancherMenages(); brancherAgenda();
// L'ordre compte : « Le mois » choisit d'abord le logement et le mois affichés par les autres onglets.
brancherMois(); brancherAFaire(); brancherJournal(); brancherMarges(); brancherCompta(donnees.societe); brancherProprietaires(); brancherReglages();
brancherOnglets();
$$<HTMLSelectElement>('[data-durees]').forEach((s) => { remplirListe(s, pasDe15(300)); s.value = s.dataset.durees || '30'; });

try {
  await ouvrir(await choisirSource());
  montrer(location.hash.slice(1));
  racine.dataset.pret = '';
  // Calendriers pas relevés depuis une demi-heure : on le fait en ouvrant, sans rien demander.
  const releves = Object.values(app.vue.etat.releves);
  const vieux = !releves.length || releves.some((r) => Date.now() - Date.parse(r.le) > 1_800_000);
  if (!app.source.exemple && vieux && Object.values(app.vue.calendriers ?? {}).some((x) => x.length)) void app.source.synchroniser().then(recevoir, () => {});
} catch {
  $('[data-chargement]').textContent = 'L’espace ne répond pas. Vérifiez votre réseau, puis rechargez la page.';
}
