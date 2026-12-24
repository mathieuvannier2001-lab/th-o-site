// Lecture d'un calendrier Airbnb ou Booking.com. Les liens sont privés : ils restent dans les variables d'environnement,
// une par logement (CALENDRIER_…), séparés par un espace, et n'apparaissent ni dans les réponses ni dans les journaux.
import { lireEvenements } from '../lib/calendrier';

const DELAI = 8000;
export const liensDe = (logement: string) => (process.env[`CALENDRIER_${logement.toUpperCase().replaceAll('-', '_')}`] ?? '').split(/\s+/).filter(Boolean);
export const plateformeDe = (lien: string) => (/booking/i.test(lien) ? 'Booking.com' as const : 'Airbnb' as const);
export async function telecharger(lien: string) {
  const reponse = await fetch(lien.replace(/^webcal:/, 'https:'), { signal: AbortSignal.timeout(DELAI) });
  if (!reponse.ok) throw new Error(`calendrier refusé (${reponse.status})`);
  return lireEvenements(await reponse.text());
}
