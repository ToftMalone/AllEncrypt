'use strict';
/*
 * Regroupe des fichiers dans un .zip sans compression. Le résultat est un Blob qui renvoie aux
 * fichiers d'origine : rien n'est copié en mémoire, même pour plusieurs gigaoctets.
 * Passe au format ZIP64 quand un fichier, l'archive ou le nombre de fichiers l'exige.
 */
const Zip = (() => {
  const MAX32 = 0xFFFFFFFF, MAX16 = 0xFFFF, BLOC = 4 * 1024 * 1024;

  // CRC-32 par tranches de 8 octets, bien plus rapide qu'octet par octet.
  const T = Array.from({ length: 8 }, () => new Uint32Array(256));
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    T[0][i] = c;
  }
  for (let i = 0; i < 256; i++) for (let k = 1; k < 8; k++) T[k][i] = T[0][T[k - 1][i] & 255] ^ (T[k - 1][i] >>> 8);

  function crc32(octets, crc) {
    let c = ~crc, i = 0;
    for (const fin = octets.length - 7; i < fin; i += 8) {
      c ^= octets[i] | octets[i + 1] << 8 | octets[i + 2] << 16 | octets[i + 3] << 24;
      c = T[7][c & 255] ^ T[6][c >>> 8 & 255] ^ T[5][c >>> 16 & 255] ^ T[4][c >>> 24]
        ^ T[3][octets[i + 4]] ^ T[2][octets[i + 5]] ^ T[1][octets[i + 6]] ^ T[0][octets[i + 7]];
    }
    for (; i < octets.length; i++) c = T[0][(c ^ octets[i]) & 255] ^ (c >>> 8);
    return ~c >>> 0;
  }

  /** Assemble des entiers petit-boutistes : [taille en octets, valeur], ... */
  function octets(...champs) {
    const sortie = new Uint8Array(champs.reduce((n, [t]) => n + t, 0)), vue = new DataView(sortie.buffer);
    let pos = 0;
    for (const [t, v] of champs) {
      if (t === 2) vue.setUint16(pos, v, true);
      else if (t === 4) vue.setUint32(pos, v, true);
      else vue.setBigUint64(pos, BigInt(v), true);
      pos += t;
    }
    return sortie;
  }

  function dateDos(ms) {
    const d = new Date(ms), an = Math.min(Math.max(d.getFullYear(), 1980), 2107);
    return [[2, d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1],
      [2, (an - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate()]];
  }

  /** @param {{chemin: string, fichier: File}[]} entrees */
  async function creer(entrees, lire, onProgress = () => {}) {
    const total = entrees.reduce((n, e) => n + e.fichier.size, 0);
    const parties = [], index = [];
    let position = 0, lus = 0;
    for (const { chemin, fichier } of entrees) {
      const nom = new TextEncoder().encode(chemin), taille = fichier.size;
      if (nom.length > MAX16) throw new Error('nom trop long');
      let crc = 0;
      for (let p = 0; p < taille; p += BLOC) {
        const bloc = await lire(fichier, p, Math.min(p + BLOC, taille));
        crc = crc32(bloc, crc);
        lus += bloc.length;
        onProgress(lus / total);
      }
      const grand = taille >= MAX32 || position >= MAX32;
      const t32 = grand ? MAX32 : taille;
      // 0x0800 : noms en UTF-8. Méthode 0 : sans compression.
      const commun = [[2, grand ? 45 : 20], [2, 0x0800], [2, 0], ...dateDos(fichier.lastModified ?? 0), [4, crc], [4, t32], [4, t32], [2, nom.length]];
      const tete = octets([4, 0x04034b50], ...commun, [2, grand ? 20 : 0]);
      const extra = grand ? octets([2, 1], [2, 16], [8, taille], [8, taille]) : new Uint8Array(0);
      parties.push(tete, nom, extra, fichier);
      index.push(
        octets([4, 0x02014b50], [2, 45], ...commun, [2, grand ? 28 : 0], [2, 0], [2, 0], [2, 0], [4, 0], [4, grand ? MAX32 : position]),
        nom, grand ? octets([2, 1], [2, 24], [8, taille], [8, taille], [8, position]) : new Uint8Array(0));
      position += tete.length + nom.length + extra.length + taille;
    }
    const tailleIndex = index.reduce((n, o) => n + o.length, 0), nb = entrees.length;
    const fin = [];
    if (nb >= MAX16 || position >= MAX32 || tailleIndex >= MAX32) {
      fin.push(octets([4, 0x06064b50], [8, 44], [2, 45], [2, 45], [4, 0], [4, 0], [8, nb], [8, nb], [8, tailleIndex], [8, position]),
        octets([4, 0x07064b50], [4, 0], [8, position + tailleIndex], [4, 1]));
    }
    const nb16 = Math.min(nb, MAX16);
    fin.push(octets([4, 0x06054b50], [2, 0], [2, 0], [2, nb16], [2, nb16], [4, Math.min(tailleIndex, MAX32)], [4, Math.min(position, MAX32)], [2, 0]));
    return new Blob([...parties, ...index, ...fin]);
  }

  return { creer };
})();

if (typeof module === 'object') module.exports = Zip;
