// En-têtes HTTP de Netlify propres à la maquette : jamais indexée par les moteurs de recherche.
// La version de lancement écrit un fichier sans interdiction.
import { writeFile } from 'node:fs/promises';

/** @param {{ lancement: boolean }} options */
export default function entetes({ lancement }) {
  return {
    name: 'entetes-netlify',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        await writeFile(
          new URL('_headers', dir),
          lancement ? '# Site public : aucune restriction d’indexation.\n' : '/*\n  X-Robots-Tag: noindex, nofollow\n',
        );
        logger.info(lancement ? 'version de lancement, ouverte aux moteurs' : 'maquette privée, noindex');
      },
    },
  };
}
