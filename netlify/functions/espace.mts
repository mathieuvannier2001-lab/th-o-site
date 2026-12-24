// Serveur de l'espace privé : entrée par lien, lecture filtrée selon la personne, saisies contrôlées, fichiers, agenda.
// Tout passe par une session, sauf l'entrée et l'agenda (qui a sa propre adresse signée).
// Sans ESPACE_SECRET réglé sur Netlify, tout répond « fermé ». Tests : tests/espace-serveur.spec.ts.
import { randomBytes } from 'node:crypto';
import { appliquer, Refus, type Action, type Contexte, type Role } from '../../src/lib/actions';
import { ecrireAgenda } from '../../src/lib/agenda';
import type { Etat } from '../../src/lib/gestion';
import { cleAcces, cleAgenda, configure, couper, creerLien, entrer, lireAgenda, oublier, reconnaitre } from '../../src/serveur/acces';
import { synchroniser } from '../../src/serveur/calendriers';
import { liensDe, plateformeDe } from '../../src/serveur/flux';
import { changerDocument, lireDocument, magasin, type Acces } from '../../src/serveur/magasin';
import { baseDe, contexteDe, peutOuvrir, voir } from '../../src/serveur/voir';

const TAILLE_MAX = 4_400_000;
const PRIVE = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', Vary: 'Cookie' };
const repondre = (corps: unknown, status = 200, entetes: Record<string, string> = {}) => Response.json(corps, { status, headers: { ...PRIVE, ...entetes } });
const non = (status: number, erreur: string) => repondre({ erreur }, status);

/** `autres` : les autres espaces ouverts sur le même appareil. */
type Session = { cle: string; acces: Acces; etat: Etat; c: Contexte; renouveler?: string; autres?: Role[] };

/** Ce que reçoit la page : l'espace vu par cette personne, et, pour l'équipe, la liste des accès. */
async function tableau({ cle, acces, etat, c, autres = [] }: Session) {
  const equipe = c.role === 'equipe';
  const [tous, copies] = equipe ? await Promise.all([lireDocument('acces').then((d) => d.valeur), magasin().list({ prefix: 'sauvegardes/' })]) : [];
  return {
    role: c.role, qui: c.qui, nom: c.nom, aujourdhui: c.aujourdhui, base: baseDe(c), etat: voir(etat, c), autres,
    ...(c.role !== 'proprietaire' && { agenda: cleAgenda(cle, acces) }),
    ...(equipe && {
      acces: Object.entries(tous!).filter(([, a]) => !a.coupe && contexteDe(a, etat)).map(([k, a]) => ({ cle: k, role: a.role, qui: a.qui, nom: contexteDe(a, etat)!.nom, vuLe: a.vuLe, lienJusquau: a.lien?.finLe ?? null })),
      calendriers: Object.fromEntries(c.base.logements.map((l) => [l.id, liensDe(l.id).map(plateformeDe)])),
      copies: copies!.blobs.map((b) => b.key.split('/')[1]).sort().at(-1) ?? null,
    }),
  };
}

