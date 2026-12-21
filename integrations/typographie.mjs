// Typographie française : espaces insécables avant ? ! ; : » et après «, ajoutées au rendu.
// Les textes restent écrits avec des espaces ordinaires dans les sources ; seule la sortie HTML change,
// dans les nœuds texte (hors script, style, textarea, pre, commentaires) et dans les messages data-demo.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FINE = '\u202f'; // espace fine insécable : ? ! ;
const INSECABLE = '\u00a0'; // espace insécable : deux-points et guillemets

/** Corrige un texte brut. */
export function corrigerTexte(texte) {
  return texte
    .replace(/ ([?!;])/g, `${FINE}$1`)
    .replace(/ :/g, `${INSECABLE}:`)
    .replace(/ »/g, `${INSECABLE}»`)
    .replace(/« /g, `«${INSECABLE}`);
}

const SEGMENTS = /(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>|<textarea\b[\s\S]*?<\/textarea>|<pre\b[\s\S]*?<\/pre>|<!--[\s\S]*?-->|<[^>]+>)/g;

/** Corrige une page HTML entière sans toucher au code. */
export function corrigerHtml(html) {
  return html
    .split(SEGMENTS)
    .map((segment) => {
      if (!segment) return segment;
      if (segment.startsWith('<')) {
        if (/^<(script|style|textarea|pre|!--)/i.test(segment)) return segment;
        return segment.replace(/(data-demo=")([^"]*)(")/g, (_, debut, valeur, fin) => debut + corrigerTexte(valeur) + fin);
      }
      return corrigerTexte(segment);
    })
    .join('');
}

async function* pagesHtml(dossier) {
  for (const entree of await readdir(dossier, { withFileTypes: true })) {
    const chemin = join(dossier, entree.name);
    if (entree.isDirectory()) yield* pagesHtml(chemin);
    else if (entree.name.endsWith('.html')) yield chemin;
  }
}

export default function typographie() {
  return {
    name: 'typographie-francaise',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        let nombre = 0;
        for await (const fichier of pagesHtml(fileURLToPath(dir))) {
          const avant = await readFile(fichier, 'utf8');
          const apres = corrigerHtml(avant);
          if (apres !== avant) {
            await writeFile(fichier, apres);
            nombre++;
          }
        }
        logger.info(`espaces insécables ajoutées dans ${nombre} page(s)`);
      },
    },
  };
}
