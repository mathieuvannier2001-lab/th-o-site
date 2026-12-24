// Ce que chacun reçoit. C'est ici, et seulement ici, qu'on décide : la page affiche ce qu'elle reçoit, rien n'y est caché.
// Les droits viennent toujours de l'espace tel qu'il est maintenant (équipe, propriétaires), jamais du cookie.
import { baseReelle } from '../data/gestion';
import type { Contexte } from '../lib/actions';
import { ajouter, jourParis } from '../lib/calendrier';
import { cleMois, etatVide, REGLE_VIDE, type Base, type Etat, type Tarif } from '../lib/gestion';
import { horloge } from './horloge';
import type { Acces } from './magasin';

/** Droits d'un accès, d'après l'espace du moment. null : la personne n'est plus enregistrée, ou plus au même titre. */
export function contexteDe({ role, qui, nom }: Pick<Acces, 'role' | 'qui' | 'nom'>, etat: Etat): Contexte | null {
  const maintenant = horloge.maintenant();
  const commun = { base: baseReelle, aujourdhui: jourParis(maintenant), maintenant: maintenant.toISOString(), qui, role };
  if (role === 'proprietaire') {
    const p = Object.hasOwn(etat.proprietaires, qui) ? etat.proprietaires[qui] : null;
    return p && { ...commun, nom: p.nom, logements: p.logements };
  }
  if (role === 'equipe' && qui === 'site') return { ...commun, nom, logements: [] };
  const p = Object.hasOwn(etat.equipe, qui) ? etat.equipe[qui] : null;
  return p && !p.parti && p.role === (role === 'equipe' ? 'associe' : 'menage') ? { ...commun, nom: p.nom, logements: [] } : null;
}

const garder = <T>(boite: Record<string, T>, test: (v: T, cle: string) => boolean, changer: (v: T, cle: string) => T = (v) => v) =>
  Object.fromEntries(Object.entries(boite).filter(([k, v]) => test(v, k)).map(([k, v]) => [k, changer(v, k)]));

export function baseDe(c: Contexte): Base {
  return c.role === 'proprietaire' ? {
    ...c.base, marque: { ...c.base.marque, nature: 'Relevé', mention: 'Document d’information. Ne remplace pas une facture.' },
    logements: c.base.logements.filter((l) => c.logements.includes(l.id)),
  } : c.base;
}

export function voir(etat: Etat, c: Contexte): Etat {
  if (c.role === 'equipe') return etat;
  if (c.role === 'menage') {
    const [du, au] = [ajouter(c.aujourdhui, -62), ajouter(c.aujourdhui, 120)];
    const sejours = garder(etat.sejours, (s) => s.depart >= du && s.arrivee <= au, ({ logement, arrivee, depart }) => ({ logement, arrivee, depart, plateforme: 'Autre' }));
    const present = (_: unknown, cle: string) => cle in sejours;
    const mien = (qui: string[]) => qui.includes(c.qui);
    return {
      ...etatVide(etat.debut),
      logements: garder(etat.logements, () => true, (l) => ({ ...l, tarifs: [] })),
      equipe: garder(etat.equipe, () => true, ({ nom, role }) => ({ nom, role, taux: [] })),
      sejours, ecartes: garder(etat.ecartes, present),
      // Le ménage d'un autre est fait : cela suffit, sa durée ne regarde que lui. Et aucun prix, pas même le sien.
      menages: garder(etat.menages, present, ({ prix: _, ...m }) => (mien(m.qui) ? m : { ...m, minutes: 0 })),
      hors: garder(etat.hors, (h) => h.date >= du && mien(h.qui), ({ prix: _, ...h }) => h),
      taches: garder(etat.taches, (t) => !t.fait),
      valides: garder(etat.valides, () => true, () => ({})),
    };
  }
  const ici = (x: { logement: string }) => c.logements.includes(x.logement);
  const valide = (logement: string, date: string) => cleMois(logement, date.slice(0, 7)) in etat.valides;
  const courant = c.aujourdhui.slice(0, 7);
  const sejours = garder(etat.sejours, (s, cle) => ici(s) && !etat.ecartes[cle], ({ logement, arrivee, depart, plateforme }) => ({ logement, arrivee, depart, plateforme }));
  /** Fait, et quand ; la durée, seulement une fois le mois validé. Jamais les prénoms de l'équipe. */
  const menage = <M extends { qui: string[]; minutes: number; le?: string; aucun?: true }>(m: M, montre: boolean) =>
    ({ qui: m.aucun ? [] : ['equipe'], minutes: montre ? m.minutes * m.qui.length : 0, ...(m.le && { le: m.le }), ...(m.aucun && { aucun: true as const }) });
  const tarif = ({ depuis, commission, menage: prix }: Tarif): Tarif => ({ depuis, commission, menage: prix, prestataire: null, linge: null, accueil: null, route: null });
  return {
    ...etatVide(etat.debut), tva: etat.tva,
    logements: Object.fromEntries(c.logements.map((id) => {
      const l = etat.logements[id] ?? REGLE_VIDE;
      return [id, { ...REGLE_VIDE, dureeAccueil: l.dureeAccueil, tarifs: l.tarifs.filter((t, i) => i === 0 || t.depuis <= courant).map(tarif) }];
    })),
    proprietaires: garder(etat.proprietaires, (_, cle) => cle === c.qui),
    sejours,
    menages: garder(etat.menages, (_, cle) => cle in sejours, (m, cle) => menage(m, valide(sejours[cle].logement, sejours[cle].depart))),
    hors: garder(etat.hors, ici, (h) => ({ logement: h.logement, date: h.date, libelle: h.libelle, facture: h.facture, ...menage(h, valide(h.logement, h.date)) })),
    montants: garder(etat.montants, (_, cle) => cle in sejours && valide(sejours[cle].logement, sejours[cle].depart)),
    // Un achat resté à votre charge n'apparaît pas : il ne lui est pas compté.
    depenses: garder(etat.depenses, (d) => ici(d) && d.refacturee && valide(d.logement, d.date), ({ par: _, ...d }) => d),
    temps: garder(etat.temps, ici, (t) => ({ logement: t.logement, date: t.date, quoi: t.quoi, detail: t.detail, minutes: valide(t.logement, t.date) ? t.minutes : 0, qui: 'equipe' })),
    valides: garder(etat.valides, (_, cle) => c.logements.includes(cle.split('|')[0]), ({ le }) => ({ le })),
    accords: garder(etat.accords, ici), demandes: garder(etat.demandes, ici), documents: garder(etat.documents, ici),
    releves: garder(etat.releves, (_, cle) => c.logements.includes(cle), ({ le }) => ({ le, muets: [] })),
  };
}

/** Un fichier s'ouvre s'il est cité dans ce que la personne a le droit de voir. */
export function peutOuvrir(id: string, etat: Etat, c: Contexte): boolean {
  if (c.role === 'equipe') return true;
  const vue = voir(etat, c);
  return Object.hasOwn(vue.documents, id) || Object.values(vue.depenses).some((d) => d.fichier === id);
}
