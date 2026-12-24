// Arche « Je cherche un logement » de l'accueil : les flèches, ou un glissement du doigt, posent une autre photo.
// Le reste de la porte mène toujours à la page des logements.
type Photo = { srcset: string; alt: string; position: string };

const calme = matchMedia('(prefers-reduced-motion: reduce)');
const arche = document.querySelector<HTMLElement>('.porte-entree__arche[data-photos]');
if (arche) relier(arche);

function relier(arche: HTMLElement) {
  const cadre = arche.querySelector<HTMLElement>('.cadre')!;
  const annonce = arche.querySelector<HTMLElement>('[data-annonce]')!;
  const premiere = cadre.querySelector('picture')!;
  const modele = premiere.querySelector('img')!;
  const photos: Photo[] = JSON.parse(arche.dataset.photos!);
  const total = photos.length + 1;
  const prets = new Map<number, Promise<HTMLPictureElement>>([[0, Promise.resolve(premiere)]]);
  let visee = 0;
  let vue = premiere;
  vue.dataset.vue = '';

  /** Charge la photo une seule fois ; après une coupure de réseau, on réessaie à la demande suivante. */
  const preparer = (index: number) => {
    const deja = prets.get(index);
    if (deja) return deja;
    const { srcset, alt, position } = photos[index - 1];
    const image = Object.assign(new Image(), { sizes: modele.sizes, srcset, alt, draggable: false });
    image.style.objectPosition = position;
    const promesse = image.decode().then(() => {
      const picture = document.createElement('picture');
      picture.append(image);
      cadre.append(picture);
      return picture;
    });
    prets.set(index, promesse);
    promesse.catch(() => prets.delete(index));
    return promesse;
  };

  const aller = async (sens: number) => {
    const index = (visee = (visee + sens + total) % total);
    const suivante = await preparer(index).catch(() => null);
    if (!suivante) return void (visee = (visee - sens + total) % total);
    // Clics rapides : seule la dernière photo demandée se pose.
    if (index !== visee || suivante === vue) return;
    const sortante = vue;
    vue = suivante;
    delete suivante.dataset.sort;
    suivante.dataset.vue = '';
    delete sortante.dataset.vue;
    annonce.textContent = `Photo ${index + 1} sur ${total} : ${suivante.querySelector('img')!.alt}`;
    void preparer((index + sens + total) % total).catch(() => {});
    if (calme.matches) return;
    sortante.dataset.sort = '';
    suivante
      .animate([{ opacity: 0, translate: `${sens * 6}% 0` }, { opacity: 1, translate: '0 0' }], { duration: 650, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' })
      .finished.then(() => delete sortante.dataset.sort, () => delete sortante.dataset.sort);
  };

  for (const fleche of arche.querySelectorAll<HTMLButtonElement>('[data-sens]')) {
    fleche.addEventListener('click', () => void aller(Number(fleche.dataset.sens)));
    fleche.addEventListener('keydown', (evenement) => {
      const sens = { ArrowLeft: -1, ArrowRight: 1 }[evenement.key];
      if (!sens) return;
      evenement.preventDefault();
      void aller(sens);
    });
  }

  const porte = arche.closest<HTMLElement>('.porte-entree')!;
  for (const geste of ['pointerenter', 'touchstart', 'focusin']) porte.addEventListener(geste, () => void preparer(1).catch(() => {}), { once: true, passive: true });

  let depart: Touch | null = null;
  porte.addEventListener('touchstart', (e) => { depart = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
  porte.addEventListener('touchend', (e) => {
    if (!depart) return;
    const dx = e.changedTouches[0].clientX - depart.clientX;
    const dy = e.changedTouches[0].clientY - depart.clientY;
    depart = null;
    if (Math.abs(dx) > 36 && Math.abs(dx) > 1.5 * Math.abs(dy)) void aller(dx < 0 ? 1 : -1);
  }, { passive: true });
}
