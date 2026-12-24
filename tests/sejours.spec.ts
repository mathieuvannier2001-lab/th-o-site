// Du calendrier au séjour : ce que Théo doit voir quand Airbnb et Booking.com changent.
import { expect, test } from '@playwright/test';
import { lireEvenements } from '../src/lib/calendrier';
import { rapprocher, type Flux, type SejourLu } from '../src/lib/sejours';

const JOUR = '2027-01-13';
const L = 'studio-atelier';
const date = (j: string) => j.replaceAll('-', '');
const airbnb = (uid: string, du: string, au: string, resume = 'Reserved', lien = resume === 'Reserved' ? `\r\nDESCRIPTION:Reservation URL: https://www.airbnb.com/hosting/reservations/details/${uid.toUpperCase()}\\nPhone\r\n  Number (Last 4 Digits): 4321` : '') =>
  `BEGIN:VEVENT\r\nDTEND;VALUE=DATE:${date(au)}\r\nDTSTART;VALUE=DATE:${date(du)}\r\nUID:${uid}@airbnb.com\r\nSUMMARY:${resume}${lien}\r\nEND:VEVENT`;
const booking = (uid: string, du: string, au: string) =>
  `BEGIN:VEVENT\r\nDTSTART;VALUE=DATE:${date(du)}\r\nDTEND;VALUE=DATE:${date(au)}\r\nUID:${uid}@booking.com\r\nSUMMARY:CLOSED - Not available\r\nEND:VEVENT`;
const cal = (...e: string[]) => lireEvenements(['BEGIN:VCALENDAR', 'VERSION:2.0', ...e, 'END:VCALENDAR'].join('\r\n'));
const flux = (a: string[] | null, b: string[] | null = []): Flux[] => [
  ...(a ? [{ plateforme: 'Airbnb' as const, evenements: cal(...a) }] : []), ...(b ? [{ plateforme: 'Booking.com' as const, evenements: cal(...b) }] : []),
];
const lire = (f: Flux[], anciens: Record<string, SejourLu> = {}, gardes: string[] = [], jour = JOUR) => rapprocher(L, anciens, f, jour, new Set(gardes));
const resume = (s: Record<string, SejourLu>) => Object.values(s).map((x) => `${x.arrivee} ${x.depart} ${x.plateforme}`).sort();

test('événement iCal : dates, identifiant, résumé et lien de la réservation, jamais le téléphone', () => {
  const [e] = cal(airbnb('hm1', '2027-01-15', '2027-01-18'));
  expect(e).toEqual({ du: '2027-01-15', au: '2027-01-18', uid: 'hm1@airbnb.com', resume: 'Reserved', lien: 'https://www.airbnb.com/hosting/reservations/details/HM1' });
  expect(JSON.stringify(e)).not.toContain('4321');
});

test('Airbnb : une réservation fait un séjour, une date fermée n’en fait pas', () => {
  const s = lire(flux([airbnb('hm1', '2027-01-15', '2027-01-18'), airbnb('x', '2027-02-01', '2027-02-05', 'Airbnb (Not available)')]));
  expect(resume(s)).toEqual(['2027-01-15 2027-01-18 Airbnb']);
  expect(Object.keys(s)).toEqual([`${L}|2027-01-15`]);
});

test('Airbnb en français : « Réservé » compte aussi', () => {
  expect(resume(lire(flux([airbnb('hm1', '2027-01-15', '2027-01-18', 'Réservé', ''), airbnb('x', '2027-02-01', '2027-02-05', 'Airbnb (Non disponible)')])))).toEqual(['2027-01-15 2027-01-18 Airbnb']);
});

test('Booking.com : une date fermée compte comme un séjour, une longue fermeture non', () => {
  const s = lire(flux([], [booking('b1', '2027-01-20', '2027-01-22'), booking('b2', '2027-06-01', '2027-08-31')]));
  expect(resume(s)).toEqual(['2027-01-20 2027-01-22 Booking.com']);
});

test('calendriers reliés entre eux : la même réservation ne compte qu’une fois', () => {
  const s = lire(flux(
    [airbnb('hm1', '2027-01-15', '2027-01-18'), airbnb('z', '2027-01-20', '2027-01-22', 'Airbnb (Not available)')],
    [booking('copie', '2027-01-15', '2027-01-18'), booking('b1', '2027-01-20', '2027-01-22')],
  ));
  expect(resume(s)).toEqual(['2027-01-15 2027-01-18 Airbnb', '2027-01-20 2027-01-22 Booking.com']);
});

test('Booking.com peut coller une copie d’Airbnb à sa propre réservation : seule la partie en plus reste', () => {
  const s = lire(flux([airbnb('hm1', '2027-01-15', '2027-01-18')], [booking('b', '2027-01-15', '2027-01-20')]));
  expect(resume(s)).toEqual(['2027-01-15 2027-01-18 Airbnb', '2027-01-18 2027-01-20 Booking.com']);
});

