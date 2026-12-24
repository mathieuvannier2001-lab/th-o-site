// Comptes de l'espace de gestion : tout est calculé en centimes, et tout doit tomber juste.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { exemples } from '../src/data/exemple';
import { baseGestion, etatExemple } from '../src/data/exemple-gestion';
import { dossierDuMois, ecritures, enCsv, journalAchats, journalVentes, suiviTemps, syntheseMarges, COLONNES_FEC } from '../src/lib/gestion-exports';
import { etatVide, monterComptes, repartir, sommer, type Etat } from '../src/lib/gestion';
import { zipper } from '../src/lib/zip';

const JOUR = '2027-01-13';
const LOGEMENTS = [{ slug: 'appartement-travertin', nom: 'Appartement Travertin' }, { slug: 'studio-atelier', nom: 'Studio Atelier' }];
const comptes = (etat: Partial<Etat> = {}, jour = JOUR) => monterComptes(baseGestion(LOGEMENTS), { ...etatExemple(jour), ...etat }, jour);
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
  const etat = etatExemple(JOUR);
  etat.menages[s.id] = { qui: ['kevin'], minutes: 75 };
  etat.montants[s.id] = 20005;
  etat.depenses.d1 = { logement: s.logement, date: '2027-01-12', libelle: 'Joint', ttc: 1290, tva: true, refacturee: false };
  const apres = comptes(etat);
  const f1 = apres.feuille(s.logement, '2027-01');
  expect(apres.aConfirmer()).toHaveLength(attente.length - 1);
  expect(f1.menages).toBe(f0.menages + 1);
  expect(f1.minutes.menage).toBe(f0.minutes.menage + 75);
  expect(f1.couts).toBe(f0.couts + 750 + 320 + 600 + 1290); // Kevin ne coûte pas de prestataire
  expect(sommer(apres, ['2026-12'])).toEqual(sommer(avant, ['2026-12']));
  // Une avance refacturée ne change pas la marge.
  etat.depenses.d2 = { logement: s.logement, date: '2027-01-12', libelle: 'Lampe', ttc: 3490, tva: true, refacturee: true };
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

// Le vrai espace : on part de rien, et rien ne doit être inventé.
const base = baseGestion(LOGEMENTS);
const T = 'appartement-travertin';
const vrai = (faire: (e: Etat) => void, jour = '2027-02-20', debut = '2026-12') => {
  const e = etatVide(debut);
  e.equipe = { theo: { nom: 'Théo', role: 'associe', taux: [] }, kevin: { nom: 'Kevin', role: 'associe', taux: [] }, nadia: { nom: 'Nadia', role: 'menage', taux: [{ depuis: '2026-12', heure: 1500 }] }, lou: { nom: 'Lou', role: 'menage', taux: [] } };
  e.sejours = {
    a: { logement: T, arrivee: '2027-01-05', depart: '2027-01-08', plateforme: 'Airbnb' },
    b: { logement: T, arrivee: '2027-01-08', depart: '2027-01-10', plateforme: 'Booking.com' },
    c: { logement: T, arrivee: '2027-02-19', depart: '2027-02-22', plateforme: 'Autre' },
  };
  faire(e);
  return monterComptes(base, e, jour);
};

test('espace neuf : aucun chiffre inventé, et ce qui manque se sait', () => {
  const c = monterComptes(base, etatVide('2026-12'), '2026-12-24');
  expect(c.mois).toEqual(['2026-12']);
  expect(c.dernier).toBe('2026-12');
  expect([c.aConfirmer(), c.aValider(), c.prochains(10)]).toEqual([[], [], []]);
  expect(sommer(c, c.mois)).toMatchObject({ revenus: 0, ca: 0, couts: 0, resultat: 0, minutes: 0, taux: 0, parHeure: 0 });
  expect(c.feuille(T, '2026-12').pret).toBe(false);
});

test('tarif daté : chaque mois garde le sien, le premier vaut aussi pour avant', () => {
  const tarif = (depuis: string, commission: number, menage: number) => ({ depuis, commission, menage, prestataire: null, linge: null, accueil: null, route: null });
  const c = vrai((e) => {
    e.logements[T] = { dureeMenage: 90, dureeAccueil: 0, consignes: '', tarifs: [tarif('2027-02', 2550, 6000), tarif('2027-01', 2000, 5000)] };
    e.montants = { a: 30000, b: 20001 };
    e.menages = { a: { qui: ['theo'], minutes: 90 }, b: { qui: ['theo'], minutes: 60 } };
  });
  expect(c.feuille(T, '2026-12').tarif.commission).toBe(2000);
  expect(c.feuille(T, '2027-01').facture).toMatchObject({ commission: { ttc: 10000 }, menage: { ttc: 10000 } });
  expect(c.feuille(T, '2027-02').tarif).toMatchObject({ commission: 2550, menage: 6000 });
});

