// Comptes de l'espace de gestion : tout est calculé en centimes, et tout doit tomber juste.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { exemples } from '../src/data/exemple';
import { baseGestion } from '../src/data/exemple-gestion';
import { dossierDuMois, ecritures, enCsv, journalAchats, journalVentes, suiviTemps, syntheseMarges, COLONNES_FEC } from '../src/lib/gestion-exports';
import { etatInitial, monterComptes, repartir, sommer, type Etat } from '../src/lib/gestion';
import { zipper } from '../src/lib/zip';

const JOUR = '2027-01-13';
const LOGEMENTS = [{ slug: 'appartement-travertin', nom: 'Appartement Travertin' }, { slug: 'studio-atelier', nom: 'Studio Atelier' }];
const comptes = (etat: Partial<Etat> = {}, jour = JOUR) => {
  const base = baseGestion(LOGEMENTS);
  return monterComptes(base, { ...etatInitial(base, jour), ...etat }, jour);
};
const somme = (n: number[]) => n.reduce((a, b) => a + b, 0);

test('répartir : au centime, sans rien perdre', () => {
  expect(repartir(100, [1, 1, 1])).toEqual([34, 33, 33]);
  expect(repartir(29200, [2, 3, 5])).toEqual([5840, 8760, 14600]);
  expect(somme(repartir(9999, [7, 3, 11, 2, 0]))).toBe(9999);
  expect(repartir(500, [])).toEqual([]);
});

test('mêmes chiffres que l’espace propriétaire, mois par mois, au centime', () => {
  const c = comptes();
  expect(c.mois).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01']);
  for (const [id, { bilans }] of Object.entries(exemples)) {
    bilans.slice(1).forEach((b, i) => {
      const f = c.feuille(id, c.mois[i]);
      const recus = (p: string) => somme(f.sejours.filter((s) => s.plateforme === p).map((s) => s.montant!));
      expect([recus('Airbnb'), recus('Booking.com')], `${id} ${f.mois}`).toEqual(b.revenus.map((n) => n * 100));
      expect([f.facture.commission.ttc, f.facture.menage.ttc, f.facture.avances]).toEqual(b.depenses.map((n) => n * 100));
      expect([f.nuits, f.sejours.length, f.menages]).toEqual([b.nuits, b.sejours, somme(b.menages)]);
      expect([f.minutes.menage, f.minutes.accueil, f.minutes.entretien]).toEqual(b.temps);
    });
  }
});

test('séjours plausibles, quel que soit le mois : dans le mois, sans chevauchement', () => {
  for (const jour of [JOUR, '2027-03-31', '2027-03-01', '2028-08-30']) {
    const c = comptes({}, jour);
    for (const { id } of c.base.logements) for (const mois of c.mois.slice(0, 6)) {
      const { sejours } = c.feuille(id, mois);
      sejours.forEach((s, i) => {
        expect(s.depart.slice(0, 7), `${id} ${mois}`).toBe(mois);
        expect(s.arrivee.slice(0, 7)).toBe(mois);
        expect(s.nuits).toBeGreaterThan(0);
        if (i) expect(s.arrivee >= sejours[i - 1].depart).toBe(true);
      });
    }
  }
});

test('marge du mois : un cas refait à la main, sans TVA puis avec', () => {
  // Travertin, dernier mois : 292 € de commission + 350 € de ménage facturés.
  // 7 ménages dont 1 par Kevin : 6 × 28 € de prestataire, 7 × 7,50 € de linge, 7 × 3,20 € de produits, 7 × 6 € de route.
  const sans = comptes().feuille('appartement-travertin', '2026-12');
  expect(sans.ca).toBe(64200);
  expect(sans.couts).toBe(16800 + 5250 + 2240 + 4200);
  expect(sans.marge).toBe(35710);
  // Avec 20 % de TVA : les prix facturés sont TTC, seuls le linge et les produits portent une TVA à récupérer.
  const avec = comptes({ tva: true }).feuille('appartement-travertin', '2026-12');
  expect([avec.facture.commission.ht, avec.facture.menage.ht]).toEqual([24333, 29167]);
  expect(avec.facture.tva).toBe(4867 + 5833);
  expect(avec.couts).toBe(16800 + 4375 + 1867 + 4200);
  expect(avec.marge).toBe(53500 - 27242);
});

test('les marges par séjour font la marge du logement, et les logements font le résultat', () => {
  for (const tva of [false, true]) {
    const c = comptes({ tva });
    for (const mois of c.mois) {
      for (const { id } of c.base.logements) {
        const f = c.feuille(id, mois);
        const detail = [...f.sejours.map((s) => s.marge), ...f.autres.map((a) => a.marge)];
        expect(somme(detail), `${id} ${mois} ${tva}`).toBe(f.marge);
        for (const n of [f.ca, f.couts, f.marge, f.facture.ttc, ...detail]) expect(Number.isInteger(n)).toBe(true);
      }
      const s = sommer(c, [mois]);
      expect(s.marge).toBe(s.ca - s.couts);
      expect(s.resultat).toBe(s.marge - s.communs);
    }
    const tout = sommer(c, c.mois);
    expect(tout.resultat).toBe(somme(c.mois.map((m) => sommer(c, [m]).resultat)));
    expect(tout.taux).toBeCloseTo(tout.marge / tout.ca, 10);
  }
});

