// Ce qu'il reste au propriétaire selon la base et la TVA d'une commission de conciergerie.

export type Base = 'brut' | 'net';
export type Tva = 'comprise' | 'en-plus';
export type Saisie = {
  /** Prix des nuits payé par les voyageurs, hors ménage et taxe de séjour (€). */
  loyers: number;
  /** Commission de la conciergerie (%). */
  taux: number;
  /** Frais de la plateforme, TVA comprise (% des loyers). */
  plateforme: number;
};
export type Resultat = {
  plateforme: number;
  conciergerie: number;
  reste: number;
  /** Part réelle de la conciergerie dans les loyers (%). */
  part: number;
};

const TVA = 0.2;
const centimes = (n: number) => Math.round(n * 100) / 100;

/** `brut` : commission sur le prix payé par le voyageur ; `net` : sur ce que verse la plateforme. */
export function calculer({ loyers, taux, plateforme, base, tva }: Saisie & { base: Base; tva: Tva }): Resultat {
  const frais = (loyers * plateforme) / 100;
  const assiette = base === 'brut' ? loyers : loyers - frais;
  const conciergerie = ((assiette * taux) / 100) * (tva === 'en-plus' ? 1 + TVA : 1);
  return {
    plateforme: centimes(frais),
    conciergerie: centimes(conciergerie),
    reste: centimes(loyers - frais - conciergerie),
    part: Math.round((conciergerie / loyers) * 1000) / 10,
  };
}

/** Les quatre façons de lire un même taux, de la moins chère à la plus chère. */
export function comparer(saisie: Saisie) {
  const lectures: { base: Base; tva: Tva }[] = [
    { base: 'net', tva: 'comprise' },
    { base: 'net', tva: 'en-plus' },
    { base: 'brut', tva: 'comprise' },
    { base: 'brut', tva: 'en-plus' },
  ];
  return lectures.map((l) => ({ ...l, ...calculer({ ...saisie, ...l }) }));
}