/** Le vrai type d'un fichier, lu dans ses premiers octets : le nom et l'annonce du navigateur ne comptent pas. */
function typeDe(o: Uint8Array): string | null {
  const debut = (...octets: number[]) => octets.every((x, i) => o[i] === x);
  if (debut(0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (debut(0x89, 0x50, 0x4e, 0x47)) return 'image/png';
  if (debut(0x25, 0x50, 0x44, 0x46)) return 'application/pdf';
  return debut(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...o.slice(8, 12)) === 'WEBP' ? 'image/webp' : null;
}

async function recevoirFichier(requete: Request, url: URL, s: Session) {
  const nom = (url.searchParams.get('nom') ?? '').replace(/[^\p{L}\p{N} ._()'-]+/gu, ' ').replace(/ +/g, ' ').trim().slice(-100) || 'fichier';
  const logement = url.searchParams.get('logement') ?? '';
  const document = url.searchParams.get('genre') === 'document';
  if (document && !s.c.base.logements.some((l) => l.id === logement)) throw new Refus('Choisissez un logement de la liste.');
  if (Number(requete.headers.get('content-length') ?? 0) > TAILLE_MAX) throw new Refus('Fichier trop lourd : 4 Mo au plus.');
  const octets = new Uint8Array(await requete.arrayBuffer());
  if (octets.length > TAILLE_MAX) throw new Refus('Fichier trop lourd : 4 Mo au plus.');
  const type = typeDe(octets);
  if (!type) throw new Refus('Choisissez une photo (JPEG, PNG, WebP) ou un PDF.');
  const id = randomBytes(16).toString('hex');
  await magasin().set(`fichiers/${id}`, octets.buffer as ArrayBuffer, { metadata: { type, nom } });
  if (!document) return repondre({ id, nom });
  const { valeur } = await changerDocument('etat', (avant) => {
    const etat = structuredClone(avant);
    etat.documents[id] = { logement, nom, type, taille: octets.length, le: s.c.maintenant, par: s.c.nom };
    etat.historique.unshift({ le: s.c.maintenant, par: s.c.nom, texte: `Document ajouté : ${nom}` });
    return { valeur: etat, retour: null };
  });
  return repondre(await tableau({ ...s, etat: valeur }));
}

async function envoyerFichier(id: string, s: Session) {
  const lu = /^[a-f0-9]{32}$/.test(id) && peutOuvrir(id, s.etat, s.c) ? await magasin().getWithMetadata(`fichiers/${id}`, { type: 'arrayBuffer' }) : null;
  if (!lu) return non(404, 'Fichier introuvable.');
  const { type, nom } = lu.metadata as { type: string; nom: string };
  return new Response(lu.data, { headers: { ...PRIVE, 'Content-Type': type, 'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(nom).replace(/['()*]/g, (x) => `%${x.charCodeAt(0).toString(16)}`)}`, 'Content-Security-Policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'" } });
}

async function gererAcces(corps: { quoi?: unknown; cle?: unknown; role?: unknown; qui?: unknown }, s: Session) {
  if (corps.quoi === 'couper') {
    if (corps.cle === s.cle) throw new Refus('Vous ne pouvez pas couper votre propre accès.');
    await couper(String(corps.cle));
    return repondre(await tableau(s));
  }
  const role = corps.role as Role;
  const qui = String(corps.qui ?? '');
  if (corps.quoi !== 'creer' || !['equipe', 'menage', 'proprietaire'].includes(role) || !/^[a-z0-9-]{1,60}$/.test(qui)) throw new Refus('Demande illisible. Rechargez la page.');
  const c = contexteDe({ role, qui, nom: '' }, s.etat);
  if (!c || qui === 'site') throw new Refus('Enregistrez d’abord cette personne dans les réglages.');
  const { jeton, finLe } = await creerLien(role, qui, c.nom);
  return repondre({ ...(await tableau(s)), cle: cleAcces(role, qui), jeton, finLe });
}

async function traiter(requete: Request): Promise<Response> {
  const url = new URL(requete.url);
  const [action = '', ...suite] = url.pathname.replace(/^\/api\/espace\//, '').split('/');
  const lecture = requete.method === 'GET';
  if (!(lecture ? ['etat', 'fichier', 'agenda'] : ['entrer', 'sortir', 'agir', 'acces', 'fichier', 'synchroniser']).includes(action) || !['GET', 'POST'].includes(requete.method)) return non(404, 'Adresse inconnue.');
  if (!configure()) return non(503, 'L’espace n’est pas encore ouvert.');

  if (action === 'agenda') {
    const a = await lireAgenda(decodeURIComponent(suite.join('/')).replace(/\.ics$/, ''));
    const { valeur: etat } = await lireDocument('etat');
    const c = a && contexteDe(a, etat);
    if (!c) return non(404, 'Agenda introuvable.');
    return new Response(ecrireAgenda(c.base, voir(etat, c), c.aujourdhui, c.maintenant), { headers: { ...PRIVE, 'Content-Type': 'text/calendar; charset=utf-8' } });
  }
  if (!lecture) {
    // Une page d'un autre site ne peut pas écrire à la place de quelqu'un.
    const origine = requete.headers.get('origin');
    if (!origine || !URL.canParse(origine) || new URL(origine).host !== url.host) return non(403, 'Demande refusée.');
    if (action !== 'fichier' && !requete.headers.get('content-type')?.startsWith('application/json')) return non(415, 'Demande refusée.');
  }
  const corps = !lecture && action !== 'fichier' ? await requete.json().catch(() => null) as Record<string, unknown> | null : null;

  if (action === 'entrer') {
    const session = await entrer(corps?.jeton);
    const { valeur: etat } = await lireDocument('etat');
    return session && contexteDe(session.acces, etat)
      ? repondre({ role: session.acces.role }, 200, { 'Set-Cookie': session.cookie })
      : non(401, 'Ce lien ne marche plus. Demandez-en un nouveau.');
  }
  if (action === 'sortir') {
    const sortie = repondre({});
    for (const c of oublier) sortie.headers.append('Set-Cookie', c);
    return sortie;
  }

  const reconnus = await reconnaitre(requete);
  const { valeur: etat } = reconnus.length ? await lireDocument('etat') : { valeur: null };
  const sessions = reconnus.flatMap((r): Session[] => { const c = contexteDe(r.acces, etat!); return c ? [{ ...r, etat: etat!, c }] : []; });
  // La page dit dans quel espace elle est. Pour lire son accueil, un autre espace ouvert fait l'affaire ; pour écrire, jamais.
  const voulu = url.searchParams.get('espace');
  const fichier = lecture && action === 'fichier' ? suite[0] ?? '' : null;
  const s = fichier !== null ? sessions.find((x) => peutOuvrir(fichier, x.etat, x.c)) ?? sessions[0]
    : sessions.find((x) => x.c.role === voulu) ?? (action === 'etat' || !voulu ? sessions[0] : undefined);
  if (!s) return non(401, 'Connectez-vous avec votre lien.');
  s.autres = sessions.filter((x) => x !== s).map((x) => x.c.role);
  const { c } = s;

  if (action === 'etat') return repondre(await tableau(s), 200, s.renouveler ? { 'Set-Cookie': s.renouveler } : {});
  if (fichier !== null) return envoyerFichier(fichier, s);
  if (action === 'agir') {
    const actions = corps?.actions as Action[];
    const { valeur } = await changerDocument('etat', (avant) => {
      // Relu au moment d'écrire : les droits et les données peuvent avoir changé depuis l'affichage.
      const alors = contexteDe(s.acces, avant);
      if (!alors) throw new Refus('Votre accès a été coupé.');
      return { valeur: appliquer(avant, actions, alors).etat, retour: null };
    });
    await Promise.all(actions.filter((a) => a.ou === 'documents' && a.valeur === null && /^[a-f0-9]{32}$/.test(a.cle)).map((a) => magasin().delete(`fichiers/${a.cle}`)));
    return repondre(await tableau({ ...s, etat: valeur }));
  }
  if (c.role !== 'equipe') return non(403, 'Action réservée à Théo et Kevin.');
  if (action === 'acces') return gererAcces(corps ?? {}, s);
  if (action === 'fichier') return recevoirFichier(requete, url, s);
  // Pas deux relevés de suite : les plateformes n'aiment pas être interrogées sans arrêt.
  const recent = Object.values(s.etat.releves).some((r) => Date.parse(c.maintenant) - Date.parse(r.le) < 60_000);
  return repondre(await tableau(recent ? s : { ...s, etat: (await synchroniser()).valeur }));
}

export default async function espace(requete: Request): Promise<Response> {
  try {
    return await traiter(requete);
  } catch (erreur) {
    if (erreur instanceof Refus) return non(422, erreur.message);
    console.error('espace', new URL(requete.url).pathname.split('/')[3], erreur instanceof Error ? `${erreur.name} ${erreur.message}` : 'erreur');
    return non(500, 'L’enregistrement n’a pas marché. Réessayez dans un instant.');
  }
}

export const config = { path: '/api/espace/*', rateLimit: { windowLimit: 180, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
