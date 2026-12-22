// Amélioration progressive des formulaires (étude propriétaire, contact).
// Sans JavaScript : validation native du navigateur, toutes les étapes visibles, envoi POST classique.
// Avec JavaScript : messages d'erreur en clair sous chaque champ, formulaire d'étude en trois étapes.
type Champ = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function champsDe(conteneur: ParentNode): Champ[] {
  return [...conteneur.querySelectorAll<Champ>('input, select, textarea')].filter(
    (champ) => champ.type !== 'hidden' && champ.name !== 'bot-field' && !champ.closest('[hidden]:not(fieldset)'),
  );
}

function messageDe(champ: Champ): string {
  const etat = champ.validity;
  if (etat.valid) return '';
  if (etat.valueMissing) return champ.dataset.manquant ?? 'Ce champ est obligatoire.';
  return champ.dataset.invalide ?? champ.dataset.manquant ?? 'Vérifiez ce champ.';
}

function signaler(champ: Champ, message: string) {
  const erreur = document.getElementById(`erreur-${champ.name}`);
  if (message) champ.setAttribute('aria-invalid', 'true');
  else champ.removeAttribute('aria-invalid');
  if (erreur) {
    erreur.textContent = message;
    erreur.hidden = !message;
  }
}

/** Valide une liste de champs, affiche les messages et renvoie le premier champ en erreur. */
function valider(champs: Champ[]): Champ | null {
  let premier: Champ | null = null;
  for (const champ of champs) {
    const message = messageDe(champ);
    signaler(champ, message);
    if (message && !premier) premier = champ;
  }
  return premier;
}

for (const form of document.querySelectorAll<HTMLFormElement>('form[data-valider]')) {
  form.noValidate = true;
  const champs = champsDe(form);

  // Un champ signalé se corrige en direct dès qu'il devient valide.
  for (const champ of champs) {
    const evenement = champ instanceof HTMLSelectElement || champ.type === 'checkbox' || champ.type === 'radio' ? 'change' : 'input';
    champ.addEventListener(evenement, () => {
      if (champ.getAttribute('aria-invalid') === 'true') signaler(champ, messageDe(champ));
    });
  }

  const etapes = [...form.querySelectorAll<HTMLFieldSetElement>('fieldset[data-etape]')];
  const statut = form.querySelector<HTMLElement>('[data-statut]');
  const reperes = [...form.querySelectorAll<HTMLElement>('[data-repere]')];
  let courante = 0;

  const montrer = (index: number, deplacerFocus = true) => {
    // Sens du changement d'étape : l'étape suivante arrive de droite, la précédente de gauche.
    if (index !== courante) form.dataset.sens = index > courante ? 'avant' : 'arriere';
    courante = index;
    etapes.forEach((etape, n) => { etape.hidden = n !== index; });
    reperes.forEach((repere, n) => {
      repere.toggleAttribute('data-fait', n < index);
      if (n === index) repere.setAttribute('aria-current', 'step');
      else repere.removeAttribute('aria-current');
    });
    const titre = etapes[index].querySelector('legend')?.textContent?.trim() ?? '';
    if (statut) statut.textContent = `Étape ${index + 1} sur ${etapes.length}\u00a0: ${titre}`;
    if (deplacerFocus) {
      form.scrollIntoView({ block: 'start' });
      champsDe(etapes[index])[0]?.focus({ preventScroll: true });
    }
  };

  if (etapes.length > 1) {
    form.classList.add('est-par-etapes');
    form.querySelectorAll<HTMLElement>('[data-navigation]').forEach((element) => { element.hidden = false; });
    form.querySelectorAll('[data-suivant]').forEach((bouton) =>
      bouton.addEventListener('click', () => {
        const enErreur = valider(champsDe(etapes[courante]));
        if (enErreur) enErreur.focus();
        else montrer(courante + 1);
      }),
    );
    form.querySelectorAll('[data-precedent]').forEach((bouton) =>
      bouton.addEventListener('click', () => montrer(courante - 1)),
    );
    montrer(0, false);
  }

  const envoyer = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  const libelle = envoyer?.textContent ?? '';
  // Retour arrière depuis la page de confirmation (cache du navigateur) : le formulaire redevient prêt.
  addEventListener('pageshow', (evenement) => {
    if (!evenement.persisted || !envoyer) return;
    form.removeAttribute('aria-busy');
    envoyer.removeAttribute('data-envoi');
    envoyer.textContent = libelle;
  });

  form.addEventListener('submit', (evenement) => {
    // Un envoi est déjà parti : un second clic ne renvoie rien.
    if (form.getAttribute('aria-busy') === 'true') {
      evenement.preventDefault();
      return;
    }
    const enErreur = valider(champs);
    if (!enErreur) {
      // Envoi natif vers la page de confirmation ; le bouton annonce l'attente.
      form.setAttribute('aria-busy', 'true');
      if (envoyer) {
        envoyer.dataset.envoi = '';
        envoyer.textContent = 'Envoi en cours…';
      }
      return;
    }
    evenement.preventDefault();
    const etape = etapes.findIndex((e) => e.contains(enErreur));
    if (etape >= 0 && etape !== courante) montrer(etape, false);
    enErreur.focus();
  });
}
