import type { APIRoute } from 'astro';
import { lancement } from '../lib/mode';

/** Maquette : rien n'est exploré. Site public : tout est ouvert, avec le plan du site. */
export const GET: APIRoute = ({ site }) =>
  new Response(
    lancement
      ? `User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap-index.xml', site).href}\n`
      : 'User-agent: *\nDisallow: /\n',
  );