test('dates gardées par le propriétaire : fermées sur Booking.com, elles ne deviennent pas un séjour', () => {
  const f = flux([], [booking('mienne', '2027-01-20', '2027-01-25'), booking('b1', '2027-01-25', '2027-01-27')]);
  const avant = lire(f);
  expect(resume(avant)).toHaveLength(2);
  // Notées avant d'avoir été confirmées, elles s'en vont au relevé suivant.
  expect(resume(rapprocher(L, avant, f, JOUR, new Set(), [{ du: '2027-01-20', au: '2027-01-25' }]))).toEqual(['2027-01-25 2027-01-27 Booking.com']);
});

test('un départ et une arrivée le même jour font deux séjours', () => {
  expect(resume(lire(flux([airbnb('a', '2027-01-15', '2027-01-18'), airbnb('b', '2027-01-18', '2027-01-20')])))).toHaveLength(2);
});

test('annulation : un séjour à venir disparaît, un séjour commencé ou passé reste', () => {
  const avant = lire(flux([airbnb('p', '2027-01-05', '2027-01-08'), airbnb('c', '2027-01-12', '2027-01-15'), airbnb('f', '2027-01-20', '2027-01-22')]));
  expect(resume(lire(flux([]), avant))).toEqual(['2027-01-05 2027-01-08 Airbnb', '2027-01-12 2027-01-15 Airbnb']);
});

test('un calendrier injoignable ne fait rien disparaître', () => {
  const avant = lire(flux([airbnb('f', '2027-01-20', '2027-01-22')], [booking('b', '2027-01-25', '2027-01-27')]));
  expect(lire(flux(null, [booking('b', '2027-01-25', '2027-01-27')]), avant)).toEqual(avant);
});

test('dates modifiées : le séjour garde son identifiant, donc ce qui y est noté', () => {
  const avant = lire(flux([airbnb('f', '2027-01-20', '2027-01-22')]));
  const apres = lire(flux([airbnb('f', '2027-01-21', '2027-01-24')]), avant);
  expect(Object.keys(apres)).toEqual([`${L}|2027-01-20`]);
  expect(apres[`${L}|2027-01-20`]).toMatchObject({ arrivee: '2027-01-21', depart: '2027-01-24' });
});

test('identifiant changé par la plateforme, mêmes dates : c’est le même séjour', () => {
  const avant = lire(flux([], [booking('b', '2027-01-25', '2027-01-27')]));
  expect(Object.keys(lire(flux([], [booking('autre', '2027-01-25', '2027-01-27')]), avant))).toEqual(Object.keys(avant));
});

test('séjour en cours raccourci par la plateforme au jour même : la vraie arrivée est gardée', () => {
  const avant = lire(flux([], [booking('b', '2027-01-11', '2027-01-16')]));
  expect(resume(lire(flux([], [booking('b', '2027-01-13', '2027-01-16')]), avant))).toEqual(['2027-01-11 2027-01-16 Booking.com']);
  expect(resume(lire(flux([], [booking('z', '2027-01-13', '2027-01-16')]), avant))).toEqual(['2027-01-11 2027-01-16 Booking.com']);
});

test('deux arrivées ne prennent jamais le même identifiant', () => {
  const avant = lire(flux([airbnb('f', '2027-01-20', '2027-01-22')]));
  const apres = lire(flux([airbnb('f', '2027-01-21', '2027-01-24'), airbnb('g', '2027-01-19', '2027-01-21')]), avant);
  const encore = lire(flux([airbnb('f', '2027-01-21', '2027-01-24'), airbnb('h', '2027-01-20', '2027-01-21')]), apres);
  expect(resume(encore)).toEqual(['2027-01-20 2027-01-21 Airbnb', '2027-01-21 2027-01-24 Airbnb']);
  expect(new Set(Object.keys(encore)).size).toBe(2);
});

test('ce qui porte une saisie ou a été ajouté à la main reste, même absent des calendriers', () => {
  const avant: Record<string, SejourLu> = {
    ...lire(flux([airbnb('f', '2027-01-20', '2027-01-22')])),
    main: { logement: L, arrivee: '2027-02-10', depart: '2027-02-12', plateforme: 'Autre', manuel: true },
  };
  expect(resume(lire(flux([]), avant, [`${L}|2027-01-20`]))).toEqual(['2027-01-20 2027-01-22 Airbnb', '2027-02-10 2027-02-12 Autre']);
});

test('un séjour ajouté à la main puis relevé sur la plateforme n’est pas compté deux fois', () => {
  const avant: Record<string, SejourLu> = { main: { logement: L, arrivee: '2027-02-10', depart: '2027-02-12', plateforme: 'Booking.com', manuel: true } };
  expect(Object.keys(lire(flux([], [booking('b', '2027-02-10', '2027-02-12')]), avant))).toEqual(['main']);
});

test('les séjours des autres logements ne bougent pas', () => {
  const autre: Record<string, SejourLu> = { 'x|2027-01-20': { logement: 'x', arrivee: '2027-01-20', depart: '2027-01-22', plateforme: 'Airbnb', uid: 'u' } };
  expect(lire(flux([]), autre)).toEqual(autre);
});
