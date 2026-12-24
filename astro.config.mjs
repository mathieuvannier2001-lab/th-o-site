// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import entetes from './integrations/entetes.mjs';
import typographie from './integrations/typographie.mjs';

// LANCEMENT=1 : site public sur son domaine définitif. Sinon : maquette privée (voir docs/mise-en-ligne.md).
const lancement = process.env.LANCEMENT === '1';
const SITE_URL = process.env.SITE_URL ?? (lancement ? 'https://sudsignature.fr' : 'https://sud-signature-maquette.netlify.app');

export default defineConfig({
  site: SITE_URL,
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file' },
  // Dans les scripts de page : ce qui n'est vrai que sur la maquette (données d'exemple) disparaît du site public.
  vite: { define: { __LANCEMENT__: JSON.stringify(lancement) } },
  integrations: [
    sitemap({
      filter: (page) => !/\/(merci|404|mon-espace)$|\/(sejour|equipe|espace)\/|\/espace$/.test(page),
    }),
    typographie(),
    entetes({ lancement }),
  ],
});
