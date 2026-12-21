// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import typographie from './integrations/typographie.mjs';

// URL publique de la maquette (remplacée par le nom de domaine définitif au lancement).
const SITE_URL = process.env.SITE_URL ?? 'https://sud-signature-maquette.netlify.app';

export default defineConfig({
  site: SITE_URL,
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [
    sitemap({
      filter: (page) => !/\/(merci|404)$/.test(page),
    }),
    typographie(),
  ],
});
