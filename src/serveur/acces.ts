// Entrée par lien personnel, sans mot de passe. Le lien porte un jeton au hasard, après le « # » : il ne part donc jamais
// dans une adresse vue par un serveur. La page l'échange contre un cookie signé, illisible par les scripts.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { changerDocument, lireDocument, type Acces } from './magasin';
import { horloge } from './horloge';
import type { Role } from '../lib/actions';

/** Un cookie par espace : Théo gère et possède, ses deux espaces restent ouverts sur le même téléphone sans se mélanger. */
const ROLES: Role[] = ['equipe', 'proprietaire', 'menage'];
const nomCookie = (role: Role) => `__Host-ss-espace-${role}`;
const JOUR = 86_400_000;
export const DUREE_LIEN = 14;
const DUREE_SESSION = 90;

export const empreinte = (jeton: string) => createHash('sha256').update(jeton).digest('hex');
const secret = () => process.env.ESPACE_SECRET ?? '';
export const configure = () => secret().length >= 32;
const signer = (texte: string) => createHmac('sha256', secret()).update(texte).digest('base64url');
const pareil = (a: string, b: string) => { const [x, y] = [Buffer.from(a), Buffer.from(b)]; return x.length === y.length && timingSafeEqual(x, y); };
const dans = (jours: number) => new Date(horloge.maintenant().getTime() + jours * JOUR).toISOString();
export const cleAcces = (role: Role, qui: string) => `${role}-${qui}`;

/** Liens de départ, posés dans la variable ESPACE_ACTIVATION : « qui:empreinte:AAAA-MM-JJ », séparés par un espace. */
const NOMS: Record<string, string> = { theo: 'Théo', kevin: 'Kevin', site: 'Assistance du site' };
const liensDeDepart = () => (process.env.ESPACE_ACTIVATION ?? '').split(/\s+/).filter(Boolean).map((l) => l.split(':')).filter(([qui, e, fin]) => NOMS[qui] && /^[0-9a-f]{64}$/.test(e ?? '') && fin);

const session = (cle: string, a: Acces) => {
  const fin = horloge.maintenant().getTime() + DUREE_SESSION * JOUR;
  const corps = `${cle}.${a.version}.${fin}`;
  return `${nomCookie(a.role)}=${corps}.${signer(`session.${corps}`)}; Path=/; Max-Age=${DUREE_SESSION * 86_400}; HttpOnly; Secure; SameSite=Strict`;
};
export const oublier = ROLES.map((role) => `${nomCookie(role)}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`);

/** Échange le jeton d'un lien contre une session. null : lien inconnu, expiré ou remplacé. */
export async function entrer(jeton: unknown): Promise<{ acces: Acces; cookie: string } | null> {
  if (typeof jeton !== 'string' || !/^[A-Za-z0-9_-]{32,100}$/.test(jeton)) return null;
  const [e, maintenant] = [empreinte(jeton), horloge.maintenant().toISOString()];
  const { retour } = await changerDocument<'acces', { cle: string; a: Acces } | null>('acces', (tous) => {
    const connu = Object.entries(tous).find(([, a]) => a.lien && !a.coupe && pareil(a.lien.empreinte, e) && a.lien.finLe > maintenant);
    if (connu) {
      const a = { ...connu[1], vuLe: maintenant };
      return { valeur: { ...tous, [connu[0]]: a }, retour: { cle: connu[0], a } };
    }
    const depart = liensDeDepart().find(([, x, fin]) => pareil(x, e) && fin >= maintenant.slice(0, 10));
    const cle = depart && cleAcces('equipe', depart[0]);
    // Un accès coupé depuis l'espace ne se rouvre pas avec le lien de départ.
    if (!depart || !cle || tous[cle]?.coupe) return { valeur: tous, retour: null };
    const a: Acces = { ...(tous[cle] ?? { role: 'equipe', qui: depart[0], nom: NOMS[depart[0]], version: 1, lien: null, creeLe: maintenant }), vuLe: maintenant };
    return { valeur: { ...tous, [cle]: a }, retour: { cle, a } };
  });
  return retour && { acces: retour.a, cookie: session(retour.cle, retour.a) };
}

export type Reconnu = { cle: string; acces: Acces; renouveler?: string };
/** Qui fait cette demande ? Une réponse par espace ouvert sur l'appareil. L'accès est relu à chaque fois : le couper agit tout de suite. */
export async function reconnaitre(requete: Request): Promise<Reconnu[]> {
  const cookies = (requete.headers.get('cookie') ?? '').split(/;\s*/);
  const signes = ROLES.flatMap((role) => {
    const valeur = cookies.find((c) => c.startsWith(`${nomCookie(role)}=`))?.slice(nomCookie(role).length + 1);
    const m = valeur?.match(/^([a-z0-9-]+)\.(\d+)\.(\d+)\.([\w-]+)$/);
    if (!m || !pareil(m[4], signer(`session.${m[1]}.${m[2]}.${m[3]}`))) return [];
    const reste = Number(m[3]) - horloge.maintenant().getTime();
    return reste > 0 ? [{ role, cle: m[1], version: m[2], reste }] : [];
  });
  if (!signes.length) return [];
  const { valeur: tous } = await lireDocument('acces');
  return signes.flatMap(({ role, cle, version, reste }) => {
    const acces = Object.hasOwn(tous, cle) ? tous[cle] : undefined;
    if (!acces || acces.role !== role || acces.coupe || String(acces.version) !== version) return [];
    return [{ cle, acces, ...(reste < (DUREE_SESSION - 15) * JOUR && { renouveler: session(cle, acces) }) }];
  });
}

/** Nouveau lien pour quelqu'un : le précédent ne marche plus, ses appareils déjà connectés le restent. */
export async function creerLien(role: Role, qui: string, nom: string) {
  const jeton = randomBytes(32).toString('base64url');
  const finLe = dans(DUREE_LIEN);
  const cle = cleAcces(role, qui);
  await changerDocument('acces', (tous) => {
    const { coupe: _, ...avant } = tous[cle] ?? { role, qui, nom, version: 1, lien: null, creeLe: horloge.maintenant().toISOString(), vuLe: null };
    return { valeur: { ...tous, [cle]: { ...avant, nom, lien: { empreinte: empreinte(jeton), finLe } } }, retour: null };
  });
  return { jeton, finLe };
}

/** Coupe l'accès : lien, appareils connectés et agenda, tout de suite. */
export const couper = (cle: string) => changerDocument('acces', (tous) => ({
  valeur: Object.hasOwn(tous, cle) ? { ...tous, [cle]: { ...tous[cle], version: tous[cle].version + 1, lien: null, coupe: true } } : tous, retour: null,
}));

/** Adresse d'agenda : calculée, jamais enregistrée, et perdue quand l'accès est coupé. */
export const cleAgenda = (cle: string, a: Acces) => `${cle}.${signer(`agenda.${cle}.${a.version}`)}`;
export async function lireAgenda(texte: string): Promise<Acces | null> {
  const cle = texte.slice(0, texte.lastIndexOf('.'));
  const { valeur: tous } = await lireDocument('acces');
  const a = Object.hasOwn(tous, cle) ? tous[cle] : undefined;
  return a && !a.coupe && a.role !== 'proprietaire' && pareil(texte, cleAgenda(cle, a)) ? a : null;
}
