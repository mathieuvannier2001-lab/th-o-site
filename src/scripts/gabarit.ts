// Petit gabarit HTML : tout ce qui est inséré est échappé, sauf un morceau déjà écrit avec `html`.
// Les textes gardent des espaces ordinaires dans le code : les insécables du français sont posées ici.
class Morceau { constructor(readonly texte: string) {} }
const echapper = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const espaces = (t: string) => t.replace(/ ([?!;])/g, '\u202f$1').replace(/ ([:»€%])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
const ecrit = (v: unknown): string => (Array.isArray(v) ? v.map(ecrit).join('') : v instanceof Morceau ? v.texte : v === false || v === null || v === undefined ? '' : echapper(espaces(String(v))));
export const html = (textes: TemplateStringsArray, ...valeurs: unknown[]) =>
  new Morceau(textes.reduce((tout, t, i) => tout + (i ? ecrit(valeurs[i - 1]) : '') + espaces(t), ''));
export type { Morceau };
export const poser = (ou: Element, quoi: Morceau) => { ou.innerHTML = quoi.texte; };
