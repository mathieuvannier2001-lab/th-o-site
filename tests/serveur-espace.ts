// Le vrai serveur de l'espace, en entier, sur un rangement jetable : ce que Netlify fait en ligne, sans Netlify.
import { createHash, randomBytes } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { BlobsServer } from '@netlify/blobs/server';
import espace from '../netlify/functions/espace.mts';
import { horloge } from '../src/serveur/horloge';
import { servirFichiers } from '../scripts/serve-dist.mjs';

export const T = 'appartement-travertin', A = 'studio-atelier';
export const LIENS = {
  CALENDRIER_APPARTEMENT_TRAVERTIN: 'https://airbnb.test/secret-t https://booking.test/secret-t',
  CALENDRIER_STUDIO_ATELIER: 'https://airbnb.test/secret-a https://booking.test/secret-a',
};
const date = (j: string) => j.replaceAll('-', '');
export const reserve = (uid: string, du: string, au: string) => `BEGIN:VEVENT\r\nDTSTART;VALUE=DATE:${date(du)}\r\nDTEND;VALUE=DATE:${date(au)}\r\nUID:${uid}@airbnb.com\r\nSUMMARY:Reserved\r\nDESCRIPTION:Reservation URL: https://www.airbnb.com/hosting/reservations/details/${uid.toUpperCase()}\\nPhone Number (Last 4 Digits): 4321\r\nEND:VEVENT`;
export const ferme = (uid: string, du: string, au: string) => `BEGIN:VEVENT\r\nDTSTART;VALUE=DATE:${date(du)}\r\nDTEND;VALUE=DATE:${date(au)}\r\nUID:${uid}@booking.com\r\nSUMMARY:CLOSED - Not available\r\nEND:VEVENT`;
export const calendrier = (...e: string[]) => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...e, 'END:VCALENDAR'].join('\r\n');

export type Reponse = { statut: number; corps: any; entetes: Headers; cookie: string };

export async function ouvrirServeur() {
  const dossier = await mkdtemp(join(tmpdir(), 'ss-espace-'));
  const blobs = new BlobsServer({ directory: dossier, token: 'essai', logger: () => {} });
  const { port } = await blobs.start();
  const adresse = `http://localhost:${port}`;
  const avant = { fetch: globalThis.fetch, maintenant: horloge.maintenant, env: { ...process.env } };
  /** Calendriers simulés : null, la plateforme ne répond pas. */
  const flux: Record<string, string | null> = {};
  const demandes: string[] = [];
  globalThis.fetch = (async (cible: RequestInfo | URL, options?: RequestInit) => {
    const url = cible instanceof Request ? cible.url : String(cible);
    if (!/^https:\/\/(airbnb|booking)\.test\//.test(url)) return avant.fetch(cible, options);
    demandes.push(url);
    return flux[url] == null ? new Response('', { status: 500 }) : new Response(flux[url]);
  }) as typeof fetch;

  const jetons: Record<string, string> = {};
  let n = 0;
  /** Espace neuf : rangement vide, secrets et liens de départ réglés, heure fixée. */
  const vider = (maintenant = '2027-01-13T09:00:00Z') => {
    process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({ siteID: `essai-${++n}`, token: 'essai', edgeURL: adresse, uncachedEdgeURL: adresse })).toString('base64');
    process.env.ESPACE_SECRET = randomBytes(32).toString('hex');
    for (const qui of ['theo', 'kevin', 'site']) jetons[qui] = randomBytes(32).toString('base64url');
    process.env.ESPACE_ACTIVATION = Object.entries(jetons).map(([qui, j]) => `${qui}:${createHash('sha256').update(j).digest('hex')}:2027-02-15`).join(' ');
    Object.assign(process.env, LIENS);
    for (const cle of Object.keys(flux)) delete flux[cle];
    demandes.length = 0;
    regler(maintenant);
  };
  const regler = (maintenant: string) => { horloge.maintenant = () => new Date(maintenant); };

  const appeler = async (methode: 'GET' | 'POST', chemin: string, { corps, cookie = '', origine = 'https://exemple.test', type = 'application/json', brut }: { corps?: unknown; cookie?: string; origine?: string | null; type?: string; brut?: BodyInit } = {}): Promise<Reponse> => {
    const reponse = await espace(new Request(`https://exemple.test/api/espace/${chemin}`, {
      method: methode,
      headers: { ...(cookie && { cookie }), ...(methode === 'POST' && { 'content-type': type }), ...(methode === 'POST' && origine && { origin: origine }) },
      ...(methode === 'POST' && { body: brut ?? JSON.stringify(corps ?? {}) }),
    }));
    const texte = await reponse.clone().text();
    let lu: unknown = texte;
    try { lu = JSON.parse(texte); } catch { /* fichier ou agenda */ }
    return { statut: reponse.status, corps: lu, entetes: reponse.headers, cookie: (reponse.headers.get('set-cookie') ?? '').split(';')[0] };
  };
  const connecter = async (jeton: string) => (await appeler('POST', 'entrer', { corps: { jeton } })).cookie;

  /** Le site de lancement avec ses fonctions, pour essayer les pages dans un navigateur. */
  const http: Server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
    if (!url.pathname.startsWith('/api/espace/')) return servirFichiers('dist-lancement', req, res);
    const morceaux: Buffer[] = [];
    for await (const m of req) morceaux.push(m as Buffer);
    const reponse = await espace(new Request(url, {
      method: req.method, headers: Object.entries(req.headers).flatMap(([k, v]) => (v === undefined ? [] : [[k, String(v)] as [string, string]])),
      ...(morceaux.length && { body: Buffer.concat(morceaux) }),
    }));
    res.writeHead(reponse.status, { ...Object.fromEntries(reponse.headers), ...(reponse.headers.getSetCookie().length && { 'set-cookie': reponse.headers.getSetCookie() }) });
    res.end(Buffer.from(await reponse.arrayBuffer()));
  });
  await new Promise<void>((fait) => http.listen(0, () => fait()));

  return {
    adresse: `http://localhost:${(http.address() as AddressInfo).port}`,
    flux, demandes, jetons, vider, regler, appeler, connecter,
    fermer: async () => {
      globalThis.fetch = avant.fetch;
      horloge.maintenant = avant.maintenant;
      for (const cle of ['NETLIFY_BLOBS_CONTEXT', 'ESPACE_SECRET', 'ESPACE_ACTIVATION', ...Object.keys(LIENS)]) delete process.env[cle];
      http.closeAllConnections();
      await new Promise((fait) => http.close(fait));
      await blobs.stop();
      await rm(dossier, { recursive: true, force: true });
    },
  };
}
export type ServeurEspace = Awaited<ReturnType<typeof ouvrirServeur>>;
