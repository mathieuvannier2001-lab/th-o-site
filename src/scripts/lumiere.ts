// Lumière sous la main : clarté des cartes (--x, --y), angle du soleil (--soleil), disque « Voir ».
// Rien d'indispensable ici : sans ce script, le site s'affiche et se lit de la même façon.
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const souris = matchMedia('(hover: hover) and (pointer: fine)');

// 1. Clarté là où l'on pointe.
for (const cible of document.querySelectorAll<HTMLElement>('[data-lumiere]')) {
  cible.addEventListener(
    'pointermove',
    (evenement) => {
      if (evenement.pointerType === 'touch') return;
      const cadre = cible.getBoundingClientRect();
      cible.style.setProperty('--x', `${(evenement.clientX - cadre.left).toFixed(1)}px`);
      cible.style.setProperty('--y', `${(evenement.clientY - cadre.top).toFixed(1)}px`);
    },
    { passive: true },
  );
}

// 2. Le soleil suit la souris : de -1 (bord gauche de l'écran) à 1 (bord droit).
const ouverture = document.querySelector<HTMLElement>('.ouverture-claire');
if (ouverture) {
  let image = 0;
  addEventListener(
    'pointermove',
    (evenement) => {
      if (image || calme.matches || !souris.matches || evenement.pointerType === 'touch') return;
      image = requestAnimationFrame(() => {
        image = 0;
        if (ouverture.getBoundingClientRect().bottom < 0) return;
        ouverture.style.setProperty('--soleil', ((evenement.clientX / innerWidth) * 2 - 1).toFixed(3));
      });
    },
    { passive: true },
  );
}

// 3. Disque « Voir » : il rattrape la souris avec un léger retard, sur la photo seulement.
const zones = document.querySelectorAll<HTMLElement>('[data-voir]');
if (zones.length && souris.matches && !calme.matches) {
  const disque = document.createElement('span');
  disque.className = 'disque-voir';
  disque.setAttribute('aria-hidden', 'true');
  document.body.append(disque);
  const but = { x: 0, y: 0 };
  const ici = { x: 0, y: 0 };
  let anime = 0;
  const suivre = () => {
    ici.x += (but.x - ici.x) * 0.2;
    ici.y += (but.y - ici.y) * 0.2;
    disque.style.translate = `${ici.x.toFixed(1)}px ${ici.y.toFixed(1)}px`;
    const loin = Math.abs(but.x - ici.x) + Math.abs(but.y - ici.y) > 0.3;
    anime = loin || disque.hasAttribute('data-visible') ? requestAnimationFrame(suivre) : 0;
  };
  const cacher = () => disque.removeAttribute('data-visible');
  for (const zone of zones) {
    zone.addEventListener(
      'pointermove',
      (evenement) => {
        const photo = (zone.querySelector('.cadre') ?? zone).getBoundingClientRect();
        const { clientX: x, clientY: y } = evenement;
        // Sur une flèche, le disque laisse la place.
        const bouton = (evenement.target as Element).closest('button');
        if (bouton && bouton !== zone) return cacher();
        if (x < photo.left || x > photo.right || y < photo.top || y > photo.bottom) return cacher();
        Object.assign(but, { x, y });
        if (!disque.hasAttribute('data-visible')) {
          Object.assign(ici, but);
          disque.textContent = zone.dataset.voir || 'Voir';
          disque.setAttribute('data-visible', '');
        }
        anime ||= requestAnimationFrame(suivre);
      },
      { passive: true },
    );
    zone.addEventListener('pointerleave', cacher);
  }
  addEventListener('scroll', cacher, { passive: true });
}
