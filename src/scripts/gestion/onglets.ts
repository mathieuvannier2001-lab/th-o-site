// Onglets : flèches du clavier, et adresse à partager (#marges).
import { $, $$, surClic } from './noyau';

export const montrer = (nom: string, focus = false) => {
  const onglets = $$<HTMLButtonElement>('[role=tab]');
  const choisi = onglets.find((o) => o.dataset.onglet === nom) ?? onglets[0];
  for (const o of onglets) {
    const oui = o === choisi;
    o.setAttribute('aria-selected', String(oui)); o.tabIndex = oui ? 0 : -1;
    document.getElementById(o.getAttribute('aria-controls')!)!.hidden = !oui;
  }
  if (focus) choisi.focus();
  choisi.scrollIntoView({ block: 'nearest', inline: 'nearest' });
};
export const aller = (nom: string, focus = false) => { montrer(nom, focus); history.replaceState(history.state, '', `#${nom}`); };

export function brancherOnglets() {
  const onglets = $$<HTMLButtonElement>('[role=tab]');
  onglets.forEach((o, i) => {
    o.addEventListener('click', () => aller(o.dataset.onglet!));
    o.addEventListener('keydown', (e) => {
      const vers = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: onglets.length - 1 }[e.key];
      if (vers === undefined) return;
      e.preventDefault();
      aller(onglets[(vers + onglets.length) % onglets.length].dataset.onglet!, true);
    });
  });
  // Sur téléphone, la rangée d'onglets déborde : un fondu au bord montre qu'elle continue.
  const rangee = $('[role=tablist]');
  const fondre = () => rangee.toggleAttribute('data-suite', rangee.scrollWidth - rangee.clientWidth - rangee.scrollLeft > 4);
  rangee.addEventListener('scroll', fondre, { passive: true });
  new ResizeObserver(fondre).observe(rangee);
  addEventListener('hashchange', () => montrer(location.hash.slice(1)));
  surClic('aller', (nom) => { aller(nom, true); scrollTo({ top: $('.gestion__corps').getBoundingClientRect().top + scrollY - 120 }); });
}