test('noter un ménage, un montant ou une dépense change le mois en cours, et lui seul', () => {
  const avant = comptes();
  const attente = avant.aConfirmer();
  expect(attente.length).toBeGreaterThan(0);
  const s = attente[0];
  const f0 = avant.feuille(s.logement, '2027-01');
  const etat = etatInitial(avant.base, JOUR);
  etat.menages[s.id] = { qui: 'Kevin', minutes: 75 };
  etat.montants[s.id] = 20005;
  etat.depenses.push({ id: 'd1', logement: s.logement, date: '2027-01-12', libelle: 'Joint', ttc: 1290, tva: true, refacturee: false });
  const apres = comptes(etat);
  const f1 = apres.feuille(s.logement, '2027-01');
  expect(apres.aConfirmer()).toHaveLength(attente.length - 1);
  expect(f1.menages).toBe(f0.menages + 1);
  expect(f1.minutes.menage).toBe(f0.minutes.menage + 75);
  expect(f1.couts).toBe(f0.couts + 750 + 320 + 600 + 1290); // Kevin ne coûte pas de prestataire
  expect(sommer(apres, ['2026-12'])).toEqual(sommer(avant, ['2026-12']));
  // Une avance refacturée ne change pas la marge.
  etat.depenses.push({ id: 'd2', logement: s.logement, date: '2027-01-12', libelle: 'Lampe', ttc: 3490, tva: true, refacturee: true });
  const avance = comptes(etat).feuille(s.logement, '2027-01');
  expect(avance.marge).toBe(f1.marge);
  expect(avance.facture.avances).toBe(f1.facture.avances + 3490);
});

test('écritures : débit égal au crédit, pièce par pièce, dans les deux régimes de TVA', () => {
  for (const tva of [false, true]) {
    const c = comptes({ tva });
    for (const mois of c.mois) {
      const lignes = ecritures(c, mois);
      const pieces = Map.groupBy(lignes, (l) => l.EcritureNum);
      expect(pieces.size).toBeGreaterThan(4);
      for (const [n, ls] of pieces) expect(somme(ls.map((l) => l.Debit)), `pièce ${n}`).toBe(somme(ls.map((l) => l.Credit)));
      const compte = (d: string) => somme(lignes.filter((l) => l.CompteNum.startsWith(d)).map((l) => l.Credit - l.Debit));
      const s = sommer(c, [mois]);
      expect(compte('70')).toBe(s.ca);
      expect(0 - compte('6')).toBe(s.couts + s.communs);
      expect(compte('467')).toBe(0); // les avances faites pour les propriétaires sont neutres
      expect(compte('4457')).toBe(s.tvaCollectee);
      expect(0 - compte('44566')).toBe(s.tvaDeductible);
      if (!tva) expect(lignes.some((l) => l.CompteNum.startsWith('445'))).toBe(false);
    }
  }
});

test('fichiers CSV : lisibles par un tableur français, totaux justes, marqués fictifs', () => {
  const c = comptes({ tva: true });
  const lire = (csv: string) => { expect(csv.startsWith('\ufeff')).toBe(true); return csv.slice(1).trimEnd().split('\r\n').map((l) => l.split(';')); };
  const nombre = (t: string) => Math.round(Number(t.replace(',', '.')) * 100);
  const fec = lire(enCsv(ecritures(c, '2026-12')));
  expect(fec[0]).toEqual([...COLONNES_FEC]);
  expect(fec[0]).toHaveLength(18);
  expect(fec[1][3]).toMatch(/^202612\d\d$/);
  expect(somme(fec.slice(1).map((l) => nombre(l[11])))).toBe(somme(fec.slice(1).map((l) => nombre(l[12]))));
  const ventes = lire(enCsv(journalVentes(c, ['2026-12'])));
  const ttc = ventes[0].indexOf('Total TTC');
  expect(somme(ventes.slice(1).map((l) => nombre(l[ttc])))).toBe(sommer(c, ['2026-12']).facture);
  for (const csv of [ecritures(c, '2026-12'), journalVentes(c, c.mois), journalAchats(c, c.mois), suiviTemps(c, c.mois), syntheseMarges(c, c.mois)].map(enCsv)) {
    const [entete, ...lignes] = lire(csv);
    expect(lignes.length).toBeGreaterThan(1);
    for (const l of lignes) { expect(l).toHaveLength(entete.length); expect(l.join(' ')).toMatch(/exemple/i); }
  }
});

test('CSV : un libellé piégé reste du texte', () => {
  expect(enCsv([{ Nom: '=1+1', Note: 'a;b "c"', Montant: 1234 }])).toBe('\ufeffNom;Note;Montant\r\n\'=1+1;"a;b ""c""";12,34\r\n');
});

test('dossier du mois : une archive que l’on peut ouvrir, avec tous les fichiers', () => {
  const c = comptes();
  const fichiers = dossierDuMois(c, '2026-12');
  expect(fichiers.map((f) => f.nom)).toHaveLength(5);
  const chemin = join(mkdtempSync(join(tmpdir(), 'gestion-')), 'dossier.zip');
  writeFileSync(chemin, zipper(fichiers));
  const sortie = execFileSync('unzip', ['-t', chemin], { encoding: 'utf8' });
  expect(sortie).toContain('No errors detected');
  for (const f of fichiers) { expect(f.nom).toMatch(/^EXEMPLE-/); expect(sortie).toContain(f.nom); }
  expect(execFileSync('unzip', ['-p', chemin, fichiers[0].nom], { encoding: 'utf8' })).toBe(fichiers[0].texte);
});
