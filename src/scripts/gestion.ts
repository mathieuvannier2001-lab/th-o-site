// Espace de gestion de Théo et Kevin. Le même écran sert à l'exemple de la maquette (dans l'onglet, rien n'est envoyé)
// et au vrai espace (données sur le serveur, voir netlify/functions/espace.mts). Un fichier par onglet dans ./gestion/.
import { jourParis } from '../lib/calendrier';
import type { Base } from '../lib/gestion';
import type { Societe } from './gestion-documents';
import { brancherAcces } from './gestion/acces';
import { brancherAFaire } from './gestion/a-faire';
import { brancherCompta } from './gestion/compta';
import { brancherAgenda, brancherJournal } from './gestion/journal';
import { brancherMarges } from './gestion/marges';
import { brancherMenages } from './gestion/menages';
import { brancherMois } from './gestion/mois';
import { $, $$, annoncer, app, ouvrir, panne, pasDe15, recevoir, remplirListe } from './gestion/noyau';
import { brancherOnglets, montrer } from './gestion/onglets';
import { brancherProprietaires } from './gestion/proprietaires';
import { brancherReglages } from './gestion/reglages';
import { exemple, reelle, type Source } from './gestion/source';

/** Fixé au build (astro.config.mjs) : vrai sur le site public, où les données d'exemple n'existent pas. */
declare const __LANCEMENT__: boolean;

const donnees = JSON.parse($('[data-donnees]').textContent!) as { societe: Societe; base?: Base };

async function choisirSource(): Promise<Source> {
  if (__LANCEMENT__ || !donnees.base) return reelle;
  const { departExemple } = await import('../data/exemple-gestion');
  const source = exemple(() => departExemple(donnees.base!, jourParis(new Date())), 'ss-gestion');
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
  // Calendriers pas relevés depuis une demi-heure : on le fait en ouvrant, sans rien demander.
  const releves = Object.values(app.vue.etat.releves);
  const vieux = !releves.length || releves.some((r) => Date.now() - Date.parse(r.le) > 1_800_000);
  if (!app.source.exemple && vieux && Object.values(app.vue.calendriers ?? {}).some((x) => x.length)) void app.source.synchroniser().then(recevoir, () => {});
} catch {
  panne();
}
