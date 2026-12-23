// Nuits prises d'un logement, réunies depuis ses calendriers iCal.
// Les liens iCal sont privés : ils restent dans les variables d'environnement de Netlify, une par logement
// (CALENDRIER_APPARTEMENT_TRAVERTIN, CALENDRIER_STUDIO_ATELIER), séparés par un espace ou un retour à la ligne.
// Seules des dates sortent d'ici : ni nom de voyageur, ni lien.
import { fusionner, jourParis, lireIcal } from '../../src/lib/calendrier';

const DELAI = 8000;

async function lire(lien: string) {
  const reponse = await fetch(lien.replace(/^webcal:/, 'https:'), { signal: AbortSignal.timeout(DELAI) });
  if (!reponse.ok) throw new Error(`calendrier refusé (${reponse.status})`);
  return lireIcal(await reponse.text());
}

export default async function disponibilites(_requete: Request, contexte: { params: Record<string, string | undefined> }) {
  const logement = contexte.params.logement ?? '';
  const cle = `CALENDRIER_${logement.toUpperCase().replaceAll('-', '_')}`;
  const liens = /^[a-z0-9-]+$/.test(logement) ? (process.env[cle] ?? '').split(/\s+/).filter(Boolean) : [];
  if (!liens.length) return new Response(null, { status: 204, headers: { 'Netlify-CDN-Cache-Control': 'public, max-age=60' } });
  try {
    const aujourdhui = jourParis(new Date());
    const occupe = fusionner((await Promise.all(liens.map(lire))).flat()).filter((p) => p.au > aujourdhui);
    return Response.json({ majLe: new Date().toISOString(), occupe }, {
      headers: {
        'Cache-Control': 'public, max-age=0, must-revalidate',
        // Un quart d'heure en cache : les plateformes ne sont pas interrogées à chaque visite.
        'Netlify-CDN-Cache-Control': 'public, durable, max-age=900, stale-while-revalidate=900',
      },
    });
  } catch (erreur) {
    // Un seul calendrier manquant suffit à tout masquer : mieux vaut rien qu'une nuit prise affichée libre.
    console.error(cle, erreur instanceof Error ? erreur.name : 'erreur');
    return Response.json({ erreur: 'indisponible' }, { status: 503, headers: { 'Netlify-CDN-Cache-Control': 'public, max-age=60' } });
  }
}

export const config = { path: '/api/disponibilites/:logement' };
