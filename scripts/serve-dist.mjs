// Petit serveur statique pour les tests : reproduit le routage de Netlify
// (URL sans extension → fichier .html, 404.html avec statut 404).
// Astro 7 lance `astro preview` en arrière-plan dans les environnements d'agents,
// ce que le webServer de Playwright ne sait pas suivre.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.avif': 'image/avif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
};

async function isFile(path) {
  try { return (await stat(path)).isFile(); } catch { return false; }
}

async function resolve(root, urlPath) {
  const clean = normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '');
  const base = join(root, clean);
  if (!base.startsWith(root)) return null;
  const candidates = clean.endsWith('/')
    ? [join(base, 'index.html')]
    : [base, `${base}.html`, join(base, 'index.html')];
  for (const candidate of candidates) if (await isFile(candidate)) return candidate;
  return null;
}

/** Sert un dossier construit (`dist`, `dist-lancement`). Repris par tests/serveur-espace.ts avec les vraies fonctions. */
export async function servirFichiers(dossier, req, res) {
  const root = new URL(`../${dossier}/`, import.meta.url).pathname;
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    // Fonctions Netlify : sans calendrier réglé, la vraie fonction répond aussi 204.
    res.writeHead(204);
    res.end();
    return;
  }
  if (req.method === 'POST') {
    // Netlify Forms : la soumission est acceptée puis la page d'action est servie.
    req.resume();
    await new Promise((fin) => req.on('end', fin));
    const cible = await resolve(root, url.pathname);
    if (cible && extname(cible) === '.html') {
      res.writeHead(200, { 'content-type': types['.html'] });
      res.end(await readFile(cible));
    } else {
      res.writeHead(200, { 'content-type': 'text/plain' });
      res.end('ok');
    }
    return;
  }
  const file = await resolve(root, url.pathname);
  if (!file) {
    const notFound = join(root, '404.html');
    const body = (await isFile(notFound)) ? await readFile(notFound) : 'Not found';
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
    res.end(body);
    return;
  }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  res.end(await readFile(file));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dossier, port] = [process.env.DOSSIER ?? 'dist', Number(process.env.PORT ?? 4321)];
  createServer((req, res) => servirFichiers(dossier, req, res)).listen(port, () => console.log(`${dossier} servi sur http://localhost:${port}`));
}