test('ménage à deux, à l’heure ou au forfait : heures et coûts justes', () => {
  const regle = { dureeMenage: 90, dureeAccueil: 0, consignes: '', tarifs: [{ depuis: '2026-12', commission: 2000, menage: 5000, prestataire: 2800, linge: null, accueil: null, route: null }] };
  const c = vrai((e) => { e.logements[T] = regle; e.menages = { a: { qui: ['theo', 'nadia'], minutes: 100 }, b: { qui: ['lou'], minutes: 60 } }; });
  const f = c.feuille(T, '2027-01');
  expect(f.couts).toBe(2500 + 2800); // Nadia : 1 h 40 à 15 € ; Lou, sans taux : le prix du logement
  expect(f.minutes.menage).toBe(260);
  expect(f.minutes.equipe).toBe(100);
  expect(c.heures(['2027-01'])).toEqual([
    { qui: 'theo', nom: 'Théo', menages: 1, minutes: 100, du: null, sansPrix: 0 }, { qui: 'nadia', nom: 'Nadia', menages: 1, minutes: 100, du: 2500, sansPrix: 0 }, { qui: 'lou', nom: 'Lou', menages: 1, minutes: 60, du: 2800, sansPrix: 0 },
  ]);
  expect(f.pieces.map((p) => [p.fournisseur, p.ttc])).toEqual([['Nadia', 2500], ['Lou', 2800]]);
});

test('prix propre à un ménage : à l’heure ou au ménage, il remplace l’habituel, et lui seul', () => {
  const regle = { dureeMenage: 90, dureeAccueil: 0, consignes: '', tarifs: [{ depuis: '2026-12', commission: 2000, menage: 5000, prestataire: 2800, linge: null, accueil: null, route: null }] };
  const c = vrai((e) => {
    e.logements[T] = regle;
    e.menages = {
      a: { qui: ['nadia', 'lou'], minutes: 100, prix: { nadia: { mode: 'heure', montant: 2100 } } }, // 35 € au lieu de 25 € ; Lou garde le prix du logement
      b: { qui: ['nadia'], minutes: 60 }, // retour à 15 € de l'heure
      c: { qui: ['lou'], minutes: 60 },
    };
    e.hors.h = { logement: T, date: '2027-01-20', libelle: 'Vitres', facture: false, qui: ['lou'], minutes: 120, prix: { lou: { mode: 'forfait', montant: 9050 } } };
  });
  const f = c.feuille(T, '2027-01');
  expect(f.sejours.map((s) => s.cout)).toEqual([3500 + 2800, 1500]);
  expect(f.autres.map((x) => x.cout)).toEqual([9050]);
  expect(f.dus).toEqual({ nadia: 5000, lou: 11850 });
  expect(f.couts).toBe(16850);
  expect(f.pieces.map((p) => [p.fournisseur, p.compte, p.ttc])).toEqual([['Nadia', '611000', 5000], ['Lou', '611000', 11850]]);
  expect(c.prixDe(f.sejours[0].fait!, T, '2027-01')).toEqual([{ qui: 'nadia', ttc: 3500, propre: true }, { qui: 'lou', ttc: 2800, propre: false }]);
});

test('ménage payé sans aucun prix : compté à zéro, et signalé', () => {
  const c = vrai((e) => { e.menages = { a: { qui: ['lou'], minutes: 60 }, b: { qui: ['lou'], minutes: 60, prix: { lou: { mode: 'forfait', montant: 4000 } } } }; });
  expect(c.heures(['2027-01'])).toEqual([{ qui: 'lou', nom: 'Lou', menages: 2, minutes: 120, du: 4000, sansPrix: 1 }]);
  const lignes = suiviTemps(c, ['2027-01']);
  expect(lignes.map((l) => l['À payer'])).toEqual(['à régler', 4000]);
});

test('pas de ménage après un séjour : confirmé, ni facturé ni compté', () => {
  const c = vrai((e) => { e.menages = { a: { qui: [], minutes: 0, aucun: true } }; });
  expect(c.aConfirmer().map((s) => s.id)).toEqual(['b']);
  expect(c.feuille(T, '2027-01').menages).toBe(0);
});

test('ménage à part : compté dans les heures, facturé seulement si on le dit', () => {
  const hors = (facture: boolean) => vrai((e) => {
    e.logements[T] = { dureeMenage: 90, dureeAccueil: 0, consignes: '', tarifs: [{ depuis: '2026-12', commission: 2000, menage: 5000, prestataire: null, linge: 700, accueil: null, route: null }] };
    e.hors.h = { logement: T, date: '2027-01-20', libelle: 'Grand ménage', facture, qui: ['kevin'], minutes: 180 };
  }).feuille(T, '2027-01');
  expect([hors(true).facture.menage.ttc, hors(false).facture.menage.ttc]).toEqual([5000, 0]);
  expect([hors(false).menages, hors(false).minutes.menage, hors(false).marge]).toEqual([1, 180, -700]);
});

test('dates écartées : ni séjour, ni ménage à noter ; les ménages en retard restent visibles', () => {
  const c = vrai((e) => { e.ecartes = { b: true }; });
  expect(c.aConfirmer().map((s) => s.id)).toEqual(['a']);
  expect(c.feuille(T, '2027-01').nuits).toBe(3);
  expect(c.aValider().map((f) => `${f.logement} ${f.mois}`)).toEqual([`${T} 2027-01`]);
});

test('arrivée le jour même du départ : on le voit', () => {
  const c = vrai(() => {});
  expect(c.arriveeApres({ id: 'a', logement: T, depart: '2027-01-08' })).toBe('2027-01-08');
  expect(c.arriveeApres({ id: 'c', logement: T, depart: '2027-02-22' })).toBeNull();
});
