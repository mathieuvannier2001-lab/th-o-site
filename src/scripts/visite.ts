// Photos d'un logement : flèches, glissement au doigt ou à la souris, pièce et compteur.
// Deux usages : la carte (l'arche est la piste, les photos suivantes arrivent à la demande) et la
// galerie de la fiche sur téléphone (la bande existe déjà). Sans ce script, la première photo et son lien restent.
type PhotoVisite = { srcset: string; alt: string; piece: string; position?: string };

const calme = matchMedia('(prefers-reduced-motion: reduce)');

for (const visite of document.querySelectorAll<HTMLElement>('[data-visite]')) {
  const piste = visite.querySelector<HTMLElement>('.visite__piste');
  if (piste) relier(visite, piste);
}

function relier(visite: HTMLElement, piste: HTMLElement) {
  const piece = visite.querySelector<HTMLElement>('[data-piece-vue]')!;
  const position = visite.querySelector<HTMLElement>('[data-position]')!;
  const annonce = visite.querySelector<HTMLElement>('[data-annonce]')!;
  const aVenir: PhotoVisite[] = JSON.parse(visite.dataset.photos ?? '[]');
  const couverture = piste.querySelector('img')!;

  // Carte : une place par photo, remplie quand on s'en approche.
  const places = aVenir.map(() => Object.assign(document.createElement('span'), { className: 'visite__vue' }));
  piste.append(...places);
  const vues = [...piste.children] as HTMLElement[];
  const infos = aVenir.length
    ? [{ alt: couverture.alt, piece: piece.textContent! }, ...aVenir]
    : vues.map((vue) => ({ alt: vue.querySelector('img')!.alt, piece: vue.querySelector<HTMLElement>('[data-piece]')!.dataset.piece! }));

  const demandees = new Set<number>();
  const charger = async (index: number) => {
    const place = places[index - 1];
    if (!place || demandees.has(index)) return;
    demandees.add(index);
    const { srcset, alt, position: cadrage } = aVenir[index - 1];
    const image = Object.assign(new Image(), { sizes: couverture.sizes, srcset, alt, draggable: false });
    if (cadrage) image.style.objectPosition = cadrage;
    try {
      await image.decode();
    } catch {
      demandees.delete(index); // Réseau coupé : on réessaiera au prochain passage.
      return;
    }
    place.append(image);
    if (!calme.matches) image.animate({ opacity: [0, 1] }, { duration: 350, easing: 'ease' });
  };

  let courante = 0;
  /** Photo visée par une flèche, tant que le défilement ne l'a pas atteinte. */
  let visee: number | null = null;
  let minuterie = 0;

  const marquer = (index: number) => {
    if (index === courante) return;
    courante = index;
    piece.textContent = infos[index].piece;
    position.textContent = String(index + 1);
    annonce.textContent = `Photo ${index + 1} sur ${vues.length} : ${infos[index].alt}`;
    for (const i of [index, index + 1, index - 1]) void charger(i);
  };
  const place = (index: number) =>
    vues[index].getBoundingClientRect().left - piste.getBoundingClientRect().left + piste.scrollLeft - (parseFloat(getComputedStyle(piste).scrollPaddingLeft) || 0);
  const plusProche = () => {
    const max = piste.scrollWidth - piste.clientWidth;
    if (max > 0 && piste.scrollLeft >= max - 2) return vues.length - 1;
    const ecarts = vues.map((_, i) => Math.abs(place(i) - piste.scrollLeft));
    return ecarts.indexOf(Math.min(...ecarts));
  };
  const aller = (index: number) => {
    const suivante = (index + vues.length) % vues.length;
    const tour = suivante !== index; // De la dernière à la première, ou l'inverse : un fondu, pas une course.
    visee = suivante;
    clearTimeout(minuterie);
    minuterie = window.setTimeout(arrivee, 900);
    marquer(suivante);
    piste.scrollTo({ left: place(suivante), behavior: tour || calme.matches ? 'instant' : 'smooth' });
    if (tour && !calme.matches) piste.animate({ opacity: [0.2, 1] }, { duration: 420, easing: 'ease' });
  };
  const arrivee = () => {
    visee = null;
    marquer(plusProche());
  };

  for (const fleche of visite.querySelectorAll<HTMLButtonElement>('[data-sens]')) {
    fleche.addEventListener('click', () => aller((visee ?? courante) + Number(fleche.dataset.sens)));
    fleche.addEventListener('keydown', (evenement) => {
      const sens = { ArrowLeft: -1, ArrowRight: 1 }[evenement.key];
      if (!sens) return;
      evenement.preventDefault();
      aller((visee ?? courante) + sens);
    });
  }
  let image = 0;
  piste.addEventListener(
    'scroll',
    () => {
      image ||= requestAnimationFrame(() => {
        image = 0;
        if (visee === null) marquer(plusProche());
      });
    },
    { passive: true },
  );
  piste.addEventListener('scrollend', () => visee !== null && plusProche() === visee && arrivee());
  piste.addEventListener('touchstart', () => (visee = null), { passive: true });
  visite.addEventListener('pointerenter', () => charger(1), { once: true });

  if (!aVenir.length) return;
  glisserALaSouris(piste, () => aller(Math.max(0, Math.min(vues.length - 1, plusProche()))));

  // La deuxième photo est prête quand la carte arrive à l'écran ; à la toute première, elle se laisse deviner.
  const regard = new IntersectionObserver(
    async ([entree]) => {
      if (!entree.isIntersecting) return;
      regard.disconnect();
      await charger(1);
      if (calme.matches || dejaInvite()) return;
      setTimeout(() => {
        if (courante !== 0 || piste.scrollLeft > 0) return;
        for (const vue of vues.slice(0, 2)) {
          vue.animate({ translate: ['0 0', '-16% 0', '0 0'] }, { id: 'invitation', duration: 1300, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' });
        }
      }, 1400);
    },
    { threshold: 0.45 },
  );
  regard.observe(visite);
}

/** Vrai si l'invitation à glisser a déjà été montrée pendant cette visite. */
function dejaInvite() {
  try {
    if (sessionStorage.getItem('ss-visite')) return true;
    sessionStorage.setItem('ss-visite', '1');
    return false;
  } catch {
    return true;
  }
}

/** À la souris, la photo suit la main ; relâchée, la plus proche se cale. Le clic qui finit un glissement n'ouvre rien. */
function glisserALaSouris(piste: HTMLElement, caler: () => void) {
  let depart: { x: number; gauche: number } | null = null;
  let glisse = false;
  piste.addEventListener('dragstart', (evenement) => evenement.preventDefault());
  piste.addEventListener('pointerdown', (evenement) => {
    if (evenement.pointerType !== 'mouse' || evenement.button !== 0) return;
    depart = { x: evenement.clientX, gauche: piste.scrollLeft };
    glisse = false;
  });
  addEventListener('pointermove', (evenement) => {
    if (!depart || evenement.pointerType !== 'mouse') return;
    const ecart = evenement.clientX - depart.x;
    if (!glisse && Math.abs(ecart) < 6) return;
    glisse = true;
    piste.dataset.glisse = '';
    piste.scrollLeft = depart.gauche - ecart * 1.35;
  });
  const lacher = () => {
    if (!depart) return;
    depart = null;
    if (!glisse) return;
    caler();
    setTimeout(() => delete piste.dataset.glisse, 500);
  };
  addEventListener('pointerup', lacher);
  addEventListener('pointercancel', lacher);
  piste.addEventListener(
    'click',
    (evenement) => {
      if (!glisse) return;
      glisse = false;
      evenement.preventDefault();
      evenement.stopPropagation();
    },
    { capture: true },
  );
}
