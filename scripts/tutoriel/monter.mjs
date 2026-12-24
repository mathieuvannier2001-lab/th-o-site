// Monte la vidéo : une image par instant où quelque chose bouge, les autres sont tenues. Sortie en MP4 (H.264).
//   node scripts/tutoriel/monter.mjs            la vidéo entière
//   node scripts/tutoriel/monter.mjs --apercu   une image par étape, pour relire
import { spawn } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const DOSSIER = process.env.TUTORIEL ?? '/tmp/tutoriel-sud-signature', IPS = 30, EQUIPES = 3;
const film = JSON.parse(await readFile(`${DOSSIER}/film.json`, 'utf8'));
const apercu = process.argv.includes('--apercu');
const navigateur = await chromium.launch();
const ouvrir = async () => {
  const p = await navigateur.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto(new URL('./scene.html', import.meta.url).href);
  return { p, infos: await p.evaluate((f) => window.preparer(f), film) };
};
const equipe = await Promise.all(Array.from({ length: EQUIPES }, ouvrir));
const { total, plans } = equipe[0].infos;
console.log(`${Math.floor(total / 60)} min ${Math.round(total % 60)} s, ${plans.length} plans`);

const images = `${DOSSIER}/${apercu ? 'apercu' : 'images'}`;
await rm(images, { recursive: true, force: true });
await mkdir(images, { recursive: true });
let instants;
if (apercu) instants = plans.map((x, i) => ({ t: x.t + x.d - (film.plans[i].clic ? 0.42 : 0.25), nom: String(i).padStart(2, '0'), d: 1 }));
else {
  const cles = await equipe[0].p.evaluate(({ n, ips }) => Array.from({ length: n }, (_, i) => window.cle(i / ips)), { n: Math.round(total * IPS), ips: IPS });
  instants = [];
  cles.forEach((c, i) => (i && c === cles[i - 1] ? instants.at(-1).d++ : instants.push({ t: i / IPS, nom: String(i).padStart(6, '0'), d: 1 })));
}
console.log(`${instants.length} images à poser`);
const debut = Date.now();
await Promise.all(equipe.map(async ({ p }, e) => {
  const siens = instants.filter((_, i) => Math.floor((i * EQUIPES) / instants.length) === e);
  for (const x of siens) {
    await p.evaluate((t) => window.poser(t), x.t);
    await p.screenshot({ path: `${images}/${x.nom}.jpg`, type: 'jpeg', quality: 96 });
  }
}));
await navigateur.close();
console.log(`posées en ${Math.round((Date.now() - debut) / 1000)} s`);
if (!apercu) {
  await writeFile(`${DOSSIER}/liste.txt`, `${instants.map((x) => `file '${images}/${x.nom}.jpg'\nduration ${(x.d / IPS).toFixed(6)}`).join('\n')}\nfile '${images}/${instants.at(-1).nom}.jpg'\n`);
  const args = ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${DOSSIER}/liste.txt`, '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-vf', `fps=${IPS},scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+bicubic,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-tune', 'animation', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-g', '90', '-c:a', 'aac', '-b:a', '32k', '-t', total.toFixed(3), '-movflags', '+faststart', `${DOSSIER}/tutoriel.mp4`];
  await new Promise((ok, non) => spawn('ffmpeg', args, { stdio: 'inherit' }).on('close', (c) => (c ? non(new Error(`ffmpeg ${c}`)) : ok())));
}
