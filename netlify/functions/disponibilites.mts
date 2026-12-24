// Nuits prises d'un logement, réunies depuis ses calendriers iCal.
// Les liens iCal sont privés : ils restent dans les variables d'environnement de Netlify, une par logement
// (CALENDRIER_APPARTEMENT_TRAVERTIN, CALENDRIER_STUDIO_ATELIER), séparés par un espace ou un retour à la ligne.
// Seules des dates sortent d'ici : ni nom de voyageur, ni lien.
import { fusionner, jourParis } from '../../src/lib/calendrier';
import { liensDe, telecharger } from '../../src/serveur/flux';

export default async function disponibilites(_requete: Request, contexte: { params: Record<string, string | undefined> }) {
  const logement = contexte.params.logement ?? '';
  const liens = /^[a-z0-9-]+$/.test(logement) ? liensDe(logement) : [];
  if (!liens.length) return new Response(null, { status: 204, headers: { 'Netlify-CDN-Cache-Control': 'public, max-age=60' } });
  try {
    const aujourdhui = jourParis(new Date());
    // Une réservation porte aussi un identifiant et parfois un nom : seules ses deux dates continuent.
    const periodes = (await Promise.all(liens.map(telecharger))).flat().map(({ du, au }) => ({ du, au }));
    const occupe = fusionner(periodes).filter((p) => p.au > aujourdhui);
    return Response.json({ majLe: new Date().toISOString(), occupe }, {
      headers: {
        'Cache-Control': 'public, max-age=0, must-revalidate',
        // Un quart d'heure en cache : les plateformes ne sont pas interrogées à chaque visite.
        'Netlify-CDN-Cache-Control': 'public, durable, max-age=900, stale-while-revalidate=900',
      },
    });
  } catch (erreur) {
    // Un seul calendrier manquant suffit à tout masquer : mieux vaut rien qu'une nuit prise affichée libre.
    console.error('calendrier', logement, erreur instanceof Error ? erreur.name : 'erreur');
    return Response.json({ erreur: 'indisponible' }, { status: 503, headers: { 'Netlify-CDN-Cache-Control': 'public, max-age=60' } });
  }
}

export const config = { path: '/api/disponibilites/:logement' };
