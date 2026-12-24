// Lecture des calendriers iCal (Airbnb, Booking.com, channel manager) et calcul des nuits libres.
// Les jours sont des textes AAAA-MM-JJ : ils se comparent dans l'ordre des dates.
// Dans le doute, on lève une erreur : un calendrier illisible ne doit jamais passer pour libre.

/** Nuits prises, de `du` compris à `au` exclu (jour du départ). */
export type Periode = { du: string; au: string };

export function ajouter(jour: string, n: number): string {
  const date = new Date(`${jour}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}

/** Jour à Paris d'un instant donné. */
export const jourParis = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(date);
const heureParis = (date: Date) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(date));

function lireDate(valeur: string): { jour: string; heure: number } {
  const m = valeur.trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
  if (!m) throw new Error('date iCal illisible');
  const jour = `${m[1]}-${m[2]}-${m[3]}`;
  if (!m[7]) return { jour, heure: Number(m[4] ?? 0) };
  const instant = new Date(`${jour}T${m[4]}:${m[5]}:${m[6]}Z`);
  return { jour: jourParis(instant), heure: heureParis(instant) };
}

export function lireIcal(texte: string): Periode[] {
  const contenu = texte.replace(/^\uFEFF/, '').replace(/\r?\n[ \t]/g, '').trim();
  if (!contenu.startsWith('BEGIN:VCALENDAR') || !contenu.endsWith('END:VCALENDAR')) throw new Error('calendrier iCal incomplet');
  const evenements = [...contenu.matchAll(/BEGIN:VEVENT\r?\n([\s\S]*?)END:VEVENT/g)].map((m) => m[1]);
  const champ = (evenement: string, nom: string) => evenement.match(new RegExp(`^${nom}(?:;[^:\\r\\n]*)?:(.*)$`, 'm'))?.[1].trim();
  return evenements
    .filter((e) => champ(e, 'STATUS') !== 'CANCELLED')
    .map((e) => {
      const debut = champ(e, 'DTSTART');
      if (!debut || champ(e, 'RRULE') || champ(e, 'DURATION')) throw new Error('réservation iCal non prise en charge');
      const du = lireDate(debut).jour;
      const texteFin = champ(e, 'DTEND');
      if (!texteFin) return { du, au: ajouter(du, 1) };
      const fin = lireDate(texteFin);
      // Un blocage qui finit le soir prend aussi la nuit de ce jour-là.
      const au = fin.heure >= 18 ? ajouter(fin.jour, 1) : fin.jour;
      return { du, au: au > du ? au : ajouter(du, 1) };
    });
}

/** Périodes triées, sans chevauchement. */
export function fusionner(periodes: Periode[]): Periode[] {
  const resultat: Periode[] = [];
  for (const p of [...periodes].sort((a, b) => a.du.localeCompare(b.du))) {
    const derniere = resultat.at(-1);
    if (derniere && p.du <= derniere.au) {
      if (p.au > derniere.au) derniere.au = p.au;
    } else resultat.push({ ...p });
  }
  return resultat;
}

export const estOccupee = (nuit: string, periodes: Periode[]) => periodes.some((p) => nuit >= p.du && nuit < p.au);

/** Dernier jour de départ possible pour une arrivée donnée ; null si rien ne suit. */
export const dernierDepart = (arrivee: string, periodes: Periode[]) => periodes.find((p) => p.du > arrivee)?.du ?? null;

export const nuits = (du: string, au: string) => Math.round((Date.parse(au) - Date.parse(du)) / 86_400_000);

/** Lundi de la semaine d'un jour. */
export const lundiDe = (jour: string) => ajouter(jour, -((new Date(`${jour}T00:00:00Z`).getUTCDay() + 6) % 7));

/** Nuits d'un mois (AAAA-MM) prises dans ces périodes, et séjours concernés. */
export function bilanDuMois(mois: string, periodes: Periode[]) {
  const [annee, rang] = mois.split('-').map(Number);
  const jours = new Date(Date.UTC(annee, rang, 0)).getUTCDate();
  const debut = `${mois}-01`;
  const fin = ajouter(debut, jours);
  const concernees = periodes.filter((p) => p.du < fin && p.au > debut);
  const prises = concernees.reduce((total, p) => total + nuits(p.du > debut ? p.du : debut, p.au < fin ? p.au : fin), 0);
  return { jours, nuits: prises, sejours: concernees.length };
}
