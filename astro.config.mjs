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
  integrations: [
    sitemap({
      filter: (page) => !/\/(merci|404|mon-espace)$|\/(sejour|equipe)\//.test(page),
    }),
    typographie(),
    entetes({ lancement }),
  ],
});
