// Petite archive .zip sans compression : un seul fichier à envoyer au comptable, sans bibliothèque à installer.
const TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (o: Uint8Array) => { let c = 0xffffffff; for (const n of o) c = TABLE[(c ^ n) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

export function zipper(fichiers: { nom: string; texte: string }[], quand = new Date()): Uint8Array<ArrayBuffer> {
  const heure = (quand.getHours() << 11) | (quand.getMinutes() << 5) | (quand.getSeconds() >> 1);
  const jour = ((quand.getFullYear() - 1980) << 9) | ((quand.getMonth() + 1) << 5) | quand.getDate();
  const [corps, index]: [Uint8Array[], Uint8Array[]] = [[], []];
  let place = 0;
  for (const f of fichiers) {
    const [nom, contenu] = [new TextEncoder().encode(f.nom), new TextEncoder().encode(f.texte)];
    // Champs communs aux deux en-têtes : version, noms en UTF-8, sans compression, date, somme de contrôle, tailles.
    const commun = (v: DataView, o: number) => {
      v.setUint16(o, 20, true); v.setUint16(o + 2, 0x0800, true); v.setUint16(o + 6, heure, true); v.setUint16(o + 8, jour, true);
      v.setUint32(o + 10, crc(contenu), true); v.setUint32(o + 14, contenu.length, true); v.setUint32(o + 18, contenu.length, true); v.setUint16(o + 22, nom.length, true);
    };
    const local = new DataView(new ArrayBuffer(30)); local.setUint32(0, 0x04034b50, true); commun(local, 4);
    const central = new DataView(new ArrayBuffer(46)); central.setUint32(0, 0x02014b50, true); central.setUint16(4, 20, true); commun(central, 6); central.setUint32(42, place, true);
    corps.push(new Uint8Array(local.buffer), nom, contenu);
    index.push(new Uint8Array(central.buffer), nom);
    place += 30 + nom.length + contenu.length;
  }
  const taille = index.reduce((n, o) => n + o.length, 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, fichiers.length, true); fin.setUint16(10, fichiers.length, true); fin.setUint32(12, taille, true); fin.setUint32(16, place, true);
  const tout = new Uint8Array(place + taille + 22);
  let o = 0;
  for (const bloc of [...corps, ...index, new Uint8Array(fin.buffer)]) { tout.set(bloc, o); o += bloc.length; }
  return tout;
}
