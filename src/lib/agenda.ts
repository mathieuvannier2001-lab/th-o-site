// Agenda à ajouter une fois sur son téléphone : les ménages à faire, tenus à jour tout seuls. Ni montant, ni voyageur.
import { ajouter } from './calendrier';
import { duree } from './bilan';
import { monterComptes, sejoursRetenus, type Base, type Etat } from './gestion';

/** Une heure de Paris, écrite en UTC pour un calendrier. */
function enUtc(jour: string, minutes: number): string {
  const naif = Date.parse(`${jour}T00:00:00Z`) + minutes * 60_000;
  const aParis = (t: number) => Date.parse(`${new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'medium' }).format(t).replace(' ', 'T')}Z`);
  const decalage = aParis(naif) - naif;
  return `${new Date(naif - decalage).toISOString().replace(/[-:]|\.\d+/g, '')}`;
}
const texte = (t: string) => t.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
/** Une ligne de calendrier ne dépasse pas 75 octets. */
function plier(ligne: string): string {
  const morceaux: string[] = [];
  let courant = '';
  for (const c of ligne) {
    if (Buffer.byteLength(courant + c) > (morceaux.length ? 74 : 75)) { morceaux.push(courant); courant = ''; }
    courant += c;
  }
  return [...morceaux, courant].join('\r\n ');
}
const heure = (h: string) => Number(h.match(/\d+/)?.[0] ?? 11) * 60;

export function ecrireAgenda(base: Base, etat: Etat, aujourdhui: string, maintenant: string): string {
  const c = monterComptes(base, etat, aujourdhui);
  const tampon = maintenant.replace(/[-:]|\.\d+/g, '');
  const evenements = sejoursRetenus(etat).filter((s) => s.depart >= ajouter(aujourdhui, -31) && !etat.menages[s.id]?.aucun).flatMap((s) => {
    const l = base.logements.find((x) => x.id === s.logement);
    if (!l) return [];
    const regle = c.regle(s.logement);
    const arrivee = c.arriveeApres(s);
    const debut = heure(l.depart);
    return [
      'BEGIN:VEVENT', `UID:${s.id.replaceAll('|', '-')}@sudsignature.fr`, `DTSTAMP:${tampon}`,
      `DTSTART:${enUtc(s.depart, debut)}`, `DTEND:${enUtc(s.depart, debut + regle.dureeMenage)}`,
      `SUMMARY:${texte(`Ménage ${l.nom}`)}`,
      `DESCRIPTION:${texte([`Départ à ${l.depart}.`, arrivee === s.depart ? `Arrivée le jour même à ${l.arrivee}.` : arrivee ? `Prochaine arrivée le ${arrivee.split('-').reverse().join('/')} à ${l.arrivee}.` : '', `Durée habituelle : ${duree(regle.dureeMenage).replaceAll('\u00a0', ' ')}.`, regle.consignes].filter(Boolean).join('\n'))}`,
      'END:VEVENT',
    ];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sud Signature//Menages//FR', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Ménages Sud Signature', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H', ...evenements, 'END:VCALENDAR'].map(plier).join('\r\n') + '\r\n';
}
